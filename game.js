'use strict';
/*
 * Palashi rules engine: the "gamemaster".
 * Pure game logic with no networking, so every rule can be tested directly.
 * Sides: 'n' = Nawab, 'e' = East India Company (EIC).
 */
const crypto = require('crypto');

const MIN_PLAYERS = 5;
const MAX_PLAYERS = 10;
const MAX_ATTEMPTS = 5;

// Rulebook: number of players per side (Mir Madan / Mir Jafar included).
const SIDES = { 5: [3, 2], 6: [4, 2], 7: [4, 3], 8: [5, 3], 9: [6, 3], 10: [6, 4] };
// Rulebook: team size for chapters 1 to 5.
const TEAM = {
  5: [2, 3, 2, 3, 3], 6: [2, 3, 4, 3, 4], 7: [2, 3, 3, 4, 4],
  8: [3, 4, 4, 5, 5], 9: [3, 4, 4, 5, 5], 10: [3, 4, 4, 5, 5],
};
const NAWAB_PLAIN = ['siraj', 'mohanlal', 'lutfunnisa', 'debusi', 'stfre'];
const EIC_PLAIN = ['raydurlabh', 'ghaseti', 'umichand'];
const EIC_POWERS = ['raydurlabh', 'umichand', 'ghaseti'];
const POWERS = ['mohanlal', ...EIC_POWERS];
const TIMERS = [0, 60, 90, 120, 180, 300];

/** Betrayal cards the EIC needs to win a chapter (2 in chapter 4 with 7+ players). */
const failsNeeded = (n, chapter) => (n >= 7 && chapter === 4 ? 2 : 1);
const teamSize = (n, chapter) => TEAM[n][chapter - 1];

function shuffle(list, rnd = crypto.randomInt) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const defaultSettings = () => ({
  powers: { mohanlal: false, raydurlabh: false, umichand: false, ghaseti: false },
  spy: false,
  openVotes: false, // false: only the totals of a team vote are shown
  timer: 0,
});

/** Returns an error key, or null when a game with these settings can start. */
function checkSettings(n, settings) {
  if (n < MIN_PLAYERS) return 'needPlayers';
  if (n > MAX_PLAYERS) return 'tooMany';
  const used = EIC_POWERS.filter((p) => settings.powers[p]).length;
  if (used > SIDES[n][1] - 1) return 'tooManyEicPowers';
  return null;
}

function dealRoles(ids, settings, rnd) {
  const [nN, nE] = SIDES[ids.length];
  const nawab = [{ char: 'mirmadan', side: 'n', power: true }];
  if (settings.powers.mohanlal) nawab.push({ char: 'mohanlal', side: 'n', power: true });
  const nPool = shuffle(NAWAB_PLAIN.filter((c) => !(c === 'mohanlal' && settings.powers.mohanlal)), rnd);
  while (nawab.length < nN) nawab.push({ char: nPool.pop(), side: 'n', power: false });

  const eic = [{ char: 'mirjafar', side: 'e', power: true }];
  for (const p of EIC_POWERS) if (settings.powers[p]) eic.push({ char: p, side: 'e', power: true });
  const ePool = shuffle(EIC_PLAIN.filter((c) => !settings.powers[c]), rnd);
  while (eic.length < nE) eic.push({ char: ePool.pop(), side: 'e', power: false });

  const deck = shuffle([...nawab, ...eic], rnd);
  return Object.fromEntries(ids.map((id, i) => [id, deck[i]]));
}

function createGame(ids, settings, now = Date.now(), rnd = crypto.randomInt) {
  const err = checkSettings(ids.length, settings);
  if (err) throw new Error(err);
  const leader = rnd(ids.length);
  const g = {
    order: ids.slice(), // clockwise seating: "left" is the next index
    settings: JSON.parse(JSON.stringify(settings)),
    roles: dealRoles(ids, settings, rnd),
    phase: null, deadline: 0, phaseNo: 0,
    chapter: 1, attempt: 1, leader,
    team: [], votes: {}, plays: {}, ready: {},
    results: [], log: [],
    // The first spy sits to the right of the first Senapati.
    spy: settings.spy ? { holder: ids[(leader - 1 + ids.length) % ids.length], past: [], checks: [] } : null,
    suggest: {}, target: null, winner: null, reason: null,
  };
  setPhase(g, 'night', now);
  return g;
}

const size = (g) => g.order.length;
const leaderId = (g) => g.order[g.leader];
const wins = (g, side) => g.results.filter((r) => r.win === side).length;
const isEic = (g, id) => g.roles[id].side === 'e';

function phaseSeconds(g, phase) {
  const T = g.settings.timer;
  switch (phase) {
    // Results are always timed, so the game keeps moving by itself.
    case 'voteResult': return 12;
    case 'questResult': return 20;
    case 'spyResult': return 25;
    case 'over': return 0;
    case 'night': return T ? Math.max(60, T) : 0;
    case 'propose': return T;
    case 'vote': return T ? Math.max(30, Math.round(T / 2)) : 0;
    case 'quest': return T ? Math.max(30, Math.round(T / 2)) : 0;
    case 'spy': return T;
    case 'assassin': return T ? Math.round(T * 1.5) : 0;
    default: return 0;
  }
}

function setPhase(g, phase, now) {
  g.phase = phase;
  g.phaseNo++;
  g.ready = {};
  const s = phaseSeconds(g, phase);
  g.deadline = s ? now + s * 1000 : 0;
}

/** Secret knowledge each character receives during the night. */
function intel(g, id) {
  const me = g.roles[id];
  const others = g.order.filter((x) => x !== id);
  const has = (x, c) => g.roles[x].char === c && g.roles[x].power;
  if (me.char === 'mirmadan') {
    return { kind: 'eic', ids: others.filter((x) => isEic(g, x) && !has(x, 'raydurlabh')) };
  }
  if (me.char === 'mohanlal' && me.power) {
    return { kind: 'madan', ids: others.filter((x) => g.roles[x].char === 'mirmadan' || has(x, 'ghaseti')) };
  }
  if (me.side === 'e') {
    if (me.char === 'umichand' && me.power) return { kind: 'alone', ids: [] };
    return { kind: 'mates', ids: others.filter((x) => isEic(g, x) && !has(x, 'umichand')) };
  }
  return { kind: 'none', ids: [] };
}

function spyTargets(g) {
  if (!g.spy) return [];
  return g.order.filter((x) => x !== g.spy.holder && !g.spy.past.includes(x));
}

function finish(g, winner, reason, now) {
  g.winner = winner;
  g.reason = reason;
  setPhase(g, 'over', now);
}

function nextLeader(g) { g.leader = (g.leader + 1) % size(g); }

function startPropose(g, now) {
  g.team = []; g.votes = {}; g.plays = {};
  setPhase(g, 'propose', now);
}

function resolveVote(g, now) {
  const yes = g.order.filter((id) => g.votes[id]).length;
  const ok = yes > size(g) - yes; // a tie fails
  g.log.push({ k: 'vote', ch: g.chapter, att: g.attempt, leader: leaderId(g), team: g.team.slice(), votes: { ...g.votes }, ok });
  setPhase(g, 'voteResult', now);
}

function resolveQuest(g, now, rnd) {
  const cards = shuffle(g.team.map((id) => (g.plays[id] ? 's' : 'f')), rnd);
  const fails = cards.filter((c) => c === 'f').length;
  const need = failsNeeded(size(g), g.chapter);
  const r = { ch: g.chapter, win: fails >= need ? 'e' : 'n', fails, need, team: g.team.slice(), cards };
  g.results.push(r);
  g.log.push({ k: 'quest', ...r });
  g.plays = {}; // who played what is destroyed immediately
  setPhase(g, 'questResult', now);
}

function nextChapter(g, now) {
  g.chapter++; g.attempt = 1;
  nextLeader(g);
  startPropose(g, now);
}

/** Moves on from a "look at this" phase. */
function advance(g, now) {
  switch (g.phase) {
    case 'night': return startPropose(g, now);
    case 'voteResult': {
      const last = g.log[g.log.length - 1];
      if (last.ok) { g.plays = {}; return setPhase(g, 'quest', now); }
      if (g.attempt >= MAX_ATTEMPTS) return finish(g, 'e', 'rejected', now);
      g.attempt++;
      nextLeader(g);
      return startPropose(g, now);
    }
    case 'questResult':
      if (wins(g, 'e') >= 3) return finish(g, 'e', 'chapters', now);
      if (wins(g, 'n') >= 3) { g.suggest = {}; return setPhase(g, 'assassin', now); }
      if (g.spy && g.chapter >= 2 && g.chapter <= 4) return setPhase(g, 'spy', now);
      return nextChapter(g, now);
    case 'spyResult': {
      const c = g.spy.checks[g.spy.checks.length - 1];
      g.spy.past.push(c.by);
      g.spy.holder = c.target;
      return nextChapter(g, now);
    }
  }
}

const ACKS = ['night', 'voteResult', 'questResult', 'spyResult'];

/** Applies a player's action. Returns an error key or null. */
function act(g, id, a, now = Date.now(), rnd = crypto.randomInt) {
  if (!g.order.includes(id)) return 'notPlayer';
  const inGame = (x) => typeof x === 'string' && g.order.includes(x);
  switch (a.t) {
    case 'ready':
      if (!ACKS.includes(g.phase)) return 'wrongPhase';
      if (a.n !== undefined && a.n !== g.phaseNo) return null; // late tap for an earlier screen
      g.ready[id] = true;
      if (g.order.every((x) => g.ready[x])) advance(g, now);
      return null;
    case 'pick': {
      if (g.phase !== 'propose') return 'wrongPhase';
      if (id !== leaderId(g)) return 'notLeader';
      if (!inGame(a.id)) return 'badTarget';
      if (g.team.includes(a.id)) g.team = g.team.filter((x) => x !== a.id);
      else if (g.team.length >= teamSize(size(g), g.chapter)) return 'teamFull';
      else g.team.push(a.id);
      return null;
    }
    case 'propose':
      if (g.phase !== 'propose') return 'wrongPhase';
      if (id !== leaderId(g)) return 'notLeader';
      if (g.team.length !== teamSize(size(g), g.chapter)) return 'teamSize';
      g.votes = {};
      setPhase(g, 'vote', now);
      return null;
    case 'vote':
      if (g.phase !== 'vote') return 'wrongPhase';
      if (typeof a.yes !== 'boolean') return 'bad';
      g.votes[id] = a.yes;
      if (g.order.every((x) => x in g.votes)) resolveVote(g, now);
      return null;
    case 'play':
      if (g.phase !== 'quest') return 'wrongPhase';
      if (!g.team.includes(id)) return 'notOnTeam';
      if (typeof a.success !== 'boolean') return 'bad';
      if (id in g.plays) return 'alreadyPlayed';
      if (!a.success && !isEic(g, id)) return 'mustSucceed';
      g.plays[id] = a.success;
      if (g.team.every((x) => x in g.plays)) resolveQuest(g, now, rnd);
      return null;
    case 'spy':
      if (g.phase !== 'spy') return 'wrongPhase';
      if (id !== g.spy.holder) return 'notSpy';
      if (!spyTargets(g).includes(a.id)) return 'badTarget';
      g.spy.checks.push({ ch: g.chapter, by: id, target: a.id, side: g.roles[a.id].side });
      g.log.push({ k: 'spy', ch: g.chapter, by: id, target: a.id });
      setPhase(g, 'spyResult', now);
      return null;
    case 'suggest':
      if (g.phase !== 'assassin') return 'wrongPhase';
      if (!isEic(g, id)) return 'notEic';
      if (!inGame(a.id) || isEic(g, a.id)) return 'badTarget';
      g.suggest[id] = a.id;
      return null;
    case 'assassinate': {
      if (g.phase !== 'assassin') return 'wrongPhase';
      if (g.roles[id].char !== 'mirjafar') return 'notJafar';
      if (!inGame(a.id) || isEic(g, a.id)) return 'badTarget';
      const hit = g.roles[a.id].char === 'mirmadan';
      g.target = a.id;
      g.log.push({ k: 'assassin', by: id, target: a.id, hit });
      finish(g, hit ? 'e' : 'n', hit ? 'found' : 'missed', now);
      return null;
    }
    default: return 'bad';
  }
}

/** When the clock runs out the gamemaster acts for whoever is late. */
function timeout(g, now = Date.now(), rnd = crypto.randomInt) {
  const pickOne = (l) => l[rnd(l.length)];
  switch (g.phase) {
    case 'propose': {
      const rest = shuffle(g.order.filter((x) => !g.team.includes(x)), rnd);
      while (g.team.length < teamSize(size(g), g.chapter)) g.team.push(rest.pop());
      act(g, leaderId(g), { t: 'propose' }, now, rnd);
      break;
    }
    case 'vote': // no vote given counts as "no"
      for (const id of g.order) if (!(id in g.votes)) g.votes[id] = false;
      resolveVote(g, now);
      break;
    case 'quest':
      for (const id of g.team) if (!(id in g.plays)) g.plays[id] = true;
      resolveQuest(g, now, rnd);
      break;
    case 'spy': act(g, g.spy.holder, { t: 'spy', id: pickOne(spyTargets(g)) }, now, rnd); break;
    case 'assassin': {
      const jafar = g.order.find((x) => g.roles[x].char === 'mirjafar');
      const target = g.suggest[jafar] || topSuggestion(g) || pickOne(g.order.filter((x) => !isEic(g, x)));
      act(g, jafar, { t: 'assassinate', id: target }, now, rnd);
      break;
    }
    case 'over': break;
    default: advance(g, now);
  }
}

function topSuggestion(g) {
  const c = {};
  for (const id of Object.values(g.suggest)) c[id] = (c[id] || 0) + 1;
  return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || null;
}

/** Players the gamemaster is currently waiting for. */
function waitingFor(g) {
  switch (g.phase) {
    case 'propose': return [leaderId(g)];
    case 'vote': return g.order.filter((x) => !(x in g.votes));
    case 'quest': return g.team.filter((x) => !(x in g.plays));
    case 'spy': return [g.spy.holder];
    case 'assassin': return g.order.filter((x) => g.roles[x].char === 'mirjafar');
    case 'over': return [];
    default: return g.order.filter((x) => !g.ready[x]);
  }
}

/**
 * What one player is allowed to see. This is the only thing that ever leaves
 * the server, so nobody can read secrets out of the browser.
 */
function view(g, id) {
  const n = size(g);
  const me = g.roles[id] || null; // null: spectator
  const over = g.phase === 'over';
  const publicLog = (l) => {
    if (l.k !== 'vote') return l;
    const { votes, ...rest } = l;
    const yes = Object.values(votes).filter(Boolean).length;
    return { ...rest, yes, no: n - yes, ...(g.settings.openVotes ? { votes } : {}) };
  };
  const v = {
    phase: g.phase, phaseNo: g.phaseNo, deadline: g.deadline,
    order: g.order, settings: g.settings, sides: SIDES[n],
    teamSizes: TEAM[n], need: [1, 2, 3, 4, 5].map((c) => failsNeeded(n, c)),
    chapter: g.chapter, attempt: g.attempt, leader: leaderId(g),
    team: g.team, results: g.results, log: g.log.map(publicLog),
    voted: Object.keys(g.votes), played: Object.keys(g.plays), ready: Object.keys(g.ready),
    waiting: waitingFor(g),
    winner: g.winner, reason: g.reason, target: g.target,
    spy: g.spy && {
      holder: g.spy.holder, past: g.spy.past,
      targets: g.phase === 'spy' ? spyTargets(g) : [],
      checks: g.spy.checks.map((c) => ({ ch: c.ch, by: c.by, target: c.target, ...(over || c.by === id ? { side: c.side } : {}) })),
    },
  };
  if (me) {
    v.me = { ...me, intel: intel(g, id) };
    if (g.phase === 'vote' && id in g.votes) v.myVote = g.votes[id];
    if (g.phase === 'quest' && id in g.plays) v.myPlay = g.plays[id];
  }
  if (g.phase === 'assassin') {
    // EIC steps out of the shadows; every Nawab character stays hidden.
    v.revealed = Object.fromEntries(g.order.filter((x) => isEic(g, x)).map((x) => [x, g.roles[x]]));
    if (me && me.side === 'e') v.suggest = g.suggest;
  }
  if (over) v.revealed = g.roles;
  return v;
}

module.exports = {
  MIN_PLAYERS, MAX_PLAYERS, MAX_ATTEMPTS, SIDES, TEAM, POWERS, EIC_POWERS, TIMERS,
  defaultSettings, checkSettings, createGame, act, timeout, view, intel, waitingFor,
  spyTargets, leaderId, teamSize, failsNeeded, topSuggestion, shuffle,
};
