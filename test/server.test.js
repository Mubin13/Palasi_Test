'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { spawn } = require('child_process');
const fs = require('fs'); const os = require('os'); const path = require('path');
const WebSocket = require('ws');

const PORT = 4100 + Math.floor(Math.random() * 800);
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'palashi-'));
let proc;
const boot = () => new Promise((ok) => { proc = spawn('node', [path.join(__dirname, '../server.js')], { env: { ...process.env, PORT, DATA_DIR: DATA, PALASHI_SPEED: '40' } }); proc.stdout.once('data', ok); proc.stderr.on('data', (d) => console.error(String(d))); });
const stop = () => new Promise((ok) => { proc.once('exit', ok); proc.kill('SIGTERM'); });
class Client {
  async open() { this.ws = new WebSocket(`ws://localhost:${PORT}/ws`); this.errs = []; this.ws.on('message', (d) => { const m = JSON.parse(d); this.raw = String(d); if (m.t === 'state') this.s = m; if (m.t === 'you') this.me = m; if (m.t === 'err') this.errs.push(m.key); if (m.t === 'bye') this.bye = m; }); await new Promise((r) => this.ws.once('open', r)); return this; }
  send(m) { this.ws.send(JSON.stringify(m)); return this; }
  async until(f, what) { for (let i = 0; i < 600; i++) { if (f(this)) return; await new Promise((r) => setTimeout(r, 10)); } throw new Error('timeout: ' + (what || f)); }
}
const client = () => new Client().open();
test.after(async () => { await stop(); fs.rmSync(DATA, { recursive: true, force: true }); });

test('rooms, secrecy, reconnecting, spectators, restart', async () => {
  await boot();
  const a = await client(); a.send({ t: 'create', name: '  Asha  ' }); await a.until((c) => c.s);
  assert.equal(a.s.players[0].name, 'Asha');
  const code = a.s.code;
  const b = await client(); b.send({ t: 'join', code: code.toLowerCase(), name: 'asha' }); await b.until((c) => c.s);
  assert.equal(b.s.players[1].name, 'asha 2', 'names stay unique');
  b.send({ t: 'start' }).send({ t: 'addBot' }); await b.until((c) => c.errs.length === 2); assert.deepEqual(b.errs, ['hostOnly', 'hostOnly']);
  for (let i = 0; i < 3; i++) a.send({ t: 'addBot' });
  a.send({ t: 'settings', power: 'raydurlabh', on: true }); a.send({ t: 'settings', power: 'umichand', on: true });
  await a.until((c) => c.s.canStart === 'tooManyEicPowers'); a.send({ t: 'start' }); await a.until((c) => c.errs.includes('tooManyEicPowers'));
  a.send({ t: 'settings', power: 'umichand', on: false }); a.send({ t: 'start' }); await b.until((c) => c.s.game);

  const w = await client(); w.send({ t: 'join', code, name: 'Watcher' }); await w.until((c) => c.s);
  assert.ok(w.s.spectator && !w.s.game.me && !/mirmadan|mirjafar/.test(w.raw), 'spectators learn nothing');
  for (const c of [a, b, w]) for (const x of [a, b]) assert.ok(!c.raw.includes(x.me.token), 'tokens are never shared');
  w.send({ t: 'vote', yes: true }); await w.until((c) => c.errs.includes('notPlayer'));

  const role = b.s.game.me.char; const id = b.me.id; const token = b.me.token;
  b.ws.terminate(); await a.until((c) => !c.s.players.find((p) => p.id === id).online);
  const b2 = await client(); b2.send({ t: 'join', code, token }); await b2.until((c) => c.s);
  assert.deepEqual([b2.me.id, b2.s.game.me.char], [id, role], 'same seat and card after reconnecting');

  a.ws.close(); b2.ws.close(); w.ws.close(); await stop(); await boot();
  const b3 = await client(); b3.send({ t: 'join', code, token }); await b3.until((c) => c.s);
  assert.deepEqual([b3.s.game.phase, b3.s.game.me.char], ['night', role], 'game survives a restart');
  const a2 = await client(); a2.send({ t: 'join', code, token: a.me.token }); await a2.until((c) => c.s && c.s.host === c.me.id);

  a2.send({ t: 'ready' }); b3.send({ t: 'leave' }); await b3.until((c) => c.bye);
  await a2.until((c) => c.s.game.phase !== 'night', 'computer plays for someone who left');
  a2.send({ t: 'auto', id, on: true }); a2.send({ t: 'chat', text: 'hi', secret: true }); await a2.until((c) => c.errs.includes('notEic'));
  // Junk must not hurt the server.
  for (const j of ['null', '[]', '{"t":"__proto__"}', '{"t":"constructor"}', '{"t":"pick","id":{}}', '{"t":"settings","power":"__proto__","on":true}', '{bad']) a2.ws.send(j);
  a2.send({ t: 'lobby' }); await a2.until((c) => !c.s.game && c.s.players.length === 6, 'spectator is seated');
  a2.send({ t: 'remove', id: a2.s.players[2].id }); await a2.until((c) => c.s.players.length === 5);
  for (const c of [a2]) c.ws.close();
  assert.equal(proc.exitCode, null);
});

test('one person with nine computer players finishes a whole game', async () => {
  const a = await client(); a.send({ t: 'create', name: 'Solo' }); await a.until((c) => c.s);
  for (let i = 0; i < 9; i++) a.send({ t: 'addBot' });
  a.send({ t: 'settings', spy: true }); a.send({ t: 'start' }); await a.until((c) => c.s.game);
  const t = setInterval(() => {
    const g = a.s.game; if (!g || !g.waiting.includes(a.me.id)) return;
    if (g.phase === 'propose') { const need = g.teamSizes[g.chapter - 1]; if (g.team.length === need) a.send({ t: 'propose' }); else a.send({ t: 'pick', id: g.order.find((x) => !g.team.includes(x)) }); }
    else if (g.phase === 'vote') a.send({ t: 'vote', yes: true });
    else if (g.phase === 'quest') a.send({ t: 'play', success: true });
    else if (g.phase === 'spy') a.send({ t: 'spy', id: g.spy.targets[0] });
    else if (g.phase === 'assassin') a.send({ t: 'assassinate', id: g.order.find((x) => !g.revealed[x]) });
    else a.send({ t: 'ready', n: g.phaseNo });
  }, 60);
  try { for (let i = 0; i < 3 && !(a.s.game.phase === 'over'); i++) await a.until((c) => c.s.game.phase === 'over').catch(() => {}); } finally { clearInterval(t); }
  assert.equal(a.s.game.phase, 'over'); assert.equal(Object.keys(a.s.game.revealed).length, 10);
  a.ws.close();
});
