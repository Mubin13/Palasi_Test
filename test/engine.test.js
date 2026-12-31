'use strict';
const test = require('node:test');
const assert = require('node:assert');
const G = require('../game');
const { decide } = require('../bots');

const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i);
const S = (o = {}) => ({ ...G.defaultSettings(), ...o, powers: { ...G.defaultSettings().powers, ...(o.powers || {}) } });
const by = (g, char) => g.order.find((x) => g.roles[x].char === char);
const eic = (g) => g.order.filter((x) => g.roles[x].side === 'e');
const nawab = (g) => g.order.filter((x) => g.roles[x].side === 'n');
const allReady = (g) => { const n = g.phaseNo; for (const x of g.order) if (g.phaseNo === n) G.act(g, x, { t: 'ready' }); };
const ok = (r) => assert.strictEqual(r, null);
function propose(g, team) { for (const x of team) ok(G.act(g, G.leaderId(g), { t: 'pick', id: x })); ok(G.act(g, G.leaderId(g), { t: 'propose' })); }
function vote(g, yes) { g.order.forEach((x, i) => ok(G.act(g, x, { t: 'vote', yes: i < yes }))); }
/** Plays one chapter with `fails` betrayals and stops on the result. */
function chapter(g, fails) {
  const size = G.teamSize(g.order.length, g.chapter);
  const e = eic(g).slice(0, fails);
  const team = [...e, ...nawab(g)].slice(0, size);
  propose(g, team); vote(g, g.order.length); allReady(g);
  assert.equal(g.phase, 'quest');
  for (const x of team) ok(G.act(g, x, { t: 'play', success: !e.includes(x) }));
  assert.equal(g.phase, 'questResult');
}
const start = (n, s) => { const g = G.createGame(ids(n), S(s)); allReady(g); return g; };

test('side sizes follow the rulebook table', () => {
  const t = { 5: [3, 2], 6: [4, 2], 7: [4, 3], 8: [5, 3], 9: [6, 3], 10: [6, 4] };
  for (const n in t) for (let k = 0; k < 40; k++) {
    const g = G.createGame(ids(+n), S());
    assert.deepEqual([nawab(g).length, eic(g).length], t[n]);
    assert.ok(by(g, 'mirmadan') && by(g, 'mirjafar'));
    assert.equal(new Set(g.order.map((x) => g.roles[x].char)).size, +n, 'no duplicate characters');
  }
});

test('team sizes and the two-betrayal rule', () => {
  assert.deepEqual(G.TEAM, { 5: [2, 3, 2, 3, 3], 6: [2, 3, 4, 3, 4], 7: [2, 3, 3, 4, 4], 8: [3, 4, 4, 5, 5], 9: [3, 4, 4, 5, 5], 10: [3, 4, 4, 5, 5] });
  for (let n = 5; n <= 10; n++) for (let c = 1; c <= 5; c++) assert.equal(G.failsNeeded(n, c), n >= 7 && c === 4 ? 2 : 1);
});

test('EIC power cards are limited by EIC seats', () => {
  const all = { raydurlabh: true, umichand: true, ghaseti: true };
  assert.equal(G.checkSettings(5, S({ powers: { raydurlabh: true, umichand: true } })), 'tooManyEicPowers');
  assert.equal(G.checkSettings(7, S({ powers: all })), 'tooManyEicPowers');
  assert.equal(G.checkSettings(10, S({ powers: all })), null);
  assert.equal(G.checkSettings(4, S()), 'needPlayers');
});

test('night knowledge without powers', () => {
  const g = G.createGame(ids(10), S());
  const E = eic(g);
  assert.deepEqual(G.intel(g, by(g, 'mirmadan')).ids.sort(), E.slice().sort());
  for (const x of E) assert.deepEqual(G.intel(g, x).ids.sort(), E.filter((y) => y !== x).sort());
  for (const x of nawab(g)) if (g.roles[x].char !== 'mirmadan') assert.deepEqual(G.intel(g, x), { kind: 'none', ids: [] });
});

test('night knowledge with all powers', () => {
  const g = G.createGame(ids(10), S({ powers: { mohanlal: true, raydurlabh: true, umichand: true, ghaseti: true } }));
  const [mm, ml, mj, rd, um, gh] = ['mirmadan', 'mohanlal', 'mirjafar', 'raydurlabh', 'umichand', 'ghaseti'].map((c) => by(g, c));
  assert.deepEqual(G.intel(g, mm).ids.sort(), [mj, um, gh].sort());
  assert.deepEqual(G.intel(g, ml).ids.sort(), [mm, gh].sort());
  assert.deepEqual(G.intel(g, um), { kind: 'alone', ids: [] });
  assert.deepEqual(G.intel(g, mj).ids.sort(), [rd, gh].sort());
  assert.deepEqual(G.intel(g, rd).ids.sort(), [mj, gh].sort());
});

test('a tied vote fails and Senapati passes to the left', () => {
  const g = start(6);
  const L = g.leader;
  propose(g, g.order.slice(0, 2)); vote(g, 3); allReady(g);
  assert.equal(g.phase, 'propose'); assert.equal(g.attempt, 2); assert.equal(g.leader, (L + 1) % 6);
  propose(g, g.order.slice(0, 2)); vote(g, 4); allReady(g);
  assert.equal(g.phase, 'quest');
});

test('five failed teams in one chapter: EIC wins', () => {
  const g = start(5);
  for (let i = 0; i < 5; i++) { assert.equal(g.phase, 'propose'); propose(g, g.order.slice(0, 2)); vote(g, 0); allReady(g); }
  assert.deepEqual([g.phase, g.winner, g.reason], ['over', 'e', 'rejected']);
});

test('failed-team counter resets each chapter', () => {
  const g = start(5);
  for (let i = 0; i < 4; i++) { propose(g, g.order.slice(0, 2)); vote(g, 0); allReady(g); }
  assert.equal(g.attempt, 5);
  chapter(g, 0); allReady(g);
  assert.deepEqual([g.chapter, g.attempt], [2, 1]);
});

test('Nawab side cannot betray; outsiders cannot play; no second card', () => {
  const g = start(5);
  const [a, b] = nawab(g); const out = g.order.find((x) => x !== a && x !== b);
  propose(g, [a, b]); vote(g, 5); allReady(g);
  assert.equal(G.act(g, a, { t: 'play', success: false }), 'mustSucceed');
  assert.equal(G.act(g, out, { t: 'play', success: true }), 'notOnTeam');
  ok(G.act(g, a, { t: 'play', success: true }));
  assert.equal(G.act(g, a, { t: 'play', success: true }), 'alreadyPlayed');
});

test('chapter 4 with 7 players needs two betrayals', () => {
  for (const [f, w] of [[1, 'n'], [2, 'e']]) {
    const g = start(7);
    chapter(g, 0); allReady(g); chapter(g, 1); allReady(g); chapter(g, 1); allReady(g);
    chapter(g, f); assert.equal(g.results[3].win, w);
  }
});

test('three EIC chapters end the game at once', () => {
  const g = start(5);
  for (let i = 0; i < 3; i++) { chapter(g, 1); allReady(g); }
  assert.deepEqual([g.phase, g.winner, g.reason], ['over', 'e', 'chapters']);
});

test('Mir Jafar gets one last guess', () => {
  for (const hit of [true, false]) {
    const g = start(5);
    for (let i = 0; i < 3; i++) { chapter(g, 0); allReady(g); }
    assert.equal(g.phase, 'assassin');
    const mj = by(g, 'mirjafar'); const mm = by(g, 'mirmadan');
    assert.equal(G.act(g, mm, { t: 'assassinate', id: mj }), 'notJafar');
    assert.equal(G.act(g, mj, { t: 'assassinate', id: eic(g).find((x) => x !== mj) }), 'badTarget');
    ok(G.act(g, mj, { t: 'assassinate', id: hit ? mm : nawab(g).find((x) => x !== mm) }));
    assert.deepEqual([g.phase, g.winner, g.reason], ['over', hit ? 'e' : 'n', hit ? 'found' : 'missed']);
  }
});

test('spy variant: three spies, after chapters 2, 3 and 4, never a past spy', () => {
  const g = start(7, { spy: true });
  const first = g.order[(g.leader - 1 + 7) % 7];
  assert.equal(g.spy.holder, first);
  chapter(g, 0); allReady(g); assert.equal(g.phase, 'propose', 'no spying after chapter 1');
  const spies = [first];
  for (const f of [1, 0, 2]) {
    chapter(g, f); allReady(g); assert.equal(g.phase, 'spy');
    const h = g.spy.holder; assert.equal(h, spies.at(-1));
    for (const s of spies) assert.equal(G.act(g, h, { t: 'spy', id: s }), 'badTarget');
    const t = G.spyTargets(g)[0]; ok(G.act(g, h, { t: 'spy', id: t }));
    assert.equal(G.view(g, h).spy.checks.at(-1).side, g.roles[t].side);
    for (const x of g.order) if (x !== h) assert.ok(!('side' in G.view(g, x).spy.checks.at(-1)), 'result is private');
    allReady(g); spies.push(t);
  }
  assert.equal(g.chapter, 5); chapter(g, 0); allReady(g); assert.equal(g.phase, 'assassin');
});

test('views never leak secrets, whole random games with bots', () => {
  let games = 0; const win = { n: 0, e: 0 };
  const P = ['mohanlal', 'raydurlabh', 'umichand', 'ghaseti'];
  for (let n = 5; n <= 10; n++) for (let k = 0; k < 120; k++) {
    const powers = Object.fromEntries(P.map((p) => [p, Math.random() < 0.5]));
    const s = S({ powers, spy: k % 2 === 0, timer: k % 3 ? 0 : 60 });
    if (G.checkSettings(n, s)) continue;
    const g = G.createGame(ids(n), s);
    for (let step = 0; g.phase !== 'over'; step++) {
      assert.ok(step < 5000, 'game must finish');
      for (const x of [...g.order, 'spectator']) {
        const v = G.view(g, x); const txt = JSON.stringify(v);
        assert.ok(!('roles' in v) && !('votes' in v) && !('plays' in v));
        const shown = v.revealed ? Object.keys(v.revealed) : [];
        if (g.phase === 'assassin') assert.ok(shown.every((y) => g.roles[y].side === 'e'));
        else assert.equal(shown.length, 0);
        if (x === 'spectator') { assert.ok(!v.me); if (g.phase !== 'assassin') assert.ok(!/mirmadan|mirjafar/.test(txt)); }
      }
      if (g.deadline && Math.random() < 0.05) { G.timeout(g); continue; }
      const w = G.waitingFor(g); const x = w[Math.floor(Math.random() * w.length)];
      ok(G.act(g, x, decide(g, x)));
    }
    games++; win[g.winner]++;
    assert.ok(g.results.filter((r) => r.win === 'n').length <= 3 && g.results.length <= 5);
  }
  console.log('games', games, win);
  assert.ok(games > 300);
});
