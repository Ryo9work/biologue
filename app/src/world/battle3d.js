(function (BL) {
  // 戦闘の机の3Dの物（docs/spec/product-3d.md §8.3）：生命の秤と、アイテムの仮の道具。
  // 押す場所とルールは盤（HTML、battle.js）のまま。盤の枠は見えなくし（world.css）、同じ位置の下に3Dの物を置く。
  // 盤は1手ごとに描き直されるので、#app の変化を見て合わせ直す
  const W = THREE, world = BL.world, { mesh, mat, canvasTex, load, onMat, group, mPerPx, pitch } = world.kit;
  const app = document.getElementById("app");
  const P = pitch * Math.PI / 180;

  // 盤（.mat）の上での位置と大きさ（舞台の px）。CSSのずらし（translate）は含まない
  function rectIn(el) {
    let x = 0, y = 0; const w = el.offsetWidth, h = el.offsetHeight;
    for (let b = el; b && !b.classList.contains("mat"); b = b.offsetParent) { x += b.offsetLeft; y += b.offsetTop; }
    return { x, y, w, h };
  }

  // ---- 秤：半円の文字盤と針（11月のたたき台の左上の計器）。左が敵、右が自分。針が真ん中で互角、振り切ると決着
  // 文字盤は見下ろすカメラの方へ傾けて、正面から読める向きにする
  const brass = mat(0xb08d48, { metalness: 0.7, roughness: 0.35 });
  const scale = new W.Group(), tilt = new W.Group(), needle = new W.Group();
  scale.add(mesh(new W.BoxGeometry(2.2, 0.14, 0.5), mat(0x3a2716, { roughness: 0.6 }))); scale.children[0].position.y = 0.07;
  tilt.position.set(0, 0.14, 0.1); tilt.rotation.x = -P; scale.add(tilt);
  let faceTotal = 0;
  const face = new W.Mesh(new W.CircleGeometry(1, 48, 0, Math.PI), mat(0xffffff, { roughness: 0.7 }));
  tilt.add(face, mesh(new W.TorusGeometry(1, 0.05, 6, 40, Math.PI), brass, false));
  function drawFace(total) { // 目盛りは生命1つにつき1本
    faceTotal = total;
    if (face.material.map) face.material.map.dispose();
    face.material.map = canvasTex(512, 512, (g) => {
      const c = 256, r = 250;
      g.fillStyle = "#e2d4ae"; g.beginPath(); g.arc(c, c, r, Math.PI, 0); g.fill();
      [["#c98a7455", Math.PI, Math.PI * 1.5], ["#8fb07a55", Math.PI * 1.5, Math.PI * 2]].forEach(([col, a, b]) => { g.fillStyle = col; g.beginPath(); g.moveTo(c, c); g.arc(c, c, r, a, b); g.fill(); });
      g.strokeStyle = "#3a2a18"; g.lineCap = "round";
      for (let i = 0; i <= total; i++) {
        const a = Math.PI + i / total * Math.PI, big = i === total / 2, len = big ? 70 : i % 5 === 0 ? 46 : 30;
        g.lineWidth = big ? 8 : 4; g.beginPath();
        g.moveTo(c + Math.cos(a) * (r - 8), c + Math.sin(a) * (r - 8)); g.lineTo(c + Math.cos(a) * (r - 8 - len), c + Math.sin(a) * (r - 8 - len)); g.stroke();
      }
      g.fillStyle = "#3a2a18"; g.font = "bold 44px sans-serif"; g.textAlign = "center";
      g.fillText("敵", c - 150, c - 24); g.fillText("自分", c + 150, c - 24);
    });
    face.material.needsUpdate = true;
  }
  const hand = mesh(new W.BoxGeometry(0.035, 0.86, 0.02), mat(0x1c1610, { metalness: 0.4 }), false); hand.position.y = 0.43;
  const cap = mesh(new W.CylinderGeometry(0.09, 0.09, 0.05, 16), brass, false); cap.rotation.x = Math.PI / 2;
  needle.position.z = 0.03; needle.add(hand, cap); tilt.add(needle);
  group.add(scale);
  const swing = { a: 0, v: 0, goal: 0 }; // 針の角度（右が＋）。ばねで振れて止まる

  // ---- アイテムの仮の道具（生成の3Dが届くまで。実物に近い大きさ m で作り、置き場に合わせて縮める）
  const steel = () => mat(0xaeb2b6, { metalness: 0.8, roughness: 0.3 });
  const glass = () => mat(0xcfe6ef, { transparent: true, opacity: 0.3, roughness: 0.05, depthWrite: false });
  const part = (geo, m, x = 0, y = 0, z = 0) => { const o = mesh(geo, m, false); o.position.set(x, y, z); return o; };
  const cyl = (r1, r2, h, m, x, y, z) => part(new W.CylinderGeometry(r1, r2, h, 16), m, x, y, z);
  const lay = (o) => { o.rotation.z = Math.PI / 2; return o; }; // 円柱を寝かせて x の向きに
  const SHAPES = {
    tweezers: () => [1, -1].map((s) => { const g = new W.BoxGeometry(0.12, 0.004, 0.006); g.translate(-0.06, 0, 0); const o = part(g, steel(), 0.06, 0.004); o.rotation.y = s * 0.07; return o; }),
    scissors: () => {
      const red = mat(0x7a2a22, { roughness: 0.5 });
      return [0.25, -0.25].map((r) => { const o = part(new W.BoxGeometry(0.075, 0.003, 0.012), steel(), 0.03, 0.004); o.rotation.y = r; return o; })
        .concat([0.014, -0.014].map((z) => { const o = part(new W.TorusGeometry(0.013, 0.004, 6, 16), red, -0.025, 0.004, z); o.rotation.x = Math.PI / 2; return o; }),
          cyl(0.004, 0.004, 0.008, steel(), 0, 0.006, 0));
    },
    jar: (card) => {
      const a = [cyl(0.026, 0.026, 0.06, glass(), 0, 0.03, 0), cyl(0.028, 0.028, 0.012, mat(0x8a6a3a, { metalness: 0.6, roughness: 0.4 }), 0, 0.066, 0)];
      if (card) { const c = part(new W.PlaneGeometry(0.03, 0.042), mat(0xffffff, { map: load(card), side: W.DoubleSide }), 0, 0.028, 0); c.rotation.x = -0.3; a.push(c); } // 中身の入った瓶：中のカードが見える
      return a;
    },
    net: () => {
      const wood = mat(0x8a6a44), ring = part(new W.TorusGeometry(0.032, 0.002, 6, 24), steel(), 0.06, 0.003);
      ring.rotation.x = Math.PI / 2;
      const bag = part(new W.SphereGeometry(0.032, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xf2efe6, { wireframe: true, transparent: true, opacity: 0.6 }), 0.06, 0.003);
      bag.scale.y = 0.5;
      return [lay(cyl(0.004, 0.004, 0.08, wood, -0.015, 0.004, 0)), ring, bag];
    },
    bait: () => { // 陶器の皿に入った餌（BGA 02）
      const a = [cyl(0.042, 0.032, 0.012, mat(0xece6da, { roughness: 0.4 }), 0, 0.006, 0)], food = mat(0x7a5530, { roughness: 0.9 });
      for (let i = 0; i < 9; i++) a.push(part(new W.SphereGeometry(0.008, 8, 6), food, Math.cos(i * 2.4) * 0.022 * (i % 3) / 2, 0.015, Math.sin(i * 2.4) * 0.022 * (i % 3) / 2));
      return a;
    },
    shovel: () => {
      const blade = part(new W.SphereGeometry(1, 16, 8), steel(), 0.03, 0.004); blade.scale.set(0.045, 0.004, 0.028);
      return [lay(cyl(0.008, 0.008, 0.06, mat(0x6b4a2a), -0.05, 0.008, 0)), lay(cyl(0.003, 0.003, 0.025, steel(), -0.01, 0.005, 0)), blade];
    },
    meat: () => {
      const m = part(new W.DodecahedronGeometry(0.03, 1), mat(0xb5524a, { roughness: 0.6 }), 0.01, 0.016); m.scale.set(1.2, 0.55, 0.9);
      const bone = mat(0xeee8da, { roughness: 0.6 });
      return [m, lay(cyl(0.006, 0.006, 0.05, bone, -0.035, 0.012, 0)), part(new W.SphereGeometry(0.009, 10, 8), bone, -0.06, 0.012)];
    },
    soup: () => { // 生命のスープ：丸い瓶に赤い液（光と透けはコードの約束。§6.2）
      const liq = part(new W.SphereGeometry(0.026, 16, 10), mat(0x9b2e3a, { emissive: 0x3a0a10, roughness: 0.2 }), 0, 0.024); liq.scale.y = 0.75;
      return [part(new W.SphereGeometry(0.03, 16, 12), glass(), 0, 0.03), liq, cyl(0.008, 0.008, 0.025, glass(), 0, 0.065, 0), cyl(0.009, 0.008, 0.01, mat(0x9a7a52), 0, 0.08, 0)];
    }
  };
  // 形の無い道具は、2Dの絵を寝かせて置く
  const flat = (id) => [(() => { const o = part(new W.PlaneGeometry(0.08, 0.08), mat(0xffffff, { map: load(`assets/items/${id}.png`), transparent: true, alphaTest: 0.05 }), 0, 0.002); o.rotation.x = -Math.PI / 2; return o; })()];
  function build(id, card, fit) {
    const o = new W.Group(); o.add(...(SHAPES[id] ? SHAPES[id](card) : flat(id)));
    const s = new W.Box3().setFromObject(o).getSize(new W.Vector3());
    o.scale.setScalar(fit / Math.max(s.x, s.z, s.y * 1.5)); // 立っている物（瓶など）は斜め上から大きく見えるので控えめに
    o.userData.mats = []; o.traverse((m) => { if (m.isMesh) o.userData.mats.push(m.material); });
    return o;
  }

  world.kit.build = build; // 実験机（desk3d.js）でも同じ仮の道具を置く（§9.1）

  // ---- 戦闘ごとのずらし（§8.3）。押す場所が動くと誤操作になるので、同じ戦闘の間は変えない。ルールの乱数（BL.rng）は使わない
  let jit = [], props = [], first = true;
  const rnd = (a) => (Math.random() * 2 - 1) * a;
  function newBattle() {
    jit = [0, 1, 2].map(() => ({ x: rnd(0.12), y: rnd(0.035), r: -0.55 + rnd(0.5) })); // x・y は置き場の大きさに対する割合（隣と重ならない幅）
    props.forEach((p) => p && group.remove(p.obj)); props = []; first = true;
    swing.v = 0; requestAnimationFrame(sync);
  }

  function sync() {
    if (document.body.dataset.world !== "battle") return;
    const k = mPerPx();
    // 秤：数は盤の数字から読む（勝ちを手にした時は battle.js が数字だけ書き換えるので、それも拾う）
    const gb = app.querySelector(".mat .gbox"), e = gb && gb.querySelector(".gauge .e span"), p = gb && gb.querySelector(".gauge .p span");
    if (e && p) {
      const r = rectIn(gb), row = p.offsetHeight + 6, total = +e.textContent + +p.textContent;
      const rad = Math.min(r.w / 2 - 8, (r.h - row - 6) * Math.sin(P) - 10) / 1.1; // 縁と台の分を引く
      scale.scale.setScalar(rad * k);
      scale.position.copy(onMat(r.x + r.w / 2, r.y + r.h - row));
      if (total && total !== faceTotal) drawFace(total);
      swing.goal = total ? (+p.textContent - total / 2) / (total / 2) * 1.45 : 0;
      if (first) { swing.a = swing.goal; swing.v = 0; }
    }
    // 道具：置き場の中心から少しずらして置く。押す場所（HTMLのボタン）も同じだけずらす
    app.querySelectorAll(".mat .itemslot").forEach((el) => {
      const i = +el.dataset.n - 1, j = jit[i]; if (!j) return;
      const full = el.classList.contains("full"), id = full ? "jar" : el.dataset.id || null;
      const card = full && el.querySelector(".jarcard") ? el.querySelector(".jarcard").getAttribute("src") : null;
      const r = rectIn(el), dx = j.x * r.w, dy = j.y * r.h;
      el.style.translate = `${dx}px ${dy}px`;
      const key = id && id + (card || ""), had = props[i];
      if (!had || had.key !== key) {
        if (had) group.remove(had.obj);
        props[i] = null;
        if (id) {
          const obj = build(id, card, r.w * k * 1.1); obj.rotation.y = j.r; group.add(obj);
          props[i] = { key, obj, y: first ? 0 : 0.12, v: 0 }; // 戦闘の途中で手に入った物（ウサギ肉など）は上からポンと落ちる
        }
      }
      const pr = props[i]; if (!pr) return;
      pr.obj.position.copy(onMat(r.x + r.w / 2 + dx, r.y + r.h / 2 + dy));
      pr.sel = el.classList.contains("sel");
      pr.obj.userData.mats.forEach((m) => m.emissive && m.emissive.setHex(pr.sel ? 0x4a3410 : m.userData.e0 ?? (m.userData.e0 = m.emissive.getHex())));
    });
    first = false; world.wake(1500);
  }

  // 毎フレーム：針のばね、道具の落下と持ち上げ。動いている間だけ描き続ける
  world.onTick = (dt) => {
    swing.v += ((swing.goal - swing.a) * 90 - swing.v * 9) * dt; swing.a += swing.v * dt;
    needle.rotation.z = -swing.a;
    let moving = Math.abs(swing.v) > 0.002 || Math.abs(swing.goal - swing.a) > 0.002;
    props.forEach((p) => {
      if (!p) return;
      const lift = p.sel ? 0.02 : 0;
      if (p.y > lift || p.v) { p.v -= 9.8 * dt; p.y += p.v * dt; if (p.y <= lift) { p.y = lift; p.v = Math.abs(p.v) > 0.3 ? -p.v * 0.3 : 0; } moving = true; }
      else if (p.y < lift) { p.y = Math.min(lift, p.y + dt * 0.1); moving = true; }
      p.obj.position.y = p.y;
    });
    if (moving) world.wake(100);
  };

  let queued = false;
  new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; sync(); }); } })
    .observe(app, { childList: true, subtree: true, characterData: true });
  addEventListener("resize", () => requestAnimationFrame(() => requestAnimationFrame(sync))); // world.js が盤を置き直した後
  const mode0 = world.mode;
  world.mode = (m) => { mode0(m); if (m === "battle") newBattle(); };
})(globalThis.BL = globalThis.BL || {});
