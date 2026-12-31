'use strict';
/*
 * Voice chat. Each pair of players first tries a direct connection (WebRTC).
 * If their networks block that, which is common on mobile data, the sound for
 * that pair goes through the game server instead.
 */
const V = { on: false, muted: false, noMic: false, busy: false, stream: null, n: 0, ctx: null, level: 0, hang: 0, peers: new Map(), quiet: new Set(), timer: null };
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const DIRECT_WAIT = 9000;

function ulaw(x) {
  let s = Math.max(-32635, Math.min(32635, Math.round(x * 32767))); const sign = s < 0 ? 0x80 : 0; if (sign) s = -s; s += 132;
  let e = 7; for (let m = 0x4000; e > 0 && !(s & m); e--) m >>= 1;
  return ~(sign | (e << 4) | ((s >> (e + 3)) & 15)) & 255;
}
const UNLAW = Float32Array.from({ length: 256 }, (_, i) => { const u = ~i & 255; const e = (u >> 4) & 7; const v = ((((u & 15) << 3) + 132) << e) - 132; return (u & 128 ? -v : v) / 32768; });

const Voice = {
  /** One button: join, then mute and unmute. */
  async toggle() {
    if (V.busy) return;
    if (!V.on) return Voice.join();
    if (V.noMic) { Voice.leave(); return Voice.join(); } // try the microphone again
    V.muted = !V.muted; Voice.apply(); render();
  },
  apply() {
    if (V.stream) V.stream.getAudioTracks().forEach((t) => { t.enabled = !V.muted; });
    send({ t: 'voice', on: V.on, muted: V.muted || V.noMic });
  },
  async join() {
    if (!window.isSecureContext || !navigator.mediaDevices) { toast(tt('vc_https')); return; }
    V.busy = true; V.noMic = false; V.muted = false;
    try {
      V.ctx = V.ctx || new (window.AudioContext || window.webkitAudioContext)(); V.ctx.resume();
      try { V.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch { V.stream = null; V.noMic = true; }
      if (!S) { Voice.stopMic(); return; }
      if (V.stream) {
        try {
          if (!V.worklet) { await V.ctx.audioWorklet.addModule('/mic.js'); V.worklet = true; }
          V.src = V.ctx.createMediaStreamSource(V.stream); V.node = new AudioWorkletNode(V.ctx, 'mic');
          const silent = V.ctx.createGain(); silent.gain.value = 0;
          V.src.connect(V.node).connect(silent).connect(V.ctx.destination);
          V.node.port.onmessage = (e) => Voice.frame(e.data);
        } catch (e) { console.warn('voice meter', e); }
      }
      if (!S) { Voice.stopMic(); return; }
      V.on = true; V.timer = setInterval(Voice.meter, 150);
      Voice.apply(); toast(tt(V.noMic ? 'vc_nomic' : 'vc_joined'));
    } finally { V.busy = false; render(); }
  },
  stopMic() {
    if (V.stream) V.stream.getTracks().forEach((t) => t.stop());
    if (V.node) { V.node.port.onmessage = null; V.node.disconnect(); V.src.disconnect(); }
    V.stream = V.node = V.src = null; V.level = 0; V.hang = 0;
  },
  leave(tell = true) {
    if (!V.on) return;
    V.on = false; V.n = 0; clearInterval(V.timer);
    for (const id of [...V.peers.keys()]) Voice.drop(id);
    Voice.stopMic(); Voice.meter();
    if (tell) send({ t: 'voice', on: false });
  },
  /** Called with every new state: connect to newcomers, let go of leavers. */
  sync() {
    if (!V.on || !S) return;
    const all = [...S.players, ...S.spectators]; const me = all.find((p) => p.id === S.you);
    if (!me || !me.voice) return;
    if (me.voice.n !== V.n) { for (const id of [...V.peers.keys()]) Voice.drop(id); V.n = me.voice.n; }
    for (const [id, p] of V.peers) { const q = all.find((x) => x.id === id); if (!q || !q.voice || q.voice.n !== p.n) Voice.drop(id); }
    for (const q of all) if (q.id !== S.you && q.voice && !V.peers.has(q.id)) Voice.connect(q.id, q.voice.n);
  },
  connect(id, n) {
    const p = { id, n, relay: false, asked: false, cand: [], level: 0, heard: 0, next: 0, gain: null, audio: null, pc: null };
    V.peers.set(id, p);
    if (store.get('forceRelay', false) || !window.RTCPeerConnection) { Voice.relay(p); return p; }
    const pc = p.pc = new RTCPeerConnection({ iceServers: ICE });
    p.audio = new Audio(); p.audio.autoplay = true; p.audio.setAttribute('playsinline', ''); p.audio.muted = V.quiet.has(id);
    pc.ontrack = (e) => { p.audio.srcObject = e.streams[0] || new MediaStream([e.track]); p.audio.play().catch(() => {}); };
    pc.onicecandidate = (e) => { if (e.candidate) Voice.signal(p, { c: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => {
      clearTimeout(p.wait);
      if (pc.connectionState === 'failed') Voice.relay(p);
      else if (pc.connectionState !== 'connected' && pc.connectionState !== 'closed') p.wait = setTimeout(() => Voice.relay(p), DIRECT_WAIT);
    };
    p.wait = setTimeout(() => Voice.relay(p), DIRECT_WAIT);
    if (S.you < id) {
      if (V.stream) V.stream.getTracks().forEach((t) => pc.addTrack(t, V.stream)); else pc.addTransceiver('audio', { direction: 'recvonly' });
      pc.createOffer().then((d) => pc.setLocalDescription(d)).then(() => Voice.signal(p, { s: pc.localDescription.toJSON() })).catch(() => Voice.relay(p));
    }
    return p;
  },
  signal: (p, d) => send({ t: 'rtc', to: p.id, tn: p.n, d }),
  async onRtc(m) {
    if (!V.on) return;
    const p = V.peers.get(m.from); if (!p || p.n !== m.n || !p.pc) return;
    try {
      if (m.d.s) {
        await p.pc.setRemoteDescription(m.d.s);
        for (const c of p.cand.splice(0)) await p.pc.addIceCandidate(c);
        if (m.d.s.type === 'offer') {
          if (V.stream) V.stream.getTracks().forEach((t) => p.pc.addTrack(t, V.stream));
          await p.pc.setLocalDescription(await p.pc.createAnswer()); Voice.signal(p, { s: p.pc.localDescription.toJSON() });
        }
      } else if (m.d.c) { if (p.pc.remoteDescription) await p.pc.addIceCandidate(m.d.c); else p.cand.push(m.d.c); }
    } catch (e) { if (V.peers.get(p.id) === p && !p.relay) Voice.relay(p); }
  },
  relay(p) { if (V.peers.get(p.id) !== p || p.asked) return; p.asked = true; send({ t: 'relay', to: p.id, tn: p.n }); },
  onRelay(m) {
    const p = V.peers.get(m.id); if (!p || p.n !== m.n || p.relay) return;
    p.relay = p.asked = true; Voice.shut(p);
    p.gain = V.ctx.createGain(); p.gain.gain.value = V.quiet.has(p.id) ? 0 : 1; p.gain.connect(V.ctx.destination);
  },
  shut(p) {
    clearTimeout(p.wait);
    if (p.pc) { p.pc.onconnectionstatechange = p.pc.onicecandidate = p.pc.ontrack = null; p.pc.close(); p.pc = null; }
    if (p.audio) { p.audio.srcObject = null; p.audio = null; }
  },
  drop(id) { const p = V.peers.get(id); if (!p) return; Voice.shut(p); if (p.gain) p.gain.disconnect(); V.peers.delete(id); },
  /** 60 ms of my own microphone. Only speech is sent, to save mobile data. */
  frame(f) {
    let s = 0; for (const x of f) s += x * x; V.level = V.muted ? 0 : Math.sqrt(s / f.length);
    if (V.level > 0.012) V.hang = 8; else if (V.hang) V.hang--;
    if (V.muted || !V.hang || !ws || ws.readyState !== 1 || ws.bufferedAmount > 16000) return;
    if (![...V.peers.values()].some((p) => p.relay)) return;
    ws.send(Uint8Array.from(f, ulaw));
  },
  /** Sound from someone, by way of the server: 5 bytes of player id, then audio. */
  onAudio(buf) {
    const b = new Uint8Array(buf); const id = Array.from(b.subarray(0, 5), (x) => x.toString(16).padStart(2, '0')).join('');
    const p = V.peers.get(id); if (!V.on || !p || !p.relay || b.length < 100) return;
    const out = V.ctx.createBuffer(1, b.length - 5, 16000); const d = out.getChannelData(0); let s = 0;
    for (let i = 5; i < b.length; i++) { const x = UNLAW[b[i]]; d[i - 5] = x; s += x * x; }
    p.level = Math.sqrt(s / d.length); p.heard = Date.now();
    const now = V.ctx.currentTime;
    if (p.next < now + 0.02) p.next = now + 0.16; // a small cushion against uneven networks
    if (p.next > now + 0.8) return; // too far behind: skip ahead
    const src = V.ctx.createBufferSource(); src.buffer = out; src.connect(p.gain); src.start(p.next); p.next += out.duration;
  },
  hush(id) {
    if (V.quiet.has(id)) V.quiet.delete(id); else V.quiet.add(id);
    const p = V.peers.get(id); const q = V.quiet.has(id); if (p && p.audio) p.audio.muted = q; if (p && p.gain) p.gain.gain.value = q ? 0 : 1;
  },
  talking(id) {
    if (!V.on) return false;
    if (S && id === S.you) return V.level > 0.012;
    const p = V.peers.get(id); if (!p) return false;
    if (p.relay) return Date.now() - p.heard < 300 && p.level > 0.008;
    const r = p.pc && p.pc.getReceivers()[0]; const x = r && r.getSynchronizationSources && r.getSynchronizationSources()[0];
    return !!x && (x.audioLevel || 0) > 0.012 && performance.timeOrigin + performance.now() - x.timestamp < 500;
  },
  meter() { document.querySelectorAll('[data-voice]').forEach((el) => el.classList.toggle('talk', Voice.talking(el.dataset.voice))); },
};
