'use strict';
/* Palashi client. It only draws what the server sends; all rules live on the server. */
const $ = (s, r = document) => r.querySelector(s);
const app = $('#app'); const sheet = $('#sheet'); const peek = $('#peek');
const store = {
  get(k, d) { try { const v = localStorage.getItem('palashi.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('palashi.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
let lang = store.get('lang', (navigator.language || '').startsWith('bn') ? 'bn' : 'en');
let S = null;            // last state from the server
let ws = null; let lan = ''; let skew = 0; let retry = 0;
let session = store.get('session', null); // { code, token }
let wanted = null;       // message to send as soon as the socket opens
const U = { sel: null, card: null, key: '', seenChat: 0, seenSecret: 0, looked: false, sheet: null };

// ---------- helpers ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n) => (lang === 'bn' ? String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]) : String(n));
/** Text lookup. Values are escaped unless the plain version (tt) is used. */
function tt(k, v = {}) { return (TEXT[lang][k] ?? k).replace(/\{(\w+)\}/g, (_, x) => (typeof v[x] === 'number' ? num(v[x]) : v[x] ?? '')); }
const t = (k, v) => esc(tt(k, v));
const ord = (n) => (lang === 'bn' ? ORD_BN[n] : String(n));
const chapterName = (n) => t('chapter', { n: ord(n) });
const player = (id) => S.players.find((p) => p.id === id) || S.spectators.find((p) => p.id === id) || { id, name: '?', color: 0 };
const nm = (id) => player(id).name;
const names = (ids) => (ids.length ? ids.map(nm).join(', ') : tt('nobody'));
const charName = (c) => CHARS[c][lang];
const cardImg = (r) => `/img/${r.char}${r.power && !['mirmadan', 'mirjafar'].includes(r.char) ? '_p' : ''}.webp`;
const sideName = (s) => t('side_' + s);
const isHost = () => S.host === S.you;
const put = (el, html) => { if (el && el._h !== html) { el._h = html; el.innerHTML = html; } };
const act = (a, extra = '') => `data-a="${a}" ${extra}`;
const send = (m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
let toastT;
function toast(s) { const el = $('#toast'); el.textContent = s; try { el.hidePopover(); el.showPopover(); } catch { el.removeAttribute('popover'); } el.classList.add('on'); // on top of any open sheet
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 3600); }
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- sound, voice, screen ----------
let AC = null;
function tone(f, at = 0, d = 0.18, type = 'triangle', v = 0.12) {
  if (!store.get('sound', true)) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(); const g = AC.createGain(); const s = AC.currentTime + at;
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, s + d);
    o.connect(g).connect(AC.destination); o.start(s); o.stop(s + d + 0.02);
  } catch { /* no audio */ }
}
const SFX = {
  turn() { tone(392); tone(587, 0.13, 0.3); if (navigator.vibrate) try { navigator.vibrate([60, 60, 60]); } catch { /* */ } },
  drum(at = 0) { tone(95, at, 0.25, 'sine', 0.4); },
  flip(at = 0) { tone(240, at, 0.07, 'square', 0.04); },
  good(at = 0) { [392, 494, 587, 784].forEach((f, i) => tone(f, at + i * 0.1, 0.45)); },
  bad(at = 0) { [311, 277, 233, 155].forEach((f, i) => tone(f, at + i * 0.13, 0.5, 'sawtooth', 0.06)); },
};
const voiceFor = () => speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang));
function say(text) {
  if (!store.get('voice', false) || !('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text); u.lang = lang === 'bn' ? 'bn-BD' : 'en-GB'; const v = voiceFor(); if (v) u.voice = v; u.rate = 0.95;
  speechSynthesis.speak(u);
}
let lock = null;
async function awake() { try { if (S && S.game && !lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch { /* not supported */ } }

// ---------- connection ----------
function connect() {
  if (ws && ws.readyState < 2) return;
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  const me = ws; ws.binaryType = 'arraybuffer';
  ws.onopen = () => {
    retry = 0; $('#banner').hidden = true;
    if (wanted) { send(wanted); wanted = null; } else if (S && session) send({ t: 'join', ...session });
  };
  ws.onmessage = (e) => {
    if (typeof e.data !== 'string') return Voice.onAudio(e.data);
    const m = JSON.parse(e.data);
    if (m.t === 'state') return onState(m);
    if (m.t === 'you') { session = { code: m.code, token: m.token }; store.set('session', session); lan = m.lan || ''; history.replaceState(null, '', '/' + m.code); if (V.on) Voice.apply(); return; }
    if (m.t === 'rtc') return Voice.onRtc(m);
    if (m.t === 'relay') return Voice.onRelay(m);
    if (m.t === 'voiceoff') { Voice.leave(false); render(); return; }
    if (m.t === 'bye') { if (m.kicked) { toast(tt('kicked')); forget(); } home(); return; }
    if (m.t === 'err') return onError(m);
  };
  ws.onclose = () => {
    if (me !== ws || !S) return;
    $('#banner').textContent = tt('reconnect'); $('#banner').hidden = false;
    setTimeout(connect, Math.min(5000, 400 * 2 ** retry++));
  };
}
const forget = () => { session = null; store.set('session', null); };
function home() { Voice.leave(false); S = null; closeAll(); history.replaceState(null, '', '/'); render(); }
function request(m) { wanted = m; if (ws && ws.readyState === 1) { send(m); wanted = null; } else connect(); }
function onError(m) {
  if (m.for === 'join' && (m.key === 'noRoom' || m.key === 'gone')) {
    if (session && (!pathCode() || pathCode() === session.code)) forget();
    if (S) home(); else render();
  }
  if (['wrongPhase', 'alreadyPlayed', 'inGame'].includes(m.key)) return; // a harmless late tap
  toast(TEXT[lang]['e_' + m.key] ? tt('e_' + m.key) : tt('e_other'));
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (S) connect(); awake(); } });
setInterval(() => send({ t: 'ping' }), 25000);
const pathCode = () => { const m = location.pathname.match(/^\/([A-Za-z]{4})$/); return m ? m[1].toUpperCase() : ''; };

function onState(m) {
  const old = S; S = m; skew = m.now - Date.now();
  const g = S.game; const og = old && old.game;
  const key = g ? `${S.gameNo}:${g.phaseNo}` : 'lobby';
  if (key !== U.key) {
    const first = !old; U.key = key; U.sel = null; U.card = null;
    if (g && g.phase === 'night') U.looked = false;
    if (!og && g) closeAll();
    if (!first) announce(g, og);
    if (peek.open) peek.close();
    if (g && g.phase === 'over') closeAll();
    else if (g && sheet.open && g.waiting.includes(S.you)) toast(tt('yourTurn'));
  } else if (g && og && !og.waiting.includes(S.you) && g.waiting.includes(S.you)) SFX.turn();
  Voice.sync(); preload();
  render(); awake();
}
let preloaded = false;
function preload() {
  if (preloaded) return; preloaded = true;
  // Everyone loads every picture, so loading reveals nothing.
  const l = Object.keys(CHARS).flatMap((c) => (['mohanlal', 'raydurlabh', 'umichand', 'ghaseti'].includes(c) ? [c, c + '_p'] : [c]));
  [...l, 'back_char', 'back_quest', 'back_loyal', 'quest_success', 'quest_fail', 'loyal_n', 'loyal_e', 'victory_n', 'victory_e', 'vote_yes', 'vote_no', 'vote_back', 'team_sword', 'team_gun', 'senapati', ...[1, 2, 3, 4, 5].flatMap((i) => [`map${i}_n`, `map${i}_e`])].forEach((n) => { new Image().src = `/img/${n}.webp`; });
}
function announce(g, og) {
  if (!g) return;
  const mine = g.waiting.includes(S.you); const last = g.log[g.log.length - 1];
  const size = g.teamSizes[g.chapter - 1];
  if (g.phase === 'night') { SFX.drum(); SFX.drum(0.3); }
  if (g.phase === 'propose') { SFX.drum(); say(tt('v_chapter', { c: lang === 'bn' ? ORD_BN[g.chapter] : g.chapter, name: nm(g.leader), n: size })); if (mine) SFX.turn(); }
  if (g.phase === 'vote') { SFX.turn(); say(tt('v_vote', { names: names(g.team) })); }
  if (g.phase === 'voteResult') { SFX.flip(); SFX.flip(0.2); say(tt(last.ok ? 'v_ok' : 'v_no')); }
  if (g.phase === 'quest') { say(tt('v_quest')); if (mine) SFX.turn(); }
  if (g.phase === 'questResult') {
    const r = g.results[g.results.length - 1]; const d = revealTime(r) / 1000;
    r.cards.forEach((_, i) => SFX.drum(0.5 + i * 0.9)); SFX[r.win === 'n' ? 'good' : 'bad'](d);
    setTimeout(() => say(tt(r.win === 'n' ? 'chapterN' : 'chapterE', { n: ord(r.ch) })), d * 1000);
  }
  if (g.phase === 'spy') { say(tt('v_spy', { name: nm(g.spy.holder) })); if (mine) SFX.turn(); }
  if (g.phase === 'assassin') { SFX.drum(); SFX.drum(0.3); SFX.drum(0.6); say(tt('v_ass')); }
  if (g.phase === 'over' && og) { SFX[g.winner === 'n' ? 'good' : 'bad'](0.2); say(tt(g.winner === 'n' ? 'winN' : 'winE')); }
}
const revealTime = (r) => (reduced() ? 300 : 700 + r.cards.length * 900);

// ---------- screens ----------
function render() {
  document.documentElement.lang = lang;
  const screen = !S ? 'home' : S.game ? (S.game.phase === 'over' ? 'over' : S.game.phase === 'night' ? 'night' : 'game') : 'lobby';
  if (app.dataset.screen !== screen || app.dataset.lang !== lang) { app.dataset.screen = screen; app.dataset.lang = lang; app._h = null; app.innerHTML = ''; window.scrollTo(0, 0); }
  ({ home: drawHome, lobby: drawLobby, night: drawNight, game: drawGame, over: drawOver })[screen]();
  if (sheet.open && U.sheet) drawSheet();
  tickClock();
}
const langButton = () => `<button class="link" ${act('lang')} lang="${lang === 'bn' ? 'en' : 'bn'}">${t('langBtn')}</button>`;

function drawHome() {
  const code = pathCode(); const old = $('#name') ? $('#name').value : store.get('name', '');
  const back = session && (!code || code === session.code);
  put(app, `<div class="home">
    <header class="hero"><img class="logo" src="/img/logo.webp" alt="${t('title')}"><div class="heroart"><img src="/img/hero.webp" alt=""></div><p>${t('tagline')}</p></header>
    <form class="parch" data-form="${code ? 'join' : 'create'}">
      ${code ? `<h1>${t('joinTitle', { code })}</h1>` : ''}
      ${back ? `<button type="button" class="btn wide" ${act('return')}>${t('returnTo', { code: session.code })}</button>` : ''}
      <label for="name">${t('yourName')}</label>
      <input id="name" maxlength="16" autocomplete="nickname" value="${esc(old)}">
      ${code ? `<button class="btn wide">${t('join')}</button><button type="button" class="link dark" ${act('home')}>${t('otherRoom')}</button>`
    : `<button class="btn wide">${t('create')}</button>
      <div class="or">${t('or')}</div>
      <label for="code">${t('roomCode')}</label>
      <div class="row"><input id="code" class="code" maxlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCD"><button type="button" class="btn alt" ${act('joinCode')}>${t('join')}</button></div>`}
    </form>
    <nav><button class="link" ${act('rules')}>${t('rules')}</button>${langButton()}</nav></div>`);
}

const inviteUrl = () => `${/^(localhost|127\.|\[::1\])/.test(location.host) && lan ? lan : location.origin}/${S.code}`;
const SIDE_N = { 5: [3, 2], 6: [4, 2], 7: [4, 3], 8: [5, 3], 9: [6, 3], 10: [6, 4] };
const avatar = (p) => `<span class="av c${p.color}" aria-hidden="true">${esc([...p.name][0] || '?')}</span>`;

function drawLobby() {
  const n = S.players.length; const host = isHost(); const s = S.settings; const sides = SIDE_N[Math.max(5, Math.min(10, n))];
  const eicUsed = ['raydurlabh', 'umichand', 'ghaseti'].filter((c) => s.powers[c]).length;
  const url = inviteUrl();
  const list = S.players.map((p, i) => `<li><span class="face" data-voice="${p.id}">${avatar(p)}</span><span class="who"><b>${micMark(p)}${esc(p.name)}</b><small>${[p.id === S.you && t('you'), p.id === S.host && t('host'), p.bot && t('bot'), !p.online && t('offline')].filter(Boolean).join(' · ')}</small></span>
    ${host ? `<button class="ico" ${act('move', `data-id="${p.id}" data-by="-1"`)} aria-label="${t('up', { name: p.name })}" ${i ? '' : 'disabled'}>↑</button><button class="ico" ${act('move', `data-id="${p.id}" data-by="1"`)} aria-label="${t('down', { name: p.name })}" ${i < n - 1 ? '' : 'disabled'}>↓</button>${p.id !== S.you ? `<button class="ico" ${act('remove', `data-id="${p.id}"`)} aria-label="${t('removeP', { name: p.name })}">×</button>` : '<span class="ico"></span>'}` : ''}</li>`).join('');
  const power = (c) => { const on = s.powers[c]; return `<button class="power ${on ? 'on' : ''}" ${act('power', `data-c="${c}"`)} aria-pressed="${on}" ${host ? '' : 'disabled'}><img src="/img/${c}${on ? '_p' : ''}.webp" alt=""><span><b>${esc(charName(c))}</b><em class="h${c === 'mohanlal' ? 'n' : 'e'}">${t(c === 'mohanlal' ? 'team_n' : 'team_e')}</em><small>${t('helps_' + CHARS[c].helps)}</small><small>${esc(CHARS[c].p[lang])}</small><i>${t(on ? 'withPower' : 'noPower')}</i></span></button>`; };
  const timer = (v) => `<button ${act('timer', `data-v="${v}"`)} aria-pressed="${s.timer === v}" ${host ? '' : 'disabled'}>${v ? (v % 60 ? t('secs', { n: v }) : t('mins', { n: v / 60 })) : t('timerOff')}</button>`;
  const err = S.canStart;
  put(app, `<div class="lobby">
    <header class="bar"><span class="brand"><img src="/img/logo.webp" alt="${t('title')}"></span><button class="link" ${act('rules')}>${t('rules')}</button>${langButton()}</header>
    <section class="invite parch"><div><small>${t('roomCode')}</small><div class="bigcode" translate="no">${S.code}</div><button class="btn" ${act('share')}>${t('share')}</button></div><figure><img src="/qr?d=${encodeURIComponent(url)}" alt="${t('scan')}"><figcaption>${t('scan')}</figcaption></figure></section>
    <section><h2>${t('players')} <span>${num(n)}/${num(10)}</span></h2><p class="hint">${n < 5 ? t('needMore', { n: 5 - n }) : t('sidesLine', { n, a: sides[0], b: sides[1] })}</p><ol class="plist">${list}</ol>
      ${host ? `<div class="row wrap"><button class="btn alt" ${act('addBot')} ${n >= 10 ? 'disabled' : ''}>${t('addBot')}</button><button class="btn ghost" ${act('shuffle')}>${t('shuffleSeats')}</button></div>` : ''}<p class="hint">${t('seatHint')}</p>${S.spectators.length ? `<p class="hint">${t('watching', { names: S.spectators.map((p) => p.name).join(', ') })}</p>` : ''}</section>
    <section><h2>${t('vc')}</h2><div class="row"><button class="btn alt" style="flex:1" ${act('mic')}>${micIcon()} ${t('vc_' + micState())}</button>${V.on ? `<button class="btn ghost" ${act('micLeave')}>${t('vc_leave')}</button>` : ''}</div><p class="hint">${t('vc_hint')}</p></section>
    <section><h2>${t('powers')}</h2><p class="hint">${t(host ? 'powersHint' : 'powersHintGuest')}</p><div class="powers">${['mohanlal', 'umichand', 'raydurlabh', 'ghaseti'].map(power).join('')}</div>
      ${n >= 5 ? `<p class="hint ${err === 'tooManyEicPowers' ? 'warn' : ''}">${t('eicSlots', { a: eicUsed, b: sides[1] - 1 })}</p>` : ''}${s.powers.ghaseti && !s.powers.mohanlal ? `<p class="hint warn">${t('ghasetiHint')}</p>` : ''}</section>
    <section><h2>${t('spyVariant')}</h2><button class="power wide ${s.spy ? 'on' : ''}" ${act('spy')} aria-pressed="${s.spy}" ${host ? '' : 'disabled'}><img src="/img/back_loyal.webp" alt=""><span><small>${t('spyHint')}</small><i>${t(s.spy ? 'on' : 'off')}</i></span></button></section>
    <section><h2>${t('votes')}</h2><div class="seg">${[false, true].map((v) => `<button ${act('openVotes', `data-v="${v ? 1 : ''}"`)} aria-pressed="${!!s.openVotes === v}" ${host ? '' : 'disabled'}>${t(v ? 'votesOpen' : 'votesHidden')}</button>`).join('')}</div><p class="hint">${t(s.openVotes ? 'votesOpenHint' : 'votesHiddenHint')}</p></section>
    <section><h2>${t('timer')}</h2><div class="seg">${[0, 60, 90, 120, 180, 300].map(timer).join('')}</div><p class="hint">${t('timerHint')}</p></section>
    <button class="link" ${act('leave')}>${t('leave')}</button>
    <footer class="dock">${err && n >= 5 ? `<p class="warn">${t('e_' + err)}</p>` : ''}${host ? `<button class="btn wide" ${act('start')} ${err ? 'disabled' : ''}>${n < 5 ? t('needMore', { n: 5 - n }) : t('start')}</button>` : `<p>${t('waitHost')}</p>`}</footer></div>`);
}

// ---------- the night ----------
function cardFlip(r, cls = '') {
  return `<div class="flip hold ${cls}" ${act('hold')} role="button" tabindex="0" aria-label="${t('hold')}"><div class="in"><img class="b" src="/img/back_char.webp" alt=""><img class="f" src="${cardImg(r)}" alt=""></div></div>`;
}
function secretText(me) {
  const g = S.game; const { kind, ids } = me.intel; const p = g.settings.powers;
  const who = (l) => `<ul class="ids">${l.map((x) => `<li>${avatar(player(x))}${esc(nm(x))}</li>`).join('')}</ul>`;
  let h = '';
  if (kind === 'eic') h = `<p>${t('i_eic')}</p>${who(ids)}${p.raydurlabh ? `<p>${t('i_eicRay')}</p>` : ''}`;
  if (kind === 'mates') h = `${ids.length ? `<p>${t('i_mates')}</p>${who(ids)}` : ''}${p.umichand ? `<p>${t('i_matesUmi')}</p>` : ''}`;
  if (kind === 'madan') h = `<p>${t(ids.length > 1 ? 'i_madanTwo' : 'i_madanOne')}</p>${who(ids)}`;
  if (kind === 'alone') h = `<p>${t('i_alone')}</p>`;
  if (kind === 'none') h = `<p>${t('i_none')}</p>`;
  const power = me.power && CHARS[me.char].p ? `<p class="pw">${esc(CHARS[me.char].p[lang])}</p>` : '';
  return `<div class="secret s${me.side}"><h2>${t('youAre', { name: charName(me.char) })}</h2><p class="side">${sideName(me.side)}</p>${power}${h}<p class="goal">${t('goal_' + me.side)}</p></div>`;
}
const holdBox = (me) => `<div class="holdbox">${cardFlip(me)}<div class="under"><p class="cover"><b>${t('hold')}</b><br>${t('holdHint')}</p>${secretText(me)}</div></div>`;

function drawNight() {
  const g = S.game;
  if (!$('#nbar')) app.innerHTML = '<div class="nightscr"><div id="nbar"></div><div id="nbody"></div><footer class="dock" id="nfoot"></footer></div>';
  put($('#nbar'), topBar(t('night')));
  if (!g.me) { put($('#nbody'), `<p class="center">${t('spectator')}</p>`); put($('#nfoot'), `<p>${t('readyCount', { a: g.ready.length, b: g.order.length })}</p>`); return; }
  put($('#nbody'), holdBox(g.me));
  const isReady = g.ready.includes(S.you);
  put($('#nfoot'), isReady ? `<p>${t('waitReady', { names: names(g.waiting) })}</p>${stuck()}` : `<button class="btn wide" ${act('ready')} ${U.looked ? '' : 'disabled'}>${t(U.looked ? 'ready' : 'lookFirst')}</button><p class="hint">${t('readyCount', { a: g.ready.length, b: g.order.length })}</p>${stuck()}`);
}

// ---------- the table ----------
const svg = (d) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  off: svg('<path d="M9 9v2a3 3 0 0 0 5 2.2M15 10V6a3 3 0 0 0-5.9-.8M5 11a7 7 0 0 0 11 5.7M19 11a7 7 0 0 1-.6 2.8M12 18v3M4 3l16 17"/>'),
  phones: svg('<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="2"/><rect x="17" y="14" width="4" height="7" rx="2"/>'),
  chat: svg('<path d="M4 5h16v11H11l-5 4v-4H4z"/>'),
  menu: svg('<path d="M4 6h16M4 12h16M4 18h16"/>'),
};
const micMark = (p) => (p.voice ? `<span class="mm ${p.voice.muted ? 'mu' : ''}">${ICON[p.voice.muted ? 'off' : 'mic']}</span>` : '');
const micState = () => (!V.on ? 'join' : V.muted || V.noMic ? 'unmute' : 'mute');
const micIcon = () => ICON[{ join: 'phones', unmute: 'off', mute: 'mic' }[micState()]];
const micButton = () => `<button class="tb ic mic-${micState()}" ${act('mic')} aria-label="${t('vc_' + micState())}" title="${t('vc_' + micState())}">${micIcon()}</button>`;
const fresh = (list, seen) => (list || []).filter((c) => c.at > seen && c.by !== S.you).length;
const unread = () => fresh(S.chat, U.seenChat) + (S.game && S.game.phase === 'over' ? fresh(S.secret, U.seenSecret) : 0);
const inSecret = () => !!(U.sheet && U.sheet.secret && S.secret && S.game.phase === 'assassin');
function topBar(title) {
  const u = unread(); const g = S.game;
  return `<header class="bar"><h1>${title}</h1>${g.deadline ? `<span class="clock" data-deadline="${g.deadline}"></span>` : ''}${micButton()}<button class="tb ic" ${act('chat')} aria-label="${t('chat')}" title="${t('chat')}">${ICON.chat}${u ? `<b class="badge">${num(u)}</b>` : ''}</button><button class="tb ic" ${act('menu')} aria-label="${t('menu')}" title="${t('menu')}">${ICON.menu}</button></header>`;
}
function mapStrip() {
  const g = S.game; const live = g.phase === 'questResult';
  return `<div class="map">${[1, 2, 3, 4, 5].map((c) => {
    const r = g.results.find((x) => x.ch === c); const now = live && r && r.ch === g.chapter;
    const label = `${tt('chapter', { n: ord(c) })}. ${r && !now ? tt(r.win === 'n' ? 'chapterN' : 'chapterE', { n: ord(c) }) : ''}`;
    return `<div class="mc m${c} ${r ? 'done' : ''} ${!r && c === g.chapter ? 'cur' : ''} ${now ? 'now' : ''}" ${now ? `style="--d:${revealTime(r)}ms"` : ''} role="img" aria-label="${esc(label)}">
      <img class="plain" src="/img/map${c}_n.webp" alt="">${r ? `<img class="res" src="/img/map${c}_${r.win}.webp" alt="">` : ''}
      <span class="need">${num(g.teamSizes[c - 1])}${g.need[c - 1] > 1 ? '*' : ''}</span></div>`;
  }).join('')}</div>`;
}
function attempts() {
  const g = S.game; const last = g.log[g.log.length - 1];
  const bad = g.attempt - 1 + (g.phase === 'voteResult' && !last.ok ? 1 : 0);
  return `<div class="tries" role="img" aria-label="${t('rejectedAria', { n: bad })}"><span>${t('rejected')}</span>${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= bad ? 'on' : ''}"></i>`).join('')}</div>`;
}
const myAssSide = () => { const g = S.game; return g.phase === 'assassin' && g.me && g.me.side === 'e'; };
const iAmJafar = () => S.game.me && S.game.me.char === 'mirjafar';
function pickMode() {
  const g = S.game; const me = S.you;
  if (g.phase === 'propose' && g.leader === me && g.me) return { can: () => true, on: (x) => g.team.includes(x) };
  if (g.phase === 'spy' && g.spy.holder === me) return { can: (x) => g.spy.targets.includes(x), on: (x) => U.sel === x };
  if (myAssSide()) return { can: (x) => !g.revealed[x], on: (x) => (iAmJafar() ? U.sel === x : g.suggest[me] === x) };
  return null;
}
const notes = () => store.get('notes', {});
const noteKey = (id) => `${S.code}:${S.gameNo}:${id}`;
function seats() {
  const g = S.game; const n = g.order.length; const at = Math.max(0, g.order.indexOf(S.you)); const pm = pickMode(); const N = notes();
  const lastVote = g.phase === 'voteResult' ? g.log[g.log.length - 1] : null;
  const showTeam = ['propose', 'vote', 'voteResult', 'quest', 'questResult'].includes(g.phase);
  return g.order.map((id, i) => {
    const p = player(id); const a = Math.PI / 2 + ((i - at + n) % n) * 2 * Math.PI / n;
    const team = showTeam && g.team.includes(id); const sug = g.suggest ? Object.values(g.suggest).filter((x) => x === id).length : 0;
    const can = pm && pm.can(id); const note = N[noteKey(id)]; const rev = g.revealed && g.revealed[id];
    const spyNow = g.spy && g.spy.holder === id; const wait = g.waiting.includes(id) && !['voteResult', 'questResult', 'spyResult'].includes(g.phase);
    let tok = '';
    if (lastVote) tok = lastVote.votes ? `<img class="vt pop" src="/img/vote_${lastVote.votes[id] ? 'yes' : 'no'}.webp" alt="">` : '';
    else if (g.phase === 'vote' && g.voted.includes(id)) tok = '<img class="vt" src="/img/vote_back.webp" alt="">';
    else if (g.phase === 'quest' && g.played.includes(id)) tok = '<img class="qt" src="/img/back_quest.webp" alt="">';
    const label = [p.name, id === g.leader && tt('seatSen'), team && tt('seatTeam'), spyNow && tt('spyBadge'), g.phase === 'vote' && g.voted.includes(id) && tt('seatVoted'), lastVote && lastVote.votes && tt(lastVote.votes[id] ? 'voteYes' : 'voteNo'), rev && charName(rev.char), !p.online && tt('offline')].filter(Boolean).join(', ');
    return `<button class="seat ${pm ? (can ? 'can' : 'cant') : ''} ${pm && pm.on(id) ? 'sel' : ''} ${wait ? 'wait' : ''} ${p.online || p.auto ? '' : 'off'} ${id === S.you ? 'me' : ''}" style="left:${(50 + 40.5 * Math.cos(a)).toFixed(2)}%;top:${(49 + 39 * Math.sin(a)).toFixed(2)}%" ${act('seat', `data-id="${id}"`)} aria-label="${esc(label)}" ${pm ? `aria-pressed="${pm.on(id)}"` : ''}>
      <span class="face" data-voice="${id}">${rev ? `<img class="rv" src="${cardImg(rev)}" alt="">` : avatar(p)}${id === g.leader ? '<img class="sen" src="/img/senapati.webp" alt="">' : ''}${spyNow ? '<img class="spy" src="/img/back_loyal.webp" alt="">' : ''}${team ? `<img class="tm" src="/img/team_${g.team.indexOf(id) % 2 ? 'gun' : 'sword'}.webp" alt="">` : ''}${tok}${note ? `<i class="note n${note}"></i>` : ''}${sug ? `<b class="sug">${num(sug)}</b>` : ''}</span>
      <span class="nm">${micMark(p)}${esc(id === S.you ? tt('you') : p.name)}</span></button>`;
  }).join('');
}
function centre() {
  const g = S.game; const size = g.teamSizes[g.chapter - 1]; const last = g.log[g.log.length - 1];
  const senap = `<img class="big" src="/img/senapati.webp" alt="">`;
  switch (g.phase) {
    case 'propose': return `<div class="slots">${Array.from({ length: size }, (_, i) => `<span class="${g.team[i] ? 'on' : ''}"><img src="/img/team_${i % 2 ? 'gun' : 'sword'}.webp" alt=""></span>`).join('')}</div>`;
    case 'vote': return `<img class="coin" src="/img/vote_back.webp" alt=""><b>${num(g.voted.length)}/${num(g.order.length)}</b>`;
    case 'voteResult': { const y = last.yes; return `<div class="tally"><span><img src="/img/vote_yes.webp" alt=""><b>${num(y)}</b></span><span><img src="/img/vote_no.webp" alt=""><b>${num(last.no)}</b></span></div><strong class="${last.ok ? 'gn' : 'ge'}">${t(last.ok ? 'approved' : 'refused')}</strong>`; }
    case 'quest': return `<div class="pile">${g.played.map((_, i) => `<img src="/img/back_quest.webp" style="--i:${i}" alt="">`).join('')}</div><b>${num(g.played.length)}/${num(size)}</b>`;
    case 'spy': case 'spyResult': return '<img class="loy" src="/img/back_loyal.webp" alt="">';
    case 'assassin': return '<img class="loy" src="/img/back_char.webp" alt="">';
    default: return senap;
  }
}
function questStage() {
  const g = S.game; const r = g.results[g.results.length - 1]; const T = revealTime(r);
  const line = r.fails === 0 ? t('failsNone') : r.win === 'n' ? t('oneNotEnough') : t(r.fails > 1 ? 'failsMany' : 'fails', { n: r.fails });
  return `<div class="stage"><div class="cards n${r.cards.length}">${r.cards.map((c, i) => `<div class="flip auto" style="--d:${reduced() ? 0 : 500 + i * 900}ms"><div class="in"><img class="b" src="/img/back_quest.webp" alt=""><img class="f" src="/img/quest_${c === 's' ? 'success' : 'fail'}.webp" alt="${t(c === 's' ? 'success' : 'betray')}"></div></div>`).join('')}</div>
    <div class="verdict v${r.win}" style="--d:${T}ms"><strong>${t(r.win === 'n' ? 'chapterN' : 'chapterE', { n: ord(r.ch) })}</strong><span>${line}</span></div></div>`;
}
/** The host can hand an absent player's seat to the computer. */
function stuck() {
  if (!isHost()) return '';
  return S.game.waiting.map(player).filter((p) => !p.online && !p.auto && !p.bot).map((p) => `<div class="stuck"><span>${t('away', { name: p.name })}</span><button class="btn alt sm" ${act('auto', `data-id="${p.id}" data-on="1"`)}>${t('letBot', { name: p.name })}</button></div>`).join('');
}
function panel() {
  const g = S.game; const me = S.you; const size = g.teamSizes[g.chapter - 1]; const n = g.order.length;
  const H = (title, hint = '') => `<h2>${title}</h2>${hint ? `<p>${hint}</p>` : ''}`;
  const cont = () => { const r = g.ready.includes(me); return g.me ? `<button class="btn wide" ${act('ready')} ${r ? 'disabled' : ''}>${t('cont')}</button><p class="hint">${t('readyCount', { a: g.ready.length, b: n })}</p>` : ''; };
  const nextId = g.order[(g.order.indexOf(g.leader) + 1) % n];
  switch (g.phase) {
    case 'propose': {
      const warn = g.attempt === 5 ? `<p class="warn">${t('lastTry')}</p>` : ''; const two = g.need[g.chapter - 1] > 1 ? `<p>${t('needTwo')}</p>` : '';
      if (g.leader !== me) return H(t('proposeOther', { name: nm(g.leader), n: size }), t('discuss')) + two + warn;
      const left = size - g.team.length;
      return H(t('proposeMe', { n: size }), t('proposeMeHint')) + two + warn + `<button class="btn wide" ${act('propose')} ${left ? 'disabled' : ''}>${left ? t('pickMore', { n: left }) : t('confirmTeam')}</button>`;
    }
    case 'vote': {
      const team = t('teamIs', { names: names(g.team) }); const warn = g.attempt === 5 ? `<p class="warn">${t('lastTry')}</p>` : '';
      if (!g.me) return H(t('voteTitle'), team);
      const b = (v, k) => `<button class="token ${g.myVote === v ? 'sel' : ''}" ${act('vote', `data-v="${v ? 1 : ''}"`)} aria-pressed="${g.myVote === v}"><img src="/img/vote_${v ? 'yes' : 'no'}.webp" alt=""><b>${t(k)}</b></button>`;
      return H(t('voteTitle'), team) + warn + `<div class="choice">${b(true, 'voteYes')}${b(false, 'voteNo')}</div>` + (g.myVote !== undefined ? `<p class="hint">${t('voteChange')}</p>` : '');
    }
    case 'voteResult': {
      const l = g.log[g.log.length - 1]; const y = l.yes;
      return H(`${t(l.ok ? 'approved' : 'refused')}. ${t('voteCount', { y, n: n - y })}`, l.ok || g.attempt === 5 ? '' : t('nextSenapati', { name: nm(nextId) })) + cont();
    }
    case 'quest': {
      const two = g.need[g.chapter - 1] > 1 ? ` ${t('needTwo')}` : '';
      if (!g.team.includes(me) || !g.me) return H(t('questOther'), t('teamIs', { names: names(g.team) }) + two);
      if (g.myPlay !== undefined) return H(t('donePlay'), t('waitReady', { names: names(g.waiting) }));
      const b = (v, k) => `<button class="qcard ${U.card === v ? 'sel' : ''}" ${act('card', `data-v="${v ? 1 : ''}"`)} aria-pressed="${U.card === v}"><img src="/img/quest_${v ? 'success' : 'fail'}.webp" alt=""><b>${t(k)}</b></button>`;
      return H(t('questMe'), t('questMeHint') + two) + `<div class="choice">${b(true, 'success')}${b(false, 'betray')}</div><button class="btn wide" ${act('play')} ${U.card === null ? 'disabled' : ''}>${t('playCard')}</button>`;
    }
    case 'questResult': return cont();
    case 'spy':
      if (g.spy.holder !== me) return H(t('spyOther', { name: nm(g.spy.holder) }), t('discuss'));
      return H(t('spyMe'), t('spyMeHint')) + `<button class="btn wide" ${act('spyGo')} ${U.sel ? '' : 'disabled'}>${U.sel ? t('spyConfirm', { name: nm(U.sel) }) : t('spyPick')}</button>`;
    case 'spyResult': {
      const c = g.spy.checks[g.spy.checks.length - 1]; const next = g.chapter < 4 ? t('spyNext', { name: nm(c.target) }) : '';
      if (c.side) return H(t('spyLoyal', { name: nm(c.target) }), `${t('holdHint')} ${next}`) + `<div class="loyal"><div class="flip hold" ${act('hold')} role="button" tabindex="0" aria-label="${t('hold')}"><div class="in"><img class="b" src="/img/back_loyal.webp" alt=""><img class="f" src="/img/loyal_${c.side}.webp" alt="${sideName(c.side)}"></div></div><p class="cover">${t('hold')}</p></div>` + cont();
      return H(t('spySaw', { by: nm(c.by), target: nm(c.target) }), next) + cont();
    }
    case 'assassin': {
      if (!myAssSide()) return H(t('assTitleJ'), t('assN'));
      const talk = `<button class="btn alt wide" ${act('eic')}>${t('eicTalk')}${fresh(S.secret, U.seenSecret) ? `<b class="badge">${num(fresh(S.secret, U.seenSecret))}</b>` : ''}</button>`;
      if (!iAmJafar()) return H(t('assTitleJ'), t('assE')) + talk;
      return H(t('assTitleJ'), t('assJ')) + talk + `<button class="btn wide" ${act('assGo')} ${U.sel ? '' : 'disabled'}>${U.sel ? t('assConfirm', { name: nm(U.sel) }) : t('assPick')}</button>`;
    }
  }
  return '';
}
function drawGame() {
  const g = S.game;
  if (!$('#gtable')) app.innerHTML = '<div class="game"><div id="gtop"></div><div id="gmap"></div><div id="gtable"><div class="felt"></div><div id="gcentre"></div><div id="gseats"></div><div id="gstage"></div></div><div id="gdock"><div id="gcard"></div><section id="gpanel" aria-live="polite"></section></div></div>';
  put($('#gtop'), topBar(chapterName(g.chapter)));
  put($('#gmap'), mapStrip() + attempts());
  put($('#gcentre'), centre());
  const focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.id : null;
  put($('#gseats'), seats());
  if (focus && !document.activeElement.dataset.id) { const el = $(`#gseats [data-id="${focus}"]`); if (el) el.focus({ preventScroll: true }); }
  put($('#gstage'), g.phase === 'questResult' ? questStage() : '');
  $('#gtable').classList.toggle('staged', g.phase === 'questResult');
  put($('#gcard'), g.me ? `<button class="mycard" ${act('peek')}><img src="/img/back_char.webp" alt=""><span>${t('myCard')}</span></button>` : `<p class="hint">${t('spectator')}</p>`);
  put($('#gpanel'), panel() + stuck());
}

function drawOver() {
  const g = S.game; const w = g.winner;
  const reason = t('r_' + g.reason, { name: g.target ? nm(g.target) : '' });
  const order = g.order.slice().sort((a, b) => (g.revealed[a].side === g.revealed[b].side ? 0 : g.revealed[a].side === 'n' ? -1 : 1));
  put(app, `<div class="over">${topBar(t('title'))}
    <section class="win w${w}"><img class="vc" src="/img/victory_${w}.webp" alt=""><h2>${t(w === 'n' ? 'winN' : 'winE')}</h2><p>${reason}</p><p class="hint">${t('tally', { n: S.tally.n, e: S.tally.e })}</p></section>
    ${isHost() ? `<div class="row wrap mid"><button class="btn" ${act('start')}>${t('again')}</button><button class="btn alt" ${act('lobby')}>${t('toLobby')}</button></div>` : `<p class="center">${t('waitAgain')}</p>`}
    <section><h2>${t('everyone')}</h2><ul class="roles">${order.map((id) => { const r = g.revealed[id]; return `<li class="r${r.side} ${g.target === id ? 'hit' : ''}"><img src="${cardImg(r)}" alt=""><b>${esc(nm(id))}</b><small>${esc(charName(r.char))}</small></li>`; }).join('')}</ul></section>
    <section><h2>${t('chaptersT')}</h2>${mapStrip()}</section>
    <section><h2>${t('history')}</h2>${historyHtml()}</section></div>`);
}
function historyHtml() {
  const g = S.game; if (!g || !g.log.length) return `<p class="hint">${t('noHistory')}</p>`;
  const hide = g.phase === 'questResult';
  let h = ''; let ch = 0;
  for (const l of g.log) {
    if (l.ch && l.ch !== ch) { ch = l.ch; h += `<h3>${chapterName(ch)}</h3>`; }
    if (l.k === 'vote') { const f = (v) => names(Object.keys(l.votes).filter((x) => l.votes[x] === v)); h += `<div class="log ${l.ok ? 'ok' : ''}"><b>${t('h_try', { a: l.att })}: ${t(l.ok ? 'approved' : 'refused')}</b><span>${t('h_sen', { name: nm(l.leader) })}</span><span>${t('h_team', { names: names(l.team) })}</span>${l.votes ? `<span>${t('h_yes', { names: f(true) })}</span><span>${t('h_no', { names: f(false) })}</span>` : `<span>${t('voteCount', { y: l.yes, n: l.no })}</span>`}</div>`; }
    if (l.k === 'quest' && !(hide && l.ch === g.chapter)) h += `<div class="log q${l.win}"><b>${t(l.win === 'n' ? 'chapterN' : 'chapterE', { n: ord(l.ch) })}</b><span>${l.fails ? t(l.fails > 1 ? 'failsMany' : 'fails', { n: l.fails }) : t('failsNone')}</span></div>`;
    if (l.k === 'spy') { const c = g.spy.checks.find((x) => x.by === l.by); h += `<div class="log"><span>${t('spySaw', { by: nm(l.by), target: nm(l.target) })}</span>${g.phase === 'over' && c.side ? `<span>${sideName(c.side)}</span>` : ''}</div>`; }
    if (l.k === 'assassin') h += `<div class="log q${l.hit ? 'e' : 'n'}"><b>${t(l.hit ? 'r_found' : 'r_missed', { name: nm(l.target) })}</b></div>`;
  }
  return h;
}

// ---------- sheets ----------
function openSheet(kind, data) { U.sheet = { kind, ...data }; sheet._h = null; sheet.innerHTML = ''; drawSheet(); if (!sheet.open) sheet.showModal(); if (kind === 'chat') scrollChat(); }
function closeAll() { if (sheet.open) sheet.close(); if (peek.open) peek.close(); U.sheet = null; }
sheet.addEventListener('close', () => { U.sheet = null; sheet._h = null; sheet.innerHTML = ''; if (S) render(); });
for (const d of [sheet, peek]) d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
const frame = (title, body, cls = '') => `<div class="sh ${cls}"><header><h2>${title}</h2><button class="tb" ${act('close')}>${t('close')}</button></header>${body}</div>`;
function drawSheet() {
  const s = U.sheet; const g = S && S.game;
  if (s.kind === 'rules') {
    const table = (heads, rows) => `<table><thead><tr>${heads.map((x) => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((x, i) => (i ? `<td>${x}</td>` : `<th scope="row">${x}</th>`)).join('')}</tr>`).join('')}</tbody></table>`;
    const P = [5, 6, 7, 8, 9, 10]; const TS = [[2, 2, 2, 3, 3, 3], [3, 3, 3, 4, 4, 4], [2, 4, 3, 4, 4, 4], [3, 3, '4*', '5*', '5*', '5*'], [3, 4, 4, 5, 5, 5]];
    put(sheet, frame(t('rules'), `<div class="rules">${RULES[lang].replace('%SIDES%', table([t('players'), ...P.map(num)], [[t('side_n'), ...P.map((p) => num(SIDE_N[p][0]))], ['EIC', ...P.map((p) => num(SIDE_N[p][1]))]])).replace('%TEAMS%', table([t('players'), ...P.map(num)], TS.map((r, i) => [chapterName(i + 1), ...r.map(num)])))}</div>`, 'parch'));
  } else if (s.kind === 'menu') {
    const sw = (k, d) => `<button class="mi" ${act('toggle', `data-k="${k}"`)} aria-pressed="${store.get(k, d)}"><span>${t(k)}${k === 'voice' ? `<small>${t('voiceHint')}</small>` : ''}</span><i>${t(store.get(k, d) ? 'on' : 'off')}</i></button>`;
    put(sheet, frame(t('menu'), `<p class="hint">${t('roomCode')}: <b translate="no">${S.code}</b></p><button class="mi" ${act('share')}>${t('share')}</button><button class="mi" ${act('rules')}>${t('rules')}</button><button class="mi" ${act('history')}>${t('history')}</button>${V.on ? `<button class="mi" ${act('micLeave')}>${t('vc_leave')}</button>` : ''}${sw('sound', true)}${sw('voice', false)}<button class="mi" ${act('lang')}>${t('langBtn')}</button>${isHost() && g ? `<button class="mi" ${act('ask', 'data-k="lobby"')}>${t('backLobby')}</button>` : ''}<button class="mi" ${act('leave')}>${t('leave')}</button>`));
  } else if (s.kind === 'ask') {
    const L = s.k === 'lobby';
    put(sheet, frame(t(L ? 'backLobbySure' : 'leaveSure'), `${!L && g && g.phase !== 'over' && g.me ? `<p>${t('leaveGame')}</p>` : ''}<div class="row"><button class="btn" ${act(L ? 'lobby' : 'leaveYes')}>${t(L ? 'endGame' : 'leave')}</button><button class="btn alt" ${act('close')}>${t(L ? 'cancel' : 'stay')}</button></div>`));
  } else if (s.kind === 'history') put(sheet, frame(t('history'), `<div class="hist">${historyHtml()}</div>`));
  else if (s.kind === 'chat') drawChat();
  else if (s.kind === 'player') {
    const p = player(s.id); const v = notes()[noteKey(p.id)] || '0'; const hide = g.phase === 'questResult';
    const on = g.results.filter((r) => r.team.includes(p.id) && !(hide && r.ch === g.chapter));
    put(sheet, frame(esc(p.name), `<p>${on.length ? t('st_teams', { names: on.map((r) => `${tt('chapter', { n: ord(r.ch) })} (${r.win === 'n' ? tt('side_n') : 'EIC'})`).join(', ') }) : t('st_none')}</p>
      ${p.id !== S.you ? `<h3>${t('note')}</h3><div class="seg">${['0', 'n', 'q', 'e'].map((k) => `<button ${act('note', `data-id="${p.id}" data-v="${k}"`)} aria-pressed="${v === k}">${k !== '0' ? `<i class="note n${k}"></i>` : ''}${t('note_' + k)}</button>`).join('')}</div><p class="hint">${t('noteHint')}</p>${p.voice && V.on ? `<button class="btn alt wide" ${act('hush', `data-id="${p.id}"`)}>${t(V.quiet.has(p.id) ? 'vc_unhush' : 'vc_hush', { name: p.name })}</button>` : ''}` : ''}
      ${isHost() && !p.bot && p.id !== S.you ? `<button class="btn alt wide" ${act('auto', `data-id="${p.id}" data-on="${p.auto ? '' : 1}"`)}>${t(p.auto ? 'giveBack' : 'letBot', { name: p.name })}</button>` : ''}`));
  }
}
function drawChat() {
  const secret = inSecret(); const both = S.secret && S.game.phase === 'over';
  if (!$('#clist')) { sheet._h = null; sheet.innerHTML = frame('<span id="ctitle"></span>', '<p class="hint" id="chint"></p><div id="clist" aria-live="polite"></div><form data-form="chat" class="row"><input id="cin" maxlength="240" autocomplete="off"><button class="btn"></button></form>', 'chat'); }
  $('#ctitle').textContent = tt(secret ? 'eicTalk' : 'chat'); $('#chint').textContent = secret ? tt('eicTalkHint') : ''; $('#cin').placeholder = tt('chatPh'); $('#cin').setAttribute('aria-label', tt('chatPh')); $('[data-form=chat] .btn').textContent = tt('send');
  const list = secret ? S.secret : both ? [...S.chat, ...S.secret.map((c) => ({ ...c, sec: 1 }))].sort((a, b) => a.at - b.at) : S.chat;
  const el = $('#clist'); const before = el._h;
  put(el, list.length ? list.map((c) => `<div class="msg ${c.by === S.you ? 'mine' : ''}"><b class="t${c.color}">${esc(c.name)}${c.sec ? ` · ${t('eicTalk')}` : ''}</b><span>${esc(c.text)}</span></div>`).join('') : `<p class="hint">${t('noChat')}</p>`);
  const top = Math.max(0, ...list.map((c) => c.at)); if (secret || both) U.seenSecret = Math.max(U.seenSecret, top); if (!secret) U.seenChat = Math.max(U.seenChat, top);
  if (before !== el._h) scrollChat();
}
const scrollChat = () => { const el = $('#clist'); if (el) el.scrollTop = el.scrollHeight; };

// ---------- actions ----------
async function share() {
  const url = inviteUrl();
  if (navigator.share) { try { await navigator.share({ title: tt('title'), text: tt('shareText', { code: S.code }), url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); toast(tt('copied')); return; } catch { /* needs https */ }
  const i = document.createElement('textarea'); i.value = url; (sheet.open ? sheet : document.body).append(i); i.select();
  let done = false; try { done = document.execCommand('copy'); } catch { /* */ } i.remove();
  toast(done ? tt('copied') : tt('copyFail', { url }));
}
function getName() { const n = $('#name').value.trim(); if (!n) { toast(tt('e_needName')); $('#name').focus(); return null; } store.set('name', n); return n; }
function joinCode() {
  const code = ($('#code') ? $('#code').value : pathCode()).trim().toUpperCase(); const name = getName(); if (!name) return;
  if (!/^[A-Z]{4}$/.test(code)) { toast(tt('e_code')); if ($('#code')) $('#code').focus(); return; }
  request({ t: 'join', code, name, ...(session && session.code === code ? { token: session.token } : {}) });
}
const ACT = {
  mic: () => Voice.toggle(), micLeave() { Voice.leave(); if (sheet.open) sheet.close(); render(); }, hush(d) { Voice.hush(d.id); render(); },
  lang() { lang = lang === 'bn' ? 'en' : 'bn'; store.set('lang', lang); if (U.sheet && U.sheet.kind === 'chat') sheet.innerHTML = ''; render(); },
  rules: () => openSheet('rules'), menu: () => openSheet('menu'), history: () => openSheet('history'), chat: () => openSheet('chat'), eic: () => openSheet('chat', { secret: true }),
  close() { sheet.close(); if (peek.open) peek.close(); },
  home() { history.replaceState(null, '', '/'); render(); },
  return: () => request({ t: 'join', ...session }), joinCode, share,
  move: (d) => send({ t: 'move', id: d.id, by: Number(d.by) }), remove: (d) => send({ t: 'remove', id: d.id }), addBot: () => send({ t: 'addBot' }), shuffle: () => send({ t: 'shuffle' }),
  power: (d) => send({ t: 'settings', power: d.c, on: !S.settings.powers[d.c] }), spy: () => send({ t: 'settings', spy: !S.settings.spy }), openVotes: (d) => send({ t: 'settings', openVotes: !!d.v }), timer: (d) => send({ t: 'settings', timer: Number(d.v) }),
  start: () => send({ t: 'start' }), lobby() { sheet.close(); send({ t: 'lobby' }); },
  leave: () => openSheet('ask', { k: 'leave' }), ask: (d) => openSheet('ask', { k: d.k }),
  leaveYes() { const keep = S.game && S.game.me; sheet.close(); send({ t: 'leave' }); if (!keep) forget(); },
  ready: () => send({ t: 'ready', n: S.game.phaseNo }),
  propose: () => send({ t: 'propose' }), vote: (d) => send({ t: 'vote', yes: !!d.v }), card(d) { U.card = !!d.v; render(); }, play: () => { if (U.card !== null) send({ t: 'play', success: U.card }); },
  spyGo: () => send({ t: 'spy', id: U.sel }), assGo: () => send({ t: 'assassinate', id: U.sel }),
  auto(d) { send({ t: 'auto', id: d.id, on: !!d.on }); if (sheet.open) sheet.close(); },
  note(d) { const N = notes(); const keep = {}; for (const k in N) if (k.startsWith(`${S.code}:${S.gameNo}:`)) keep[k] = N[k]; if (d.v === '0') delete keep[noteKey(d.id)]; else keep[noteKey(d.id)] = d.v; store.set('notes', keep); render(); },
  toggle(d) {
    const on = !store.get(d.k, d.k === 'sound'); store.set(d.k, on);
    if (d.k === 'voice' && 'speechSynthesis' in window) { if (on) { if (speechSynthesis.getVoices().length && !voiceFor()) toast(tt('noVoice')); say(tt('title')); } else speechSynthesis.cancel(); }
    if (d.k === 'sound' && on) SFX.turn(); render();
  },
  peek() { peek.innerHTML = `<div class="pk">${holdBox(S.game.me)}<button class="btn alt" ${act('close')}>${t('close')}</button></div>`; peek.showModal(); },
  seat(d) {
    const pm = pickMode(); const g = S.game;
    if (!pm) return openSheet('player', { id: d.id });
    if (!pm.can(d.id)) return;
    SFX.flip();
    if (g.phase === 'propose') send({ t: 'pick', id: d.id });
    else if (g.phase === 'assassin' && !iAmJafar()) send({ t: 'suggest', id: d.id });
    else { U.sel = d.id; if (g.phase === 'assassin') send({ t: 'suggest', id: d.id }); render(); }
  },
};
document.addEventListener('click', (e) => { const el = e.target.closest('[data-a]'); if (el && !el.disabled && ACT[el.dataset.a]) ACT[el.dataset.a](el.dataset); });
document.addEventListener('submit', (e) => {
  e.preventDefault(); const f = e.target.dataset.form;
  if (f === 'create') { const c = $('#code').value.trim(); if (c) return joinCode(); const name = getName(); if (name) request({ t: 'create', name }); }
  if (f === 'join') joinCode();
  if (f === 'chat') { const text = $('#cin').value.trim(); if (text) send({ t: 'chat', text, secret: inSecret() }); $('#cin').value = ''; $('#cin').focus(); }
});
// Press and hold to see secrets; letting go hides them.
let held = null;
function hold(el) { held = el.closest('.holdbox, .loyal') || el; held.classList.add('show'); SFX.flip(); }
function release() {
  if (!held) return; held.classList.remove('show'); held = null;
  if (S && S.game && S.game.phase === 'night' && !U.looked) { U.looked = true; drawNight(); }
}
document.addEventListener('pointerdown', (e) => { const el = e.target.closest('.hold'); if (el) { e.preventDefault(); hold(el); } });
for (const ev of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(ev, release);
document.addEventListener('contextmenu', (e) => { if (e.target.closest('.hold')) e.preventDefault(); });
document.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && e.target.closest && e.target.closest('.hold')) { e.preventDefault(); if (!e.repeat && !held) hold(e.target); } });
document.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') release(); });

function tickClock() {
  document.querySelectorAll('[data-deadline]').forEach((el) => {
    const s = Math.max(0, Math.ceil((el.dataset.deadline - Date.now() - skew) / 1000));
    const x = num(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); if (el.textContent !== x) el.textContent = x;
    el.classList.toggle('low', s <= 10);
  });
}
setInterval(tickClock, 250);

render();
// Straight back into the game after a refresh.
if (session && pathCode() === session.code) request({ t: 'join', ...session });
