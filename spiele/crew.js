// Die Runde: alle Handys teilen sich Spieler, Chips und Statistik. Jedes Ergebnis ist ein eigener Eintrag,
// der Chipstand wird daraus berechnet. So kommen sich gleichzeitig laufende Spiele nicht in die Quere.
import { db, save, hooks, uid, pick, valid, START_CHIPS } from "./core.js";
import { Room, online, setP } from "./net.js";
import { FIREBASE_URL } from "./config.js";
const url = p => `${FIREBASE_URL.replace(/\/+$/, "")}/rennen/${p}.json`, ALPH = [..."ABCDEFGHJKLMNPRSTUVWXYZ"], FRESH = 150000;
export const newCode = n => Array.from({ length: n }, () => pick(ALPH)).join("");
export const getJson = p => { const c = new AbortController(), t = setTimeout(() => c.abort(), 9000); return fetch(url(p), { signal: c.signal }).then(r => { if (!r.ok) throw new Error("Keine Verbindung zur Datenbank."); return r.json(); }).finally(() => clearTimeout(t)); };
let room = null, busy = false, subs = new Set(), beat = 0, table = null;
export const onCrew = f => { subs.add(f); };
export const inCrew = () => !!db.crew, connected = () => !!room?.tree && room.ok;
const tell = () => subs.forEach(f => f());

function apply() { // Stand der Datenbank plus alles, was dieses Handy noch nicht losgeworden ist
  if (!room?.tree) return; let t = structuredClone(room.tree); for (const [p, v] of db.out || []) t = setP(t, p, structuredClone(v));
  const ps = Object.entries(t.players || {}).map(([id, p]) => ({ ...p, id, base: Number.isFinite(p.base) ? p.base : START_CHIPS, chips: 0 })), ms = Object.entries(t.matches || {}).map(([id, m]) => ({ ...m, id })).filter(m => valid({ players: [], matches: [m] })).sort((a, b) => a.t - b.t);
  const bk = Object.entries(t.bank || {}).map(([id, e]) => ({ ...e, id })).filter(e => Number.isFinite(e.a) && e.p).sort((a, b) => a.t - b.t);
  for (const p of ps) { p.chips = p.base; for (const m of ms) p.chips += m.d?.[p.id] || 0; for (const e of bk) if (e.p === p.id) p.chips += e.a; }
  if (!ps.length) return; db.players = ps.filter(p => valid({ players: [p], matches: [] })); db.matches = ms; db.bank = bk; db.admin = t.admin || null; save(); tell();
}
async function flush() {
  if (busy || !db.crew) return; busy = true; const c = db.crew;
  try { while (db.out?.length && db.crew === c) { const e = db.out[0], r = await fetch(url(c + e[0]), { method: "PUT", body: JSON.stringify(e[1]) }); if (!r.ok) break; if (room?.tree) room.tree = setP(room.tree, e[0], e[1] === null ? null : structuredClone(e[1])); db.out = db.out.filter(x => x !== e); save(); } } catch {} finally { busy = false; }
}
const send = (p, v) => { if (!db.crew) return; (db.out ||= []).push([p, v]); save(); flush(); };
const pub = p => ({ name: p.name, emoji: p.emoji, color: p.color, base: p.base ?? START_CHIPS, ...(p.pin ? { pin: p.pin } : {}), ...(p.gone ? { gone: true } : {}) });
hooks.player = p => send("/players/" + p.id, pub(p));
hooks.match = m => { const { id, ...x } = m; send("/matches/" + id, x); };
hooks.bank = e => { const { id, ...x } = e; send("/bank/" + id, x); };
hooks.admin = () => send("/admin", db.admin);
hooks.reset = () => { send("/matches", null); for (const p of db.players) hooks.player(p); };

export function connect() {
  room?.close(); room = null; if (!db.crew || !online()) return; const r = room = new Room(db.crew, false, false);
  r.subs.push(p => { if (room !== r) return; if (/^\/(rooms|on|net)/.test(p)) tell(); else apply(); }); r.open().then(() => { flush(); ping(true); }).catch(() => {});
}
// Anwesenheit und offene Tische, einmal pro Minute aufgefrischt
export function ping(now) { if (!db.crew || !db.me || document.hidden || (!now && Date.now() - beat < 55000)) return; beat = Date.now(); const put = (p, v) => fetch(url(db.crew + p), { method: "PUT", body: JSON.stringify(v) }).catch(() => {}); put("/on/" + db.me, beat); if (table) put("/rooms/" + table.code, { g: table.g, by: db.me, t: beat }); }
export const openTable = (code, g) => { table = { code, g }; ping(true); };
export const closeTable = () => { if (table && db.crew) fetch(url(`${db.crew}/rooms/${table.code}`), { method: "PUT", body: "null", keepalive: true }).catch(() => {}); table = null; };
export const isOn = id => Date.now() - (room?.tree?.on?.[id] || 0) < FRESH;
export const tables = () => Object.entries(room?.tree?.rooms || {}).filter(([, r]) => r && Date.now() - r.t < FRESH && r.by !== db.me).map(([code, r]) => ({ code, ...r }));
setInterval(() => { ping(); flush(); if (tables().length || room?.tree?.on) tell(); }, 20000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && db.crew) { if (!room || room.es?.readyState === 2) connect(); ping(true); flush(); } });
addEventListener("online", () => { if (db.crew) connect(); });

export async function createCrew() { // aus den Spielern auf diesem Handy wird die gemeinsame Runde
  const code = newCode(6), players = {}, matches = {};
  for (const m of db.matches) m.id ||= uid();
  for (const p of db.players) { p.base = p.chips - db.matches.reduce((s, m) => s + (m.d?.[p.id] || 0), 0) - db.bank.reduce((s, e) => s + (e.p === p.id ? e.a : 0), 0); players[p.id] = pub(p); }
  for (const { id, ...m } of db.matches) matches[id] = m;
  const r = await fetch(url(code), { method: "PUT", body: JSON.stringify({ k: "crew", t: Date.now(), players, matches, bank: Object.fromEntries(db.bank.map(({ id, ...e }) => [id, e])), admin: db.admin }) }); if (!r.ok) throw new Error("Keine Verbindung zur Datenbank."); db.crew = code; db.out = []; save(); connect(); return code;
}
export function enterCrew(code, tree) { // bisherigen Stand dieses Handys beiseitelegen
  if (db.players.length && db.crew !== code) try { localStorage.setItem("kurze-runde-alt", JSON.stringify(db)); } catch {}
  db.crew = code; db.out = []; db.me = null; db.players = []; db.matches = []; db.bank = []; db.admin = null; db.key = null; db.sel = []; save(); connect(); if (room) { room.tree = tree; apply(); }
}
export function leaveCrew() { closeTable(); room?.close(); room = null; db.crew = null; db.out = []; db.me = db.key = null; save(); }
