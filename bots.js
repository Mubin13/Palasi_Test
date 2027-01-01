'use strict';
/* Simple computer players. They only use what their own character is allowed to know. */
const G = require('./game');

const chance = (p) => Math.random() < p;
const sample = (l) => l[Math.floor(Math.random() * l.length)];

function knowledge(g, id) {
  const v = G.view(g, id);
  const { kind, ids } = v.me.intel;
  const score = {}; // higher = looks more like EIC
  for (const x of g.order) score[x] = 0;
  for (const r of g.results) {
    for (const x of r.team) score[x] += r.fails ? (r.fails / r.team.length) * 2 : -0.35;
  }
  for (const l of v.log) {
    if (l.k !== 'vote' || !l.votes) continue; // hidden votes stay hidden from the computer too
    const r = g.results.find((q) => q.ch === l.ch);
    if (r && l.ok && r.fails) for (const x of g.order) if (l.votes[x] && !l.team.includes(x)) score[x] += 0.15;
  }
  if (v.me.side === 'n') {
    if (kind === 'eic') for (const x of ids) score[x] += 10;
    if (kind === 'madan' && ids.length === 1) score[ids[0]] -= 10;
    if (v.spy) for (const c of v.spy.checks) if (c.side) score[c.target] += c.side === 'e' ? 10 : -10;
    score[id] = -20;
  }
  return { v, score, mates: kind === 'mates' ? ids : [] };
}

function decide(g, id) {
  const { v, score, mates } = knowledge(g, id);
  const evil = v.me.side === 'e';
  const n = g.order.length;
  const eicOn = (team) => team.filter((x) => x === id || mates.includes(x)).length;
  const need = G.failsNeeded(n, g.chapter);
  const wonBy = (s) => g.results.filter((r) => r.win === s).length;

  switch (g.phase) {
    case 'night': case 'voteResult': case 'questResult': case 'spyResult':
      return { t: 'ready' };
    case 'propose': {
      const want = G.teamSize(n, g.chapter);
      if (g.team.length === want) return { t: 'propose' };
      const jitter = {};
      for (const x of g.order) jitter[x] = score[x] + Math.random() * 0.3 + (evil && mates.includes(x) && need === 1 ? 0.8 : 0);
      const ranked = g.order.filter((x) => x !== id && !g.team.includes(x)).sort((a, b) => jitter[a] - jitter[b]);
      return { t: 'pick', id: g.team.includes(id) ? ranked[0] : id };
    }
    case 'vote': {
      if (G.leaderId(g) === id) return { t: 'vote', yes: true };
      if (evil) {
        const good = eicOn(g.team) >= need;
        return { t: 'vote', yes: good ? chance(0.85) : chance(g.attempt >= 4 ? 0.1 : 0.45) };
      }
      if (g.attempt >= G.MAX_ATTEMPTS) return { t: 'vote', yes: true };
      const worst = Math.max(...g.team.map((x) => score[x]));
      // Mir Madan now and then lets a bad team pass so that he stays hidden.
      if (worst >= 8) return { t: 'vote', yes: g.chapter === 1 && chance(0.25) };
      if (worst > 0.6) return { t: 'vote', yes: chance(0.2) };
      return { t: 'vote', yes: chance(g.team.includes(id) ? 0.9 : 0.65) };
    }
    case 'quest': {
      if (!evil) return { t: 'play', success: true };
      if (wonBy('e') === 2 || wonBy('n') === 2) return { t: 'play', success: false };
      if (need === 2 && eicOn(g.team) < 2) return { t: 'play', success: !chance(0.3) };
      if (g.chapter === 1) return { t: 'play', success: chance(0.5) };
      return { t: 'play', success: chance(eicOn(g.team) > 1 ? 0.35 : 0.12) };
    }
    case 'spy': {
      const t = G.spyTargets(g);
      if (evil) return { t: 'spy', id: sample(t) };
      const unknown = t.filter((x) => Math.abs(score[x]) < 8);
      return { t: 'spy', id: (unknown.length ? unknown : t).sort((a, b) => score[b] - score[a])[0] };
    }
    case 'assassin': {
      const top = G.topSuggestion(g); // listen to EIC friends first
      if (top) return { t: 'assassinate', id: top };
      const eic = Object.keys(v.revealed);
      const good = g.order.filter((x) => !eic.includes(x));
      const insight = {}; // who voted as if they already knew the truth?
      for (const x of good) insight[x] = Math.random() * 0.5;
      for (const l of v.log) {
        if (l.k !== 'vote' || !l.votes) continue;
        const dirty = l.team.some((x) => eic.includes(x));
        for (const x of good) insight[x] += l.votes[x] === !dirty ? 1 : -1;
      }
      return { t: 'assassinate', id: good.sort((a, b) => insight[b] - insight[a])[0] };
    }
  }
  return null;
}

module.exports = { decide };
