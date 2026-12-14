(function (BL) {
  // パック開封の3D（docs/spec/product-3d.md §9.5・§8.2）。開ける・保存・カードの順は2D版の画面（home.js の BL.screens.pack）のまま動かし、
  // その画面の今の段（棚／1枚ずつ／全部並べる）をDOMから読んで、机の上のパックとカードを動かす。
  // 押す場所も2D版のまま（パックの名札、画面のどこでも「次へ」）。3Dのパックを押すと、その名札を押したことにする。
  // 押すたびに2D版が次の段へ進み、その時に動いている途中の物は行き先へ飛ばす（＝早送り）
  const W = THREE, world = BL.world, { mesh, mat, load, scene, camera } = world.kit;
  const app = document.getElementById("app"), canvas = document.getElementById("world");
  const group = new W.Group(); group.visible = false; scene.add(group);
  const PW = 0.09, PH = 0.13, PD = 0.007, TEAR = 60 / 512; // パック 9×13×0.7cm、切り口は上から 60/512（BGA 05 1762:8957）
  const CW = 0.063, CH = CW * 860 / 590;
  const MAX_PILE = 8; // ponytail: 1つの山に見せるのは8個まで（描画回数の上限 §6.2）。もっと持つ遊び方が出たら山を分ける
  const isPack = () => document.body.dataset.world === "pack";

  // ---- 形。パックは表の絵を貼った薄い箱1つ（横と裏は同じ絵が潰れて紙の縁に見える。描画1回で済む）
  function packPart(kind, from, to) { // 上から from〜to の割合の部分
    const t = load(`assets/packs/${kind}_front.webp`); t.repeat.y = to - from; t.offset.y = 1 - to;
    const m = mesh(new W.BoxGeometry(PW, PD, PH * (to - from)), mat(0xffffff, { map: t, roughness: 0.75 }), false);
    m.position.set(0, PD / 2, PH * ((from + to) / 2 - 0.5)); return m;
  }
  function packObj(kind, torn) {
    const g = new W.Group(); g.userData.kind = kind;
    if (torn) { g.userData.strip = packPart(kind, 0, TEAR); g.add(g.userData.strip, packPart(kind, TEAR, 1)); } else g.add(packPart(kind, 0, 1));
    group.add(g); return g;
  }
  function cardObj(id) {
    const g = new W.Group(), t = load(BL.screens.cardSrc(id));
    g.add(new W.Mesh(new W.PlaneGeometry(CW, CH), mat(0xffffff, { map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35, roughness: 0.6 })));
    if (BL.data.cards[id].rar === "R") { // レアは金色に光る（2026-11-12 遼）。カードの後ろに一回り大きい金の板
      const glow = new W.Mesh(new W.PlaneGeometry(CW * 1.12, CH * 1.09), new W.MeshBasicMaterial({ color: 0xf0c860, transparent: true, opacity: 0.9 }));
      glow.position.z = -0.0006; g.add(glow); g.userData.glow = glow;
    }
    g.userData.rare = !!g.userData.glow; group.add(g); return g;
  }

  // ---- 動き：行き先（位置・向き・大きさ）へ、決めた時間で近づける。then で次の動きにつなぐ
  const moves = new Map();
  function go(o, p, dur = 0.45, delay = 0, then, arc = 0) { moves.set(o, { p, dur, t: -delay, then, arc, from: null }); world.wake(100); }
  function put(o, p) { o.position.copy(p.pos); o.quaternion.copy(p.quat); o.scale.setScalar(p.s || 1); }
  function finish() { // 早送り：動いている物を全部行き先へ（つながった動きも最後まで）
    while (moves.size) { const [o, m] = moves.entries().next().value; moves.delete(o); put(o, m.p); if (m.then) m.then(); }
  }
  function step(dt) {
    moves.forEach((m, o) => {
      m.t += dt; if (m.t < 0) return;
      if (!m.from) m.from = { pos: o.position.clone(), quat: o.quaternion.clone(), s: o.scale.x };
      const k = Math.min(1, m.t / m.dur), e = 1 - Math.pow(1 - k, 3);
      o.position.lerpVectors(m.from.pos, m.p.pos, e); o.quaternion.slerpQuaternions(m.from.quat, m.p.quat, e);
      o.scale.setScalar(m.from.s + ((m.p.s || 1) - m.from.s) * e);
      if (m.arc) o.position.y += Math.sin(Math.PI * k) * m.arc;
      if (k === 1) { moves.delete(o); if (m.then) m.then(); }
    });
    return moves.size > 0;
  }

  // ---- 置き方。画面の位置（px）から机の上の点や、カメラに正対した置き方を出す
  const ray = new W.Raycaster(), ndc = new W.Vector2(), DESK = new W.Plane(new W.Vector3(0, 1, 0), 0);
  const rayAt = (x, y) => { ndc.set(x / innerWidth * 2 - 1, -y / innerHeight * 2 + 1); ray.setFromCamera(ndc, camera); return ray.ray; };
  const deskAt = (x, y) => rayAt(x, y).intersectPlane(DESK, new W.Vector3()) || new W.Vector3();
  const fwd = () => camera.getWorldDirection(new W.Vector3());
  const yawQ = (y) => new W.Quaternion().setFromAxisAngle(new W.Vector3(0, 1, 0), y);
  const flatQ = (y) => new W.Quaternion().setFromEuler(new W.Euler(-Math.PI / 2, y, 0, "YXZ")); // カードを表を上に寝かせる
  const UPRIGHT = new W.Quaternion().setFromAxisAngle(new W.Vector3(1, 0, 0), Math.PI / 2); // 寝ていたパックを起こして表をカメラへ
  const rnd = (a) => (Math.random() * 2 - 1) * a; // 見た目のずらしだけ。ルールの乱数（BL.rng）は使わない
  function facing(r, w) { // 画面の枠 r に幅 w（m）の物がちょうど重なる、カメラに正対した置き方（高さは絵の読み込み前だと決まらないので幅で）
    const d = w * innerHeight / (r.width * 2 * Math.tan(camera.fov * Math.PI / 360));
    const dir = rayAt(r.left + r.width / 2, r.top + r.height / 2).direction;
    return { pos: camera.position.clone().addScaledVector(dir, d / dir.dot(fwd())), quat: camera.quaternion.clone() };
  }
  const tagAt = (b, v) => { // 札（HTML）を3Dの点の画面位置へ。#app は縮めて表示しているので舞台の px に直す
    const p = v.clone().project(camera), a = app.getBoundingClientRect(), s = a.width / app.offsetWidth;
    b.style.left = ((p.x + 1) / 2 * innerWidth - a.left) / s + "px"; b.style.top = ((1 - p.y) / 2 * innerHeight - a.top) / s + "px";
  };

  // ---- 段ごとの見せ方
  let phase = "", piles = {}, cards = [], ids = [], yaws = [], trash = [], last = null, serial = 0;
  const draw0 = BL.run.drawPack; // 開けたカードの全部の順を先に知るため（2D版は1枚ずつしか描かない）。中身は変えない
  BL.run.drawPack = function (data, kind) { const r = draw0.apply(this, arguments); last = { ids: r.slice(), kind, n: ++serial }; return r; };

  function clear() { finish(); group.clear(); piles = {}; cards = []; trash = []; phase = ""; }

  // 棚：持っているパックを、その数だけ机に無造作に置く（多いと重なる）。名札は山の手前
  function shelf(row) {
    clear(); phase = "shelf";
    const tags = [...row.querySelectorAll(".pack")], r = row.getBoundingClientRect(), a = app.getBoundingClientRect(); // 横は舞台の幅で（札の列は幅0）
    tags.forEach((b, j) => {
      const kind = ["starter", "rare", "normal"].find((k) => b.classList.contains(k));
      const n = Math.min(MAX_PILE, +(b.querySelector(".cnt")?.textContent.replace("×", "")) || (b.disabled ? 0 : 1)); // デバッグモードで0個でも開ける時は1つ置く
      const c = deskAt(a.left + a.width * (0.5 + (j - (tags.length - 1) / 2) * 0.24), r.top + r.height * 0.4), yaw = rnd(0.35);
      piles[kind] = [];
      for (let i = 0; i < n; i++) {
        const o = packObj(kind); piles[kind].push(o);
        put(o, { pos: c.clone().add(new W.Vector3(rnd(0.012), i * PD, rnd(0.01))), quat: yawQ(yaw + rnd(0.25)) });
      }
      tagAt(b, c.clone().add(new W.Vector3(0, 0, PH * 0.62)));
    });
    world.wake();
  }

  // 1枚ずつ：パックを持ち上げて正面に起こし、縁を切り、中の束を出す。押す（右へなぞる）たびに一番上を右へ滑らせて机へ
  const cardRect = () => app.querySelector(".center.desk .card").getBoundingClientRect();
  const stackPose = (k, top) => { const p = facing(cardRect(), CW); p.pos.addScaledVector(fwd(), 0.003 * (k - top)); return p; };
  function slotPose(k) { // めくったカードを置く、机の右の辺り
    const a = app.getBoundingClientRect(), v = deskAt(a.left + a.width * (0.76 + k * 0.06), a.top + a.height * (0.7 + k * 0.04));
    v.y = 0.002 + 0.0008 * k; return { pos: v, quat: flatQ(yaws[k]) }; // 後ろの金の板が机に沈まない高さ
  }
  // 金の板は一回り大きいので、束の下にある間は隠す（上のカードの縁からはみ出して、そのカードがレアに見えるため）
  const lit = (top) => cards.forEach((o, k) => { if (o.userData.glow) o.userData.glow.visible = k <= top; });
  function intro() {
    trash.forEach((o) => group.remove(o)); cards.forEach((o) => group.remove(o)); trash = []; cards = [];
    ids = last.ids; yaws = ids.map(() => rnd(0.3));
    const kind = last.kind, from = (piles[kind] || []).pop(), pack = packObj(kind, true), r = cardRect(), a = app.getBoundingClientRect();
    if (from) { put(pack, { pos: from.position, quat: from.quaternion }); group.remove(from); }
    else { put(pack, { pos: deskAt(a.left + a.width / 2, a.bottom).add(new W.Vector3(0, 0, 0.05)), quat: yawQ(0) }); }
    // 残りの山は机の奥へ寄せ、めくったカードと並べる所を空ける
    Object.values(piles).forEach((p, j) => {
      const c = deskAt(a.left + a.width * (0.1 + j * 0.4), a.top + a.height * 0.05);
      p.forEach((o, i) => go(o, { pos: c.clone().add(new W.Vector3(rnd(0.01), i * PD, rnd(0.01))), quat: o.quaternion.clone() }, 0.5, 0.1));
    });
    const up = facing(r, PW / 1.1); up.quat.multiply(UPRIGHT); // パックはカードより一回り大きく見せる
    up.pos.addScaledVector(new W.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), -PH * 0.02);
    const strip = pack.userData.strip, s0 = strip.position.clone();
    go(pack, up, 0.45, 0, () => {
      BL.sfx.play("tear"); // 縁がピリピリ切れて、右上へ飛ぶ
      go(strip, { pos: s0.clone().add(new W.Vector3(0.07, 0.01, -0.05)), quat: new W.Quaternion().setFromAxisAngle(new W.Vector3(0, 1, 0), -0.9) }, 0.3, 0, () => {
        strip.visible = false;
        cards = ids.map((id, k) => { const o = cardObj(id); put(o, { pos: pack.position.clone().addScaledVector(fwd(), 0.001 * k), quat: camera.quaternion }); return o; });
        cards.forEach((o, k) => go(o, stackPose(k, 0), 0.4)); lit(0);
        trash.push(pack); // 空のパックは机の左手前へ落とす
        go(pack, { pos: deskAt(a.left + a.width * 0.1, a.top + a.height * 0.9).setY(PD), quat: yawQ(rnd(0.5)), s: 1 }, 0.45, 0.05, null, 0.03);
        if (cards[0].userData.rare) BL.sfx.play("rarereveal");
      });
    });
  }
  function reveal(i) {
    finish(); phase = "reveal" + last.n + ":" + i;
    if (i === 0) return intro();
    const o = cards[i - 1], p = stackPose(i - 1, i - 1);
    p.pos.addScaledVector(new W.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), CW * 1.15);
    BL.sfx.play("page");
    go(o, p, 0.16, 0, () => go(o, slotPose(i - 1), 0.35, 0, null, 0.02));
    cards.slice(i).forEach((c, k) => go(c, stackPose(i + k, i), 0.2)); lit(i);
    if (cards[i].userData.rare) BL.sfx.play("rarereveal");
  }
  // 全部並べる：2D版の「手に入れたカード」の並びの所へ、机に寝かせて並べる
  function finale(row) {
    finish(); phase = "done" + last.n;
    const els = [...row.querySelectorAll(".card")]; lit(cards.length);
    cards.forEach((o, k) => {
      const r = els[k].getBoundingClientRect(), cy = r.top + r.height / 2;
      go(o, { pos: deskAt(r.left + r.width / 2, cy).setY(0.002), quat: flatQ(rnd(0.04)), s: deskAt(r.left, cy).distanceTo(deskAt(r.right, cy)) / CW }, 0.4, k * 0.06, null, 0.03);
    });
  }

  function sync() {
    if (!isPack()) return;
    const row = app.querySelector(".packrow"), c = app.querySelector(".center.desk"), got = app.querySelector(".hand.cands");
    if (row) { if (phase !== "shelf") shelf(row); }
    else if (c && last) { const i = +(c.querySelector(".sub").textContent.match(/(\d+) \//) || [0, 1])[1] - 1; if (phase !== "reveal" + last.n + ":" + i) reveal(i); }
    else if (got && last && cards.length) { if (phase !== "done" + last.n) finale(got); }
  }
  let queued = false;
  new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; sync(); }); } })
    .observe(app, { childList: true, subtree: true });
  addEventListener("resize", () => requestAnimationFrame(() => requestAnimationFrame(() => { // 置き直し（world.js がカメラを直した後）
    if (!isPack()) return;
    const was = phase; finish();
    if (was === "shelf") { phase = ""; sync(); }
    else if (was.startsWith("reveal")) { const i = +was.split(":")[1]; cards.forEach((o, k) => put(o, k < i ? slotPose(k) : stackPose(k, i))); }
    else if (was.startsWith("done")) { phase = ""; sync(); finish(); }
    world.wake();
  })));

  // 右へなぞっても次へ（§9.5）。なぞった後にブラウザが出す「押した」は1回分捨てる
  let sx = null, swallow = 0;
  app.addEventListener("pointerdown", (e) => { sx = isPack() && e.target.closest(".center.desk") ? e.clientX : null; });
  app.addEventListener("pointerup", (e) => {
    if (sx === null) return; const dx = e.clientX - sx; sx = null;
    if (dx > 40) { swallow = performance.now() + 500; app.querySelector(".center.desk")?.click(); }
  });
  app.addEventListener("click", (e) => { if (e.isTrusted && performance.now() < swallow) { swallow = 0; e.stopPropagation(); } }, true);
  // 棚：机の上のパックを押すと、その名札を押したことにする
  canvas.addEventListener("click", (e) => {
    if (phase !== "shelf") return;
    rayAt(e.clientX, e.clientY);
    let o = ray.intersectObjects(group.children, true)[0]?.object; while (o && !o.userData.kind) o = o.parent;
    const b = o && app.querySelector(".packrow .pack." + o.userData.kind); if (b && !b.disabled) b.click();
  });

  // 毎フレーム：動き。チュートリアルの「光っているパック」は、山の一番上が脈打つ
  const tick0 = world.onTick;
  world.onTick = (dt) => {
    if (!isPack()) return tick0 && tick0(dt);
    let busy = step(dt);
    if (phase === "shelf") app.querySelectorAll(".packrow .pack.lit").forEach((b) => {
      const top = (piles[["starter", "rare", "normal"].find((k) => b.classList.contains(k))] || []).at(-1); if (!top) return;
      top.children[0].material.emissive.setRGB(1, 0.75, 0.3).multiplyScalar(0.25 + 0.25 * Math.sin(performance.now() / 180)); busy = true;
    });
    if (busy) world.wake(100);
  };
  const mode0 = world.mode;
  world.mode = (m) => { clear(); mode0(m); group.visible = m === "pack"; };
})(globalThis.BL = globalThis.BL || {});
