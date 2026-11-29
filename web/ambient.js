/* 상상 탐구용 환경음 — 외부 음원 없이 WebAudio로 직접 만들어요.
   이름 목록은 server/imagine.js 의 AMBIENTS 와 같아야 해요.
   window.Ambient.play('rain') / .stop() / .setVolume(0~1) / .NAMES / .LABELS */
(function () {
  'use strict';
  var NAMES = ['none', 'room', 'rain', 'wind', 'fire', 'fan', 'clock', 'crickets', 'birds', 'city', 'water'];
  var LABELS = {
    none: '소리 없음', room: '조용한 방 공기', rain: '빗소리', wind: '바람', fire: '불·난로',
    fan: '선풍기·기계 소리', clock: '시계 초침', crickets: '풀벌레', birds: '새벽 새소리', city: '먼 도시 소음', water: '물결·파도'
  };
  var ac = null, master = null, noiseBuf = null, cur = null, vol = 0.6;

  function ready() {
    if (!ac) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain(); master.gain.value = vol; master.connect(ac.destination);
      var n = ac.sampleRate * 2; noiseBuf = ac.createBuffer(1, n, ac.sampleRate);
      var d = noiseBuf.getChannelData(0); for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  // 잡음 바탕: 필터 종류·주파수·크기, 천천히 숨 쉬는 변화(lfo)
  function bed(out, type, f, q, g, lfo, depth) {
    var src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    var fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || 0.7;
    var gn = ac.createGain(); gn.gain.value = g;
    src.connect(fl); fl.connect(gn); gn.connect(out); src.start();
    var nodes = [src];
    if (lfo) { var l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = lfo; lg.gain.value = g * (depth || 0.4); l.connect(lg); lg.connect(gn.gain); l.start(); nodes.push(l); }
    return nodes;
  }
  function blip(out, when, f0, f1, len, g, type) {     // 짧은 소리 (새·벌레·물방울·딸깍)
    var o = ac.createOscillator(), gn = ac.createGain(); o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, when); o.frequency.exponentialRampToValueAtTime(f1, when + len);
    gn.gain.setValueAtTime(0.0001, when); gn.gain.linearRampToValueAtTime(g, when + 0.005); gn.gain.exponentialRampToValueAtTime(0.0001, when + len);
    o.connect(gn); gn.connect(out); o.start(when); o.stop(when + len + 0.05);
  }
  function click(out, when, f, g, len) {
    var s = ac.createBufferSource(); s.buffer = noiseBuf;
    var b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 2;
    var gn = ac.createGain(); gn.gain.setValueAtTime(g, when); gn.gain.exponentialRampToValueAtTime(0.0001, when + len);
    s.connect(b); b.connect(gn); gn.connect(out); s.start(when, Math.random()); s.stop(when + len + 0.02);
  }
  // 일정 간격으로 짧은 소리를 예약하는 타이머 (반복 소리용)
  function every(gapMin, gapMax, fn) {
    var next = ac.currentTime + 0.2, alive = true;
    var t = setInterval(function () {
      if (!alive) return;
      while (next < ac.currentTime + 0.6) { fn(next); next += gapMin + Math.random() * (gapMax - gapMin); }
    }, 100);
    return { stop: function () { alive = false; clearInterval(t); } };
  }
  var GEN = {
    room: function (o) { return { nodes: bed(o, 'lowpass', 300, 0.5, 0.05, 0.05, 0.3) }; },
    rain: function (o) { return { nodes: bed(o, 'bandpass', 2500, 0.35, 0.12).concat(bed(o, 'lowpass', 600, 0.7, 0.06)) }; },
    wind: function (o) { return { nodes: bed(o, 'bandpass', 480, 0.9, 0.14, 0.17, 0.5) }; },
    fire: function (o) { return { nodes: bed(o, 'lowpass', 420, 0.7, 0.07, 0.7, 0.3), timers: [every(0.04, 0.3, function (w) { click(o, w, 1800 + Math.random() * 3500, 0.05 + Math.random() * 0.12, 0.01 + Math.random() * 0.02); })] }; },
    fan: function (o) { return { nodes: bed(o, 'lowpass', 1100, 0.7, 0.07, 0.29, 0.45) }; },
    clock: function (o) { var k = 0; return { nodes: bed(o, 'lowpass', 300, 0.5, 0.02), timers: [every(1, 1, function (w) { click(o, w, (k++ % 2) ? 2600 : 2100, 0.12, 0.02); })] }; },
    crickets: function (o) { return { nodes: bed(o, 'lowpass', 400, 0.5, 0.02), timers: [every(0.6, 1.3, function (w) { var f = 4300 + Math.random() * 500; for (var i = 0; i < 3; i++) blip(o, w + i * 0.065, f, f * 1.03, 0.035, 0.03); })] }; },
    birds: function (o) { return { nodes: bed(o, 'lowpass', 500, 0.5, 0.02), timers: [every(0.8, 2.5, function (w) { var f = 2200 + Math.random() * 1100, n = 2 + Math.floor(Math.random() * 3); for (var i = 0; i < n; i++) blip(o, w + i * 0.13, f * (1 + i * 0.08), f * 1.35, 0.08, 0.05); })] }; },
    city: function (o) { return { nodes: bed(o, 'lowpass', 220, 0.6, 0.12, 0.08, 0.3).concat(bed(o, 'bandpass', 900, 0.8, 0.02, 0.11, 0.6)) }; },
    water: function (o) { return { nodes: bed(o, 'lowpass', 700, 0.6, 0.12, 0.12, 0.7) }; }
  };
  function stop() {
    if (!cur) return;
    var c = cur; cur = null;
    try { c.gain.gain.setTargetAtTime(0, ac.currentTime, 0.15); } catch (e) { /* 무시 */ }
    (c.timers || []).forEach(function (t) { t.stop(); });
    setTimeout(function () { (c.nodes || []).forEach(function (n) { try { n.stop(); } catch (e) { /* 이미 멈춤 */ } }); try { c.gain.disconnect(); } catch (e) { /* 무시 */ } }, 800);
  }
  function play(name) {
    stop();
    if (!name || name === 'none' || !GEN[name]) return false;
    if (!ready()) return false;
    var g = ac.createGain(); g.gain.value = 0; g.connect(master);
    g.gain.setTargetAtTime(1, ac.currentTime, 0.4);              // 천천히 들어와요 (갑자기 큰 소리 없음)
    var r = GEN[name](g);
    cur = { gain: g, nodes: r.nodes, timers: r.timers, name: name };
    return true;
  }
  var recDest = null;
  function stream() {                                // 영상 저장 때 환경음을 함께 녹음하는 출구
    if (!ready() || !ac.createMediaStreamDestination) return null;
    if (!recDest) { recDest = ac.createMediaStreamDestination(); master.connect(recDest); }
    return recDest.stream;
  }
  function setVolume(v) { vol = Math.max(0, Math.min(1, v)); if (master) master.gain.value = vol; }
  window.Ambient = { NAMES: NAMES, LABELS: LABELS, play: play, stop: stop, setVolume: setVolume, stream: stream, current: function () { return cur && cur.name; } };
})();
