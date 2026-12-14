(function (BL) {
  // 効果音は assets/sfx/ の音素材（Kenney CC0。出典は assets/sfx/CREDITS.md）を <audio> で鳴らす（2026-12-09 遼依頼）。
  // <audio> にしたのは file:// でも鳴るため（fetch は file:// で読めない）。iPhone は音量指定を無視するので、音量はファイル側でそろえてある。
  // 素材の無い音（charge・holy）と、読めなかったときは下の合成音で鳴らす
  let ctx = null;
  const KEY = "biologue-alpha.mute";
  let muted = false;
  try { muted = localStorage.getItem(KEY) === "1"; } catch (e) { /* 保存できない環境では毎回鳴る */ }

  function tone(t0, freq, dur, type, vol, toFreq) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (toFreq) o.frequency.exponentialRampToValueAtTime(toFreq, t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + dur);
  }
  function noise(t0, dur, vol, hp) {
    const b = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = b; f.type = "highpass"; f.frequency.value = hp; g.gain.value = vol;
    src.connect(f).connect(g).connect(ctx.destination); src.start(t0);
  }

  // 場面ごとに聞き分けられる音
  const S = {
    click:  (t) => tone(t, 660, 0.06, "square", 0.05),
    select: (t) => tone(t, 880, 0.08, "triangle", 0.08, 1100),
    page:   (t) => { tone(t, 392, 0.12, "sine", 0.06); tone(t + 0.07, 587, 0.15, "sine", 0.05); },
    summon: (t) => { tone(t, 330, 0.18, "triangle", 0.12, 660); noise(t, 0.12, 0.05, 2000); },
    attack: (t) => noise(t, 0.25, 0.12, 900),
    hit:    (t) => { tone(t, 160, 0.15, "square", 0.12, 70); noise(t, 0.08, 0.1, 400); },
    hurt:   (t) => { tone(t, 120, 0.35, "sawtooth", 0.14, 50); },
    break:  (t) => { noise(t, 0.45, 0.22, 1500); tone(t, 900, 0.08, "square", 0.08, 300); tone(t + 0.06, 600, 0.1, "square", 0.06, 200); },
    // ベル：高すぎず、うるさくない「チン」（2026-11-08 遼）。G5の澄んだ音に、金属らしい倍音を少しだけ
    bell:   (t) => { tone(t, 784, 0.8, "sine", 0.07); tone(t, 1976, 0.35, "sine", 0.015); },
    // パック入手の溜め：低い音から2秒かけて上がり、だんだん大きくなる（2026-11-12 遼）
    charge: (t) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "triangle"; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(900, t + 2.1);
      g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.1, t + 2.0); g.gain.exponentialRampToValueAtTime(0.001, t + 2.2);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 2.2);
      [0.5, 1.0, 1.4, 1.7, 1.9, 2.05].forEach((d) => noise(t + d, 0.06, 0.04, 3000)); // だんだん間が詰まる刻み
    },
    reveal: (t) => { tone(t, 784, 0.3, "triangle", 0.1); tone(t + 0.1, 1046, 0.5, "triangle", 0.09); },
    tear:   (t) => [0, 0.05, 0.11, 0.16, 0.22].forEach((d) => noise(t + d, 0.04, 0.1, 3500)), // パックの縁がピリピリ切れる（3D版）
    rarereveal: (t) => { noise(t, 0.5, 0.08, 4000); [784, 988, 1175, 1568].forEach((f, i) => tone(t + i * 0.08, f, 0.7, "triangle", 0.09)); },
    // 特殊適応：神々しい「パー」。和音がゆっくりふくらんで長く残る（2026-11-13 遼）
    holy:   (t) => [523, 659, 784, 1046, 1568].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = i < 4 ? "triangle" : "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(i < 4 ? 0.06 : 0.02, t + 0.35); g.gain.exponentialRampToValueAtTime(0.001, t + 2.4);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 2.5);
    }),
    // タイトルの札を押した「始まる」音：低い和音が重く鳴り、上の音がふくらんで約1秒で消える（BCI仮置き 2026-12-09。本物の音素材は後で差し替え）
    start:  (t) => {
      noise(t, 0.18, 0.12, 120); tone(t, 98, 1.1, "sine", 0.18, 92); tone(t, 147, 1.0, "sine", 0.1);
      [392, 523, 784].forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "triangle"; o.frequency.value = f;
        g.gain.setValueAtTime(0.001, t + 0.05 * i); g.gain.exponentialRampToValueAtTime(0.05, t + 0.3); g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
        o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 1.15);
      });
    },
    win:    (t) => [523, 659, 784, 1046].forEach((f, i) => tone(t + i * 0.12, f, 0.3, "triangle", 0.1)),
    lose:   (t) => [392, 330, 262, 196].forEach((f, i) => tone(t + i * 0.18, f, 0.4, "sine", 0.1))
  };

  const FILES = ["click", "select", "page", "summon", "attack", "hit", "hurt", "break", "bell", "reveal", "tear", "rarereveal", "start", "win", "lose"];
  const A = {};
  if (typeof Audio !== "undefined") FILES.forEach((n) => { A[n] = new Audio(`assets/sfx/${n}.mp3`); A[n].preload = "auto"; });
  function synth(name) {
    try { ctx = ctx || new AudioContext(); S[name](ctx.currentTime); } catch (e) { /* 音が出せなくても遊べる */ }
  }

  BL.sfx = {
    play(name) {
      if (muted || !S[name] || !navigator.userActivation.hasBeenActive) return; // 最初に何か押すまでブラウザが音を止めるため
      if (!A[name]) return synth(name);
      A[name].cloneNode().play().catch(() => synth(name)); // 写しで鳴らす：同じ音が続けて鳴っても途切れない
    },
    get muted() { return muted; },
    toggle() { muted = !muted; try { localStorage.setItem(KEY, muted ? "1" : "0"); } catch (e) { /* 次回は鳴る */ } return muted; }
  };
})(globalThis.BL = globalThis.BL || {});
