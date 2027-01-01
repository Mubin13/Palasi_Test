'use strict';
/* Palashi server: serves the web app, keeps the rooms, and runs the game as gamemaster. */
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const qrcode = require('qrcode-generator');
const G = require('./game');
const bots = require('./bots');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const SAVE = path.join(DATA, 'rooms.json');
// Lets the automated tests run bots and result screens quickly.
const SPEED = Math.max(1, Number(process.env.PALASHI_SPEED) || 1);

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ'; // no I, L or O
const BOT_NAMES = ['Anwar', 'Bashir', 'Chandni', 'Dilshad', 'Farida', 'Gulnar', 'Habib', 'Jahanara', 'Kamal', 'Nasima'];
const MAX_ROOMS = 2000;
const HOST_GRACE = 30_000;
const IDLE = 3 * 3600_000;

/** @type {Map<string, any>} */
const rooms = new Map();
const sockets = new Map(); // ws -> { room, id }
let dirty = false;

// ---------- rooms ----------
const newId = () => crypto.randomBytes(5).toString('hex');
const newToken = () => crypto.randomBytes(18).toString('base64url');
function newCode() {
  for (;;) {
    let c = '';
    for (let i = 0; i < 4; i++) c += LETTERS[crypto.randomInt(LETTERS.length)];
    if (!rooms.has(c)) return c;
  }
}
const cleanName = (s) => String(s ?? '').normalize('NFC').replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 16);
function uniqueName(room, name) {
  const taken = new Set(everyone(room).map((p) => p.name.toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  for (let i = 2; ; i++) if (!taken.has(`${name} ${i}`.toLowerCase())) return `${name} ${i}`;
}
const everyone = (room) => [...room.players, ...room.spectators];
const find = (room, id) => everyone(room).find((p) => p.id === id);
const nextColor = (room) => { for (let i = 0; i < 10; i++) if (!room.players.some((p) => p.color === i)) return i; return 0; };

function person(room, name, bot = false) {
  return { id: newId(), token: newToken(), name: uniqueName(room, name), color: nextColor(room), bot, auto: false, online: 0, seen: Date.now() };
}
function createRoom() {
  if (rooms.size >= MAX_ROOMS) return null;
  const room = { code: newCode(), host: null, players: [], spectators: [], settings: G.defaultSettings(), game: null, chat: [], secret: [], gameNo: 0, tally: { n: 0, e: 0 }, touched: Date.now(), due: {} };
  rooms.set(room.code, room);
  return room;
}

/** Address other phones on the same Wi-Fi can use. */
function lanUrl() {
  const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
  const ip = ips.find((a) => a.startsWith('192.168.')) || ips.find((a) => /^(10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a)) || ips[0];
  return ip ? `http://${ip}:${PORT}` : '';
}

// ---------- what each person sees ----------
function voices(room) {
  const m = new Map();
  for (const s of sockets.values()) if (s && s.room === room && s.voice) m.set(s.id, { n: s.voice.n, muted: s.voice.muted });
  return m;
}
function roomView(room, p, vo) {
  const spectator = room.spectators.includes(p);
  const v = {
    t: 'state', now: Date.now(), code: room.code, host: room.host, you: p.id, spectator, gameNo: room.gameNo, tally: room.tally,
    players: room.players.map((q) => ({ id: q.id, name: q.name, color: q.color, bot: q.bot, auto: q.auto, online: q.bot || q.online > 0, voice: vo.get(q.id) })),
    spectators: room.spectators.map((q) => ({ id: q.id, name: q.name, color: q.color, online: q.online > 0, voice: vo.get(q.id) })),
    settings: room.settings, chat: room.chat, canStart: G.checkSettings(room.players.length, room.settings),
  };
  if (room.game) {
    v.game = G.view(room.game, spectator ? null : p.id);
    const mySide = v.game.me && v.game.me.side;
    if (room.game.phase === 'over' || (room.game.phase === 'assassin' && mySide === 'e')) v.secret = room.secret;
  }
  return v;
}
const send = (ws, m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
function push(room) {
  room.touched = Date.now();
  dirty = true;
  const vo = voices(room);
  for (const [ws, s] of sockets) {
    if (!s || s.room !== room) continue;
    const p = find(room, s.id);
    if (p) send(ws, roomView(room, p, vo));
  }
}

// ---------- gamemaster clock ----------
function tickRoom(room, now) {
  const host = find(room, room.host);
  if (host && !host.online && now - host.seen > HOST_GRACE) {
    const heir = everyone(room).find((p) => !p.bot && p.online > 0);
    if (heir) { room.host = heir.id; push(room); }
  }
  const g = room.game;
  if (!g || g.phase === 'over') return;
  if (g.deadline && now >= g.deadline) { G.timeout(g, now); after(room, g); push(room); return; }
  let changed = false;
  const phaseNo = g.phaseNo;
  for (const id of G.waitingFor(g)) {
    const p = room.players.find((q) => q.id === id);
    if (!p || !(p.bot || p.auto)) continue;
    const key = `${id}:${phaseNo}:${g.team.length}`;
    if (!room.due[key]) {
      const [min, max] = g.phase === 'assassin' ? [20000, 30000] : g.phase === 'propose' ? [900, 2200] : g.phase.endsWith('Result') || g.phase === 'night' ? [400, 1200] : [1200, 4500];
      room.due[key] = now + (min + Math.random() * (max - min)) / SPEED;
      continue;
    }
    if (now < room.due[key]) continue;
    const a = bots.decide(g, id);
    if (a) { G.act(g, id, a, now); changed = true; }
    if (g.phaseNo !== phaseNo) { after(room, g); break; }
  }
  if (changed) push(room);
}
function after(room, g) {
  room.due = {};
  if (g.phase === 'over' && !g.counted) { g.counted = true; room.tally[g.winner]++; }
}
const clock = setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    try {
      if (now - room.touched > IDLE && !everyone(room).some((p) => p.online > 0)) { rooms.delete(code); dirty = true; continue; }
      tickRoom(room, now);
    } catch (e) { console.error('room', code, e); }
  }
}, Math.max(20, 250 / SPEED));

// ---------- messages ----------
const hostOnly = (fn) => (room, p, m) => (room.host === p.id ? fn(room, p, m) : 'hostOnly');
const lobbyOnly = (fn) => (room, p, m) => (room.game ? 'inGame' : fn(room, p, m));

const handlers = {
  settings: hostOnly(lobbyOnly((room, _p, m) => {
    const s = room.settings;
    if (m.power !== undefined) { if (!G.POWERS.includes(m.power)) return 'bad'; s.powers[m.power] = !!m.on; }
    if (m.spy !== undefined) s.spy = !!m.spy;
    if (m.openVotes !== undefined) s.openVotes = !!m.openVotes;
    if (m.timer !== undefined) { if (!G.TIMERS.includes(m.timer)) return 'bad'; s.timer = m.timer; }
  })),
  addBot: hostOnly(lobbyOnly((room) => {
    if (room.players.length >= G.MAX_PLAYERS) return 'tooMany';
    const used = room.players.map((p) => p.name);
    room.players.push(person(room, G.shuffle(BOT_NAMES).find((n) => !used.includes(n)) || 'Bot', true));
  })),
  remove: hostOnly(lobbyOnly((room, p, m) => {
    if (m.id === p.id) return 'bad';
    if (!find(room, m.id)) return 'bad';
    drop(room, m.id, true);
  })),
  move: hostOnly(lobbyOnly((room, _p, m) => {
    const i = room.players.findIndex((q) => q.id === m.id); const j = i + (m.by < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= room.players.length) return null;
    [room.players[i], room.players[j]] = [room.players[j], room.players[i]];
  })),
  shuffle: hostOnly(lobbyOnly((room) => { room.players = G.shuffle(room.players); })),
  start: hostOnly((room) => {
    if (room.game && room.game.phase !== 'over') return 'inGame';
    seatSpectators(room);
    const err = G.checkSettings(room.players.length, room.settings);
    if (err) { room.game = null; return err; }
    for (const p of room.players) p.auto = false;
    room.gameNo++; room.secret = []; room.due = {};
    room.game = G.createGame(room.players.map((p) => p.id), room.settings);
  }),
  lobby: hostOnly((room) => { room.game = null; room.secret = []; for (const p of room.players) p.auto = false; seatSpectators(room); }),
  auto: hostOnly((room, _p, m) => { // let the computer play for someone who has gone away
    const q = room.players.find((x) => x.id === m.id);
    if (!q || q.bot || !room.game) return 'bad';
    q.auto = !!m.on;
  }),
  back: (_room, p) => { p.auto = false; },
  rename: lobbyOnly((room, p, m) => {
    const n = cleanName(m.name); if (!n) return 'needName';
    p.name = ''; p.name = uniqueName(room, n);
  }),
  chat: (room, p, m) => {
    const text = cleanText(m.text); if (!text) return null;
    const list = m.secret ? room.secret : room.chat;
    if (m.secret) {
      const g = room.game;
      if (!g || g.phase !== 'assassin' || !g.roles[p.id] || g.roles[p.id].side !== 'e') return 'notEic';
    }
    list.push({ id: newId(), by: p.id, name: p.name, color: p.color ?? 0, text, at: Date.now() });
    if (list.length > 100) list.shift();
  },
  leave: (room, p) => { drop(room, p.id, false); return 'left'; },
};
const cleanText = (s) => String(s ?? '').replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ').trim().slice(0, 240);

function seatSpectators(room) {
  while (room.spectators.length && room.players.length < G.MAX_PLAYERS) {
    const s = room.spectators.shift(); s.color = nextColor(room); room.players.push(s);
  }
}
function drop(room, id, kicked) {
  const seated = room.players.find((q) => q.id === id);
  // Seats cannot vanish in the middle of a game: the computer takes over and the player may return.
  if (seated && room.game) { seated.auto = true; }
  else {
    room.players = room.players.filter((q) => q.id !== id);
    room.spectators = room.spectators.filter((q) => q.id !== id);
  }
  for (const [ws, s] of sockets) if (s && s.room === room && s.id === id) { sockets.set(ws, null); send(ws, { t: 'bye', kicked }); }
  if (seated) seated.online = 0;
  if (room.host === id) { const heir = everyone(room).find((q) => !q.bot && q.id !== id && q.online > 0) || everyone(room).find((q) => !q.bot && q.id !== id); room.host = heir ? heir.id : null; }
  if (!everyone(room).some((q) => !q.bot && !(q.auto && !q.online))) rooms.delete(room.code);
}

function attach(ws, room, p) {
  detach(ws);
  sockets.set(ws, { room, id: p.id });
  p.online++; p.seen = Date.now(); p.auto = false;
  if (!room.host) room.host = p.id;
  send(ws, { t: 'you', code: room.code, token: p.token, id: p.id, lan: lanUrl() });
  push(room);
}
function detach(ws) {
  const s = sockets.get(ws);
  sockets.set(ws, null);
  if (!s) return;
  const p = find(s.room, s.id);
  if (!p) return;
  p.online = Math.max(0, p.online - 1); p.seen = Date.now();
  push(s.room);
}

// ---------- voice chat: introduces players to each other, and carries sound when they cannot connect directly ----------
let voiceNo = Date.now(); // never repeats, even after a restart
const voiceSocket = (room, id, n) => { for (const [ws, s] of sockets) if (s && s.room === room && s.id === id && s.voice && s.voice.n === n) return [ws, s]; return null; };
function voiceMessage(ws, s, m) {
  if (m.t === 'voice') {
    if (!m.on) s.voice = null;
    else if (s.voice) s.voice.muted = !!m.muted;
    else {
      for (const [w2, o] of sockets) if (o && o !== s && o.room === s.room && o.id === s.id && o.voice) { o.voice = null; send(w2, { t: 'voiceoff' }); }
      s.voice = { n: ++voiceNo, muted: !!m.muted, relay: new Set() };
    }
    push(s.room); return null;
  }
  const to = s.voice && voiceSocket(s.room, m.to, m.tn);
  if (!to || to[1] === s) return null; // that person has just left
  if (m.t === 'rtc') send(to[0], { t: 'rtc', from: s.id, n: s.voice.n, d: m.d });
  else {
    s.voice.relay.add(to[1].voice.n); to[1].voice.relay.add(s.voice.n);
    send(ws, { t: 'relay', id: to[1].id, n: to[1].voice.n }); send(to[0], { t: 'relay', id: s.id, n: s.voice.n });
  }
  return null;
}
function voiceAudio(ws, raw) {
  const s = sockets.get(ws);
  if (!s || !s.voice || s.voice.muted || raw.length > 1200 || --ws.audio < 0) return;
  const out = Buffer.concat([Buffer.from(s.id, 'hex'), raw]);
  for (const [w2, o] of sockets) {
    if (!o || o.room !== s.room || !o.voice || !s.voice.relay.has(o.voice.n)) continue;
    if (w2.readyState === 1 && w2.bufferedAmount < 30000) w2.send(out, { binary: true }); // drop sound rather than fall behind
  }
}

function onMessage(ws, m) {
  if (m.t === 'create') {
    const name = cleanName(m.name); if (!name) return 'needName';
    const room = createRoom(); if (!room) return 'busy';
    const p = person(room, name); room.players.push(p); room.host = p.id;
    attach(ws, room, p); return null;
  }
  if (m.t === 'join') {
    const room = rooms.get(String(m.code || '').toUpperCase());
    if (!room) { ws.misses = (ws.misses || 0) + 1; if (ws.misses > 20) ws.close(); return 'noRoom'; }
    if (m.token) { const p = everyone(room).find((q) => !q.bot && q.token === m.token); if (p) { attach(ws, room, p); return null; } }
    const name = cleanName(m.name); if (!name) return m.token ? 'gone' : 'needName';
    if (everyone(room).length >= 30) return 'tooMany';
    const p = person(room, name);
    if (room.game || room.players.length >= G.MAX_PLAYERS) room.spectators.push(p); else room.players.push(p);
    attach(ws, room, p); return null;
  }
  const s = sockets.get(ws); if (!s) return 'gone';
  const { room } = s; const p = find(room, s.id); if (!p) return 'gone';
  if (m.t === 'voice' || m.t === 'rtc' || m.t === 'relay') return voiceMessage(ws, s, m);
  if (Object.hasOwn(handlers, m.t)) {
    const err = handlers[m.t](room, p, m) || null;
    if (err === 'left') { if (rooms.has(room.code)) push(room); return null; }
    if (!err) push(room);
    return err;
  }
  if (!room.game) return 'noGame';
  const before = room.game.phaseNo;
  const err = G.act(room.game, p.id, m);
  if (!err) { if (room.game.phaseNo !== before) after(room, room.game); push(room); }
  return err;
}

// ---------- web server ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  let url;
  try { url = new URL(req.url, 'http://x'); url.p = decodeURIComponent(url.pathname); } catch { res.writeHead(400).end(); return; }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
  if (url.p === '/healthz') { res.writeHead(200, { 'content-type': 'text/plain' }).end('ok'); return; }
  if (url.p === '/qr') {
    const text = String(url.searchParams.get('d') || '').slice(0, 300);
    if (!text) { res.writeHead(400).end(); return; }
    const qr = qrcode(0, 'M'); qr.addData(text); qr.make();
    res.writeHead(200, { 'content-type': 'image/svg+xml', 'cache-control': 'max-age=3600' }).end(qr.createSvgTag({ cellSize: 4, margin: 8, scalable: true }));
    return;
  }
  // /ABCD is a room invitation: it opens the app, which reads the code.
  const file = url.p === '/' || /^\/[A-Za-z]{4}$/.test(url.p) ? '/index.html' : url.p;
  const full = path.normalize(path.join(PUBLIC, file));
  if (!full.startsWith(PUBLIC + path.sep)) { res.writeHead(403).end(); return; }
  fs.stat(full, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found'); return; }
    const etag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
    const headers = {
      'content-type': TYPES[path.extname(full)] || 'application/octet-stream', etag,
      'cache-control': /^\/(img|fonts)\//.test(file) ? 'public, max-age=604800' : 'no-cache',
      'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
      'content-security-policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:",
    };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers).end(); return; }
    res.writeHead(200, { ...headers, 'content-length': st.size });
    if (req.method === 'HEAD') res.end(); else fs.createReadStream(full).pipe(res);
  });
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16384 });
wss.on('connection', (ws) => {
  sockets.set(ws, null);
  ws.alive = true; ws.budget = 40; ws.calls = 400; ws.audio = 60;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', (raw, binary) => {
    if (binary) { voiceAudio(ws, raw); return; }
    const call = raw.length > 6 && raw.subarray(0, 10).toString().startsWith('{"t":"rtc"');
    if (call ? --ws.calls < 0 : --ws.budget < 0) { if (ws.budget < -200) ws.close(); return; }
    if (!call && raw.length > 4096) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
    if (m.t === 'ping') { send(ws, { t: 'pong' }); return; }
    try { const err = onMessage(ws, m); if (err) send(ws, { t: 'err', key: err, for: m.t }); }
    catch (e) { console.error('message', m.t, e); send(ws, { t: 'err', key: 'bad' }); }
  });
  ws.on('close', () => { detach(ws); sockets.delete(ws); });
  ws.on('error', () => {});
});
setInterval(() => { for (const ws of wss.clients) { ws.budget = Math.min(40, ws.budget + 10); ws.calls = Math.min(400, ws.calls + 60); ws.audio = Math.min(60, ws.audio + 20); } }, 1000).unref();
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 20_000).unref();

// ---------- saving, so a restart does not end the game ----------
function save() {
  if (!dirty) return;
  dirty = false;
  try {
    fs.mkdirSync(DATA, { recursive: true });
    fs.writeFileSync(SAVE + '.tmp', JSON.stringify([...rooms.values()]), { mode: 0o600 });
    fs.renameSync(SAVE + '.tmp', SAVE);
  } catch (e) { console.error('Could not save rooms:', e.message); }
}
function load() {
  try {
    for (const r of JSON.parse(fs.readFileSync(SAVE, 'utf8'))) {
      for (const p of everyone(r)) { p.online = 0; p.seen = Date.now(); }
      r.due = {};
      if (r.game && r.game.deadline) r.game.deadline = Math.max(r.game.deadline, Date.now() + 20_000);
      rooms.set(r.code, r);
    }
  } catch (e) { if (e.code !== 'ENOENT') console.error('Could not load rooms:', e.message); }
}
load();
setInterval(save, 3000).unref();
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { save(); process.exit(0); });

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. Close the other program or set PORT to another number.` : e);
  process.exit(1);
});
server.listen(PORT, () => {
  console.log('\n  PALASHI is running.\n');
  console.log(`  On this computer:         http://localhost:${PORT}`);
  if (lanUrl()) console.log(`  Phones on the same Wi-Fi: ${lanUrl()}`);
  console.log('\n  Keep this window open while you play.\n');
});
module.exports = { server, clock };
