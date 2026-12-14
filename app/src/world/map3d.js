(function (BL) {
  // ランの地図の3D（docs/spec/product-3d.md §9.4・§9.8）。マスの並び・押す場所・駒の動き・「？」の決まりは2D版の画面（map.js）のまま使い、
  // その盤（.board）を机に寝かせて（world.css）、調査地図の紙・マスの木の台・林床の小物・木のポーンを3Dで下に置く。
  // マスの文字（.sq）は台の手前の紙の札。盤は奥・手前になぞって見渡す（カメラを机に沿って動かす。world.js の pan）
  const W = THREE, world = BL.world, kit = world.kit, { mesh, mat, canvasTex, layerPt, mPerPx, coinStacks, scene, camera } = kit;
  const app = document.getElementById("app");
  const group = new W.Group(); group.visible = false; scene.add(group);
  const cm = (v) => v / 100;
  const isMap = () => document.body.dataset.world === "map";

  // ---- 形（§9.8 の基本形）。小物は種類ごとに1つの InstancedMesh にまとめる（描画回数 §6.2）
  const up = (g) => g.translate(0, 0.5, 0); // 底を y=0 に
  const GEO = {
    plat: new W.CylinderGeometry(1, 1, cm(0.4), 28).translate(0, cm(0.2), 0), ring: new W.RingGeometry(1.08, 1.4, 32).rotateX(-Math.PI / 2),
    cone: up(new W.ConeGeometry(1, 1, 7)), trunk: up(new W.CylinderGeometry(1, 1, 1, 6)), ball: new W.SphereGeometry(1, 8, 6),
    blade: up(new W.ConeGeometry(1, 1, 4)), cap: new W.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), stone: new W.DodecahedronGeometry(1, 0)
  };
  const M = {
    plat: mat(0x6b4a2b, { roughness: 0.7 }), ring: new W.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.85, depthWrite: false }),
    needle: mat(0x3f5a3a), broad: mat(0x4f6b3a), fern: mat(0x5d7a3c), trunk: mat(0x6b4a2b), cap: mat(0xa0522d), stem: mat(0xe8dcc0), stone: mat(0x8a8478, { flatShading: true }),
    pawn: mat(0xc89b62, { roughness: 0.5 }), black: mat(0x2b211a, { roughness: 0.5 }), case: mat(0x734b33, { roughness: 0.6 })
  };
  function instanced(geo, material, list) { // list: [位置, 大きさ(Vector3), 向き(Quaternion)]
    const im = new W.InstancedMesh(geo, material, Math.max(1, list.length)); im.count = list.length;
    im.castShadow = im.receiveShadow = true;
    const m = new W.Matrix4(); list.forEach(([p, s, q], i) => im.setMatrixAt(i, m.compose(p, q || new W.Quaternion(), s)));
    group.add(im); return im;
  }
  const Q = (x, y, z) => new W.Quaternion().setFromEuler(new W.Euler(x, y, z));
  // 木のポーン：円盤の台＋円錐台＋球（高さ3cm）。ボスの駒は黒い木に角2本
  function pawn(material, horns) {
    const g = new W.Group();
    const base = mesh(new W.CylinderGeometry(cm(1.1), cm(1.2), cm(0.4), 20), material, false); base.position.y = cm(0.2);
    const body = mesh(new W.CylinderGeometry(cm(0.35), cm(0.85), cm(1.9), 16), material, false); body.position.y = cm(1.35);
    const head = mesh(new W.SphereGeometry(cm(0.6), 16, 10), material, false); head.position.y = cm(2.4);
    g.add(base, body, head);
    if (horns) [-1, 1].forEach((s) => { const h = mesh(new W.ConeGeometry(cm(0.18), cm(0.8), 8), material, false); h.position.set(s * cm(0.4), cm(2.9), 0); h.rotation.z = -s * 0.5; g.add(h); });
    return g;
  }

  // 同じ地図ならいつも同じ森にする（地図を開き直すたびに木が動かないように）。見た目だけの乱数で、ルールの乱数（BL.rng）は使わない
  function seeded(str) {
    let s = [...str].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
    return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // 調査地図の紙：盤の大きさの1枚。道（map.js の線）はインクで紙に描く。マスの札も紙に刷る（HTMLの札はいつも3Dの上に出てしまい、
  // 手前に立つ駒や木が奥の札に隠れるため）。押す場所は2D版の札（.sq）を同じ位置・大きさで透明にして残す（world.css）
  function paper(board, lines, sqs, rnd) {
    const w = board.offsetWidth, h = board.offsetHeight, R = Math.min(2, 4096 / h); // 文字がにじまないよう2倍で描く（スマホのテクスチャ上限4096px以内）
    const tex = canvasTex(Math.round(w * R), Math.round(h * R), (g) => {
      g.scale(R, R);
      g.fillStyle = "#e3d2a8"; g.fillRect(0, 0, w, h);
      g.strokeStyle = "rgba(120,95,60,0.18)"; g.lineWidth = 2; // 等高線のような薄い線
      for (let i = 0; i < 14; i++) { g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 40 + rnd() * 120, 20 + rnd() * 60, rnd() * 3, 0, Math.PI * 2); g.stroke(); }
      const edge = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
      edge.addColorStop(0, "rgba(90,60,30,0)"); edge.addColorStop(1, "rgba(90,60,30,0.45)"); g.fillStyle = edge; g.fillRect(0, 0, w, h);
      g.lineCap = "round";
      lines.forEach((l) => {
        const c = l.getAttribute("class");
        g.strokeStyle = c === "walked" ? "#3b2a1a" : "#4a3824"; g.lineWidth = c === "walked" ? 6 : c === "bridge" ? 3 : 5;
        g.setLineDash(c === "walked" ? [] : c === "bridge" ? [10, 8] : [1, 12]);
        g.beginPath(); g.moveTo(+l.getAttribute("x1"), +l.getAttribute("y1")); g.lineTo(+l.getAttribute("x2"), +l.getAttribute("y2")); g.stroke();
      });
      g.setLineDash([]); g.textAlign = "center"; g.textBaseline = "middle";
      sqs.forEach((s) => { // 札：透明にした .sq と同じ箱（中心の下 translate 分）に描く
        const cs = getComputedStyle(s), bw = s.offsetWidth, bh = s.offsetHeight, x = s.cx - bw / 2, y = s.cy + s.ty;
        g.shadowColor = "rgba(0,0,0,0.35)"; g.shadowBlur = 4; g.shadowOffsetY = 2;
        g.fillStyle = s.classList.contains("done") ? "#ddd0b0" : "#efe4c8"; g.fillRect(x, y, bw, bh);
        g.shadowColor = "transparent";
        if (s.tagName === "BUTTON") { g.strokeStyle = "#e0a63a"; g.lineWidth = 4; g.strokeRect(x - 3, y - 3, bw + 6, bh + 6); }
        g.fillStyle = s.classList.contains("done") ? "#7a6c58" : "#2a2118"; g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        g.fillText(s.textContent, s.cx, y + bh / 2 + 1);
      });
    });
    tex.anisotropy = 4; // 斜めに見る奥の札の文字がつぶれにくいように
    const k = mPerPx(), m = new W.Mesh(new W.PlaneGeometry(w * k, h * k), mat(0xffffff, { map: tex, roughness: 0.9 }));
    m.rotation.x = -Math.PI / 2; m.position.copy(layerPt(board)).setY(0.0005); m.receiveShadow = true; group.add(m);
  }

  // 林床の小物（Act1「大地」）：段と段の間に、道の間の帯の背の高い木＋3〜6個。道・台・札に重ならず、背の高さで奥の札を隠さない所へ
  function forest(board, sqs, lines, rnd) {
    const bw = board.offsetWidth, k = mPerPx(), at = (x, y) => layerPt(board, x - bw / 2, y - board.offsetHeight / 2);
    const segDist = (x, y, l) => {
      const [x1, y1, x2, y2] = ["x1", "y1", "x2", "y2"].map((a) => +l.getAttribute(a)), dx = x2 - x1, dy = y2 - y1;
      const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(x - x1 - t * dx, y - y1 - t * dy);
    };
    // hide：背の高さで画面の上（盤の奥）へ隠れる長さ（px）。札の箱の手前 hide px の帯にも置かない
    const free = (x, y, rad, hide) => lines.every((l) => segDist(x, y, l) > 16 + rad) && sqs.every((s) => {
      const hw = s.offsetWidth / 2 + rad + 6, top = s.cy + s.ty, bot = top + s.offsetHeight + rad;
      return Math.hypot(x - s.cx, y - s.cy) > 34 + rad && !(Math.abs(x - s.cx) < hw && y > top - rad && y < bot + hide);
    });
    const ys = [...new Set(sqs.map((s) => s.cy))].sort((a, b) => a - b), parts = { needle: [], broad: [], fern: [], trunk: [], cap: [], stem: [], stone: [] };
    const one = new W.Vector3(1, 1, 1), tilt = Math.tan((90 - kit.mapPitch) * Math.PI / 180); // 斜めに見下ろすと、高さ1は奥行き tilt 分を隠す
    // kind：0〜0.32 針葉樹、〜0.5 広葉樹、〜0.75 シダ、〜0.9 キノコ、残り石。H：高さ（m）。置けたら true
    function place(kind, H, x, y) {
      if (!free(x, y, (kind < 0.5 ? H * 0.32 : cm(0.5)) / k, H * tilt / k)) return false;
      const p = at(x, y), turn = Q(0, rnd() * 6.3, 0);
      if (kind < 0.32) { // 針葉樹：幹＋円錐2〜3段
        const tiers = 2 + (rnd() < 0.5);
        parts.trunk.push([p.clone(), new W.Vector3(cm(0.15), H * 0.3, cm(0.15))]);
        for (let t = 0; t < tiers; t++) { const r = H * (0.32 - t * 0.07); parts.needle.push([p.clone().setY(H * (0.18 + t * 0.22)), new W.Vector3(r, H * 0.42, r), turn]); }
      } else if (kind < 0.5) { // 広葉樹：幹＋球2〜3つ
        parts.trunk.push([p.clone(), new W.Vector3(cm(0.13), H * 0.55, cm(0.13))]);
        for (let t = 0, c = 2 + (rnd() < 0.5); t < c; t++) { const a = t * 2.1 + rnd(); parts.broad.push([p.clone().add(new W.Vector3(Math.cos(a) * H * 0.15, H * (0.62 + rnd() * 0.12), Math.sin(a) * H * 0.15)), one.clone().multiplyScalar(H * 0.24)]); }
      } else if (kind < 0.75) { // シダ：細い円錐の束
        for (let t = 0; t < 5; t++) parts.fern.push([p.clone(), new W.Vector3(cm(0.09), cm(0.9 + rnd() * 0.4), cm(0.09)), Q(0.55, t * 1.26 + rnd(), 0)]);
      } else if (kind < 0.9) { // キノコ：柄＋半球の傘（1〜2本）
        for (let t = 0, c = 1 + (rnd() < 0.5); t < c; t++) { const q = p.clone().add(new W.Vector3(t * cm(0.7), 0, t * cm(0.4))), s = 0.7 + rnd() * 0.5;
          parts.stem.push([q.clone(), new W.Vector3(cm(0.12) * s, cm(0.55) * s, cm(0.12) * s)]); parts.cap.push([q.clone().setY(cm(0.5) * s), new W.Vector3(cm(0.38) * s, cm(0.3) * s, cm(0.38) * s)]); }
      } else { const r = cm(0.3 + rnd() * 0.2); parts.stone.push([p.clone().setY(r * 0.25), new W.Vector3(r, r * 0.5, r * (0.8 + rnd() * 0.4)), turn]); } // 石
      return true;
    }
    // 道と道の間の帯（列の中心の間と、左右の外側）：森の中を進んで見えるよう、ここに背の高い木を先に植える（BCI 2026-12-10）
    const xs = [...new Set(sqs.map((s) => s.cx))].sort((a, b) => a - b);
    const bands = xs.slice(1).map((x, i) => [(xs[i] + x) / 2, (x - xs[i]) / 2 - 30]);
    bands.push([(20 + xs[0]) / 2, (xs[0] - 20) / 2 - 12], [(xs.at(-1) + bw - 20) / 2, (bw - 20 - xs.at(-1)) / 2 - 12]);
    for (let i = 0; i + 1 < ys.length; i++) {
      const y0 = ys[i], dy = ys[i + 1] - ys[i];
      bands.forEach(([bx, hw]) => {
        if (hw < 8) return;
        for (let n = 1 + (rnd() < 0.7), t = 0; n > 0 && t < 30; t++) {
          const kind = rnd() * 0.5;
          if (place(kind, kind < 0.32 ? cm(2.6 + rnd() * 1.4) : cm(2.3 + rnd() * 0.8), bx + (rnd() * 2 - 1) * hw, y0 + rnd() * dy)) n--;
        }
      });
      // 残りの所に、背の低い物も混ぜて3〜6個
      for (let n = 3 + Math.floor(rnd() * 4), tries = 0; n > 0 && tries < 80; tries++) {
        const kind = rnd(), H = kind < 0.32 ? cm(2 + rnd() * 1.6) : kind < 0.5 ? cm(2 + rnd()) : kind < 0.75 ? cm(1.1) : cm(0.8);
        if (place(kind, H, 20 + rnd() * (bw - 40), y0 + rnd() * dy)) n--;
      }
    }
    instanced(GEO.cone, M.needle, parts.needle); instanced(GEO.ball, M.broad, parts.broad); instanced(GEO.blade, M.fern, parts.fern);
    instanced(GEO.trunk, M.trunk, parts.trunk); instanced(GEO.cap, M.cap, parts.cap); instanced(GEO.trunk, M.stem, parts.stem); instanced(GEO.stone, M.stone, parts.stone);
  }

  // 作り直す前に片付ける（地図はマスに入るたびに描き直すので、紙の絵や駒の形をためない）。共通の形・色（GEO・M）は残す
  const shared = new Set([...Object.values(GEO), ...Object.values(M)]);
  function clear() {
    group.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry && !shared.has(o.geometry) && !o.isInstancedMesh) o.geometry.dispose();
      if (o.material && !shared.has(o.material) && o.material.map instanceof W.CanvasTexture) { o.material.map.dispose(); o.material.dispose(); }
    });
    group.clear();
  }

  // ---- 画面を描くたびに作り直す
  let st = null; // { board, sqs, plats, me, wrap }
  const map2d = BL.screens.map;
  BL.screens.map = function (root, nav) {
    map2d.apply(this, arguments);
    const wrap = root.querySelector(".mapwrap"), board = wrap && wrap.querySelector(".board"); if (!board) return;
    // 横の札（ラン名・実験机・デッキ）と、カードを並べる覆いは机に寝かせず、画面の左に立てたままにする（盤だけを奥へ見渡すため）
    root.append(...wrap.querySelectorAll(":scope > .mapside, :scope > .deckspread"));
    clear();
    const bw = board.offsetWidth, bh = board.offsetHeight, at = (x, y) => layerPt(board, x - bw / 2, y - bh / 2);
    const sqs = [...board.querySelectorAll(".sq")], lines = [...board.querySelectorAll("line")];
    // マスの台（直径2.4cm、中ボス・ボスは3.2cmで黒い角の駒）。札はその台のすぐ手前（上端＝台の中心から半径＋2px 下）。進めるマスは台の縁が光る
    const big = (s) => s.classList.contains("midboss") || s.classList.contains("boss"), k = mPerPx();
    sqs.forEach((s) => {
      s.cx = parseFloat(s.style.left); s.cy = parseFloat(s.style.top); s.ty = Math.round(cm(big(s) ? 1.6 : 1.2) / k) + 2;
      s.style.transform = `translate(-50%,${s.ty}px)`;
    });
    const rnd = seeded(sqs.map((s) => s.classList[1] + s.cx + "," + s.cy).join("|"));
    paper(board, lines, sqs, rnd);
    const plats = instanced(GEO.plat, M.plat, sqs.map((s) => { const r = cm(big(s) ? 1.6 : 1.2); return [at(s.cx, s.cy), new W.Vector3(r, 1, r)]; }));
    const lit = sqs.filter((s) => s.tagName === "BUTTON");
    if (lit.length) instanced(GEO.ring, M.ring, lit.map((s) => { const r = cm(big(s) ? 1.6 : 1.2); return [at(s.cx, s.cy).setY(0.0012), new W.Vector3(r, 1, r)]; })).castShadow = false;
    sqs.filter(big).forEach((s) => { const b = pawn(M.black, true); b.position.copy(at(s.cx, s.cy)).setY(cm(0.4)); b.scale.setScalar(0.9); group.add(b); });
    forest(board, sqs, lines, rnd);
    // 自分の駒（明るい木のポーン）。2D版の駒（.piece）が動いたら、その先の台へ跳ぶ
    const piece = board.querySelector(".piece"), me = pawn(M.pawn);
    const spot = () => at(parseFloat(piece.style.left), parseFloat(piece.style.top)).setY(cm(0.4));
    me.position.copy(spot()); group.add(me);
    new MutationObserver(() => { hop = { from: me.position.clone(), to: spot(), t: 0 }; world.wake(100); }).observe(piece, { attributes: true, attributeFilter: ["style"] });
    // デッキの箱と銀貨の山：左に立てた札の下の机に置く
    const side = root.querySelector(".mapside"), box = side && side.querySelector(".deckbox"), desk = side && [...side.querySelectorAll("button")].find((b) => b.querySelector(".coin"));
    const deckCase = mesh(new W.BoxGeometry(cm(7), cm(3.5), cm(10)), M.case); deckCase.rotation.y = 0.08; group.add(deckCase);
    const coins = coinStacks(nav.run.coins); group.add(coins);
    st = { board, sqs, plats, wrap, me, side: [[box, deckCase, 0, cm(1.75)], [desk, coins, 1, 0]] };
    // 開いたとき：駒が画面の下から3分の1ほどに来るように（来た道も少し見える。2D版と同じ考え）
    const h = wrap.offsetHeight, zSeen = layerPt(wrap, 0, h * 0.15).z;
    panTo(zSeen - me.position.z); placeSide(); world.wake(300);
  };

  // 盤を奥へ見渡せる範囲：手前の端（スタート）から、奥の端（ボス）が画面の上に来るまで
  function panTo(v) {
    if (!st) return;
    const { board, wrap } = st, max = Math.max(0, layerPt(wrap, 0, -wrap.offsetHeight / 2).z - layerPt(board, 0, -board.offsetHeight / 2).z + cm(3));
    kit.pan(Math.max(0, Math.min(max, v))); placeSide();
  }
  // 画面の左の札の下（机の上の点）へ箱と銀貨を置き直す。カメラが動いても画面の同じ所に見える
  const ray = new W.Raycaster(), ndc = new W.Vector2(), DESK = new W.Plane(new W.Vector3(0, 1, 0), 0);
  function placeSide() {
    if (!st) return; camera.updateMatrixWorld();
    st.side.forEach(([el, obj, right, lift]) => {
      if (!el) return obj.visible = false;
      const r = el.getBoundingClientRect(); ndc.set((right ? r.right + 30 : (r.left + r.right) / 2) / innerWidth * 2 - 1, -((r.top + r.bottom) / 2) / innerHeight * 2 + 1);
      ray.setFromCamera(ndc, camera); const p = ray.ray.intersectPlane(DESK, new W.Vector3()); if (p) obj.position.copy(p).setY(lift);
    });
  }

  // ---- なぞって見渡す。少しでも動かしたら、その押しはマスを押したことにしない
  let drag = null, dragged = false, hop = null;
  app.addEventListener("pointerdown", (e) => {
    if (!isMap() || !st || e.target.closest(".mapside, .deckspread, .modal, .coach")) return;
    drag = { y: e.clientY, pan: kit.pan(), moved: false };
  });
  addEventListener("pointermove", (e) => {
    if (!drag) return; const dy = e.clientY - drag.y;
    if (Math.abs(dy) > 6) drag.moved = true;
    if (drag.moved) panTo(drag.pan + dy * mPerPx() / kit.stage().s * 1.4); // 指の下の紙がほぼ指について来る速さ（斜めに見下ろす分の縮みを足す）
  });
  addEventListener("pointerup", (e) => {
    if (!drag) return; const d = drag; drag = null;
    if (d.moved) { dragged = true; setTimeout(() => { dragged = false; }); return; }
    if (e.target.closest("button")) return;
    // 3Dの台を押しても、その札を押したことにする
    ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
    const h = ray.intersectObject(st.plats)[0], s = h && st.sqs[h.instanceId];
    if (s && s.tagName === "BUTTON") s.click();
  });
  app.addEventListener("click", (e) => { if (dragged) { e.stopPropagation(); e.preventDefault(); } }, true);

  // 毎フレーム：駒の跳び（0.4秒、2D版の駒の動きと同じ長さ）
  const tick0 = world.onTick;
  world.onTick = (dt) => {
    if (!isMap()) return tick0 && tick0(dt);
    if (!hop) return;
    hop.t = Math.min(1, hop.t + dt / 0.4); const e = hop.t < 0.5 ? 2 * hop.t * hop.t : 1 - Math.pow(-2 * hop.t + 2, 2) / 2;
    st.me.position.lerpVectors(hop.from, hop.to, e); st.me.position.y += Math.sin(Math.PI * hop.t) * cm(2.5);
    if (hop.t === 1) hop = null; else world.wake(100);
  };
  addEventListener("resize", () => requestAnimationFrame(() => requestAnimationFrame(placeSide)));

  // ---- §9.3 地図の選択：ホームの「地図を選ぶ」窓（home.js）をそのまま使い、机の地図の紙へ寄って、紙の上に道しるべの駒を立てる。
  // 窓のボタンは駒の下の紙の札（world.css .mapchoice）。窓の外を押す・「戻る」で閉じるのは2D版の窓のまま
  const choice = new W.Group(); choice.visible = false; scene.add(choice);
  const ARROW = new W.ExtrudeGeometry(new W.Shape([[0, -0.35], [2, -0.35], [2, -0.75], [3, 0], [2, 0.75], [2, 0.35], [0, 0.35]].map(([x, y]) => new W.Vector2(cm(x), cm(y)))), { depth: cm(0.25), bevelEnabled: false });
  // 仮置き：道しるべと指差しは§9.8の寸法の1.5倍で置く（紙全体を見せる高さからだと、4cmでは札に比べて小さすぎた。2026-12-10 実測）
  function signpost(dirs) { // 道しるべ（高さ4cm）：円盤の台＋柱＋向きの違う矢印板
    const g = new W.Group();
    const base = mesh(new W.CylinderGeometry(cm(0.9), cm(1), cm(0.3), 16), M.pawn); base.position.y = cm(0.15);
    const post = mesh(new W.CylinderGeometry(cm(0.22), cm(0.28), cm(4), 8), M.pawn); post.position.y = cm(2);
    g.add(base, post);
    dirs.forEach((a, i) => { const b = mesh(ARROW, M.pawn); b.position.y = cm(3.4 - i * 0.85); b.rotation.y = a; g.add(b); });
    g.scale.setScalar(1.5); choice.add(g); return g;
  }
  const posts = { rnd: signpost([0.5, -1.2, 2.5]), line: signpost([0.7]) }; // 一本道の矢印は奥へ向けると板の縁しか見えないので、右奥へ
  // 指差し：人差し指を下へ伸ばした手の輪郭を押し出した木の板（長さ4cm）。右に握った指3本のふくらみ、左に親指、上に袖口。指先が原点
  const hs = new W.Shape(), P = (x, y) => [cm(x), cm(y)];
  hs.moveTo(...P(-0.3, 0)); hs.lineTo(...P(-0.3, -1.5)); hs.quadraticCurveTo(...P(-0.3, -1.85), ...P(0, -1.85)); hs.quadraticCurveTo(...P(0.3, -1.85), ...P(0.3, -1.5)); hs.lineTo(...P(0.3, -0.1));
  [[-0.1, 0.45], [0.45, 1], [1, 1.55]].forEach(([y0, y1]) => hs.bezierCurveTo(...P(1.9, y0 - 0.05), ...P(1.9, y1 + 0.05), ...P(0.9, y1))); // 握った指
  hs.lineTo(...P(1.3, 1.6)); hs.lineTo(...P(1.3, 2.15)); hs.lineTo(...P(-0.45, 2.15)); hs.lineTo(...P(-0.45, 1.6)); // 袖口
  hs.quadraticCurveTo(...P(-1.05, 1.3), ...P(-0.75, 0.7)); hs.quadraticCurveTo(...P(-0.55, 0.3), ...P(-0.3, 0)); // 親指
  const hand = mesh(new W.ExtrudeGeometry(hs, { depth: cm(0.4), bevelEnabled: true, bevelThickness: cm(0.1), bevelSize: cm(0.08), bevelSegments: 2 }).translate(0, cm(1.85), 0), M.pawn);
  hand.scale.setScalar(1.5); choice.add(hand);

  let picking = null; // { m, tags: [[ボタン, 机の上の点]] }
  const el = (t, c, s) => { const e = document.createElement(t); e.className = c; e.textContent = s; return e; };
  function openChoice(m) {
    const b = Object.fromEntries([...m.querySelectorAll("button")].map((x) => [x.textContent, x]));
    const c = new W.Box3().setFromObject(world.acts["地図"]).getCenter(new W.Vector3()).setY(0);
    posts.rnd.position.copy(c).add(new W.Vector3(-cm(11), cm(0.05), -cm(1))); posts.line.position.copy(c).add(new W.Vector3(cm(11), cm(0.05), -cm(1))); // 指差しの手が画面の上で切れない奥行き
    m.classList.add("mapchoice");
    b["ランダム"].append(el("small", "", "ランのたびに3本の道を作る"));
    b["一本道"].append(el("small", "", "毎回同じ並びの1本道（検証用）"));
    b["やめる"].textContent = "戻る";
    const front = (o) => o.position.clone().add(new W.Vector3(0, 0, cm(3)));
    picking = { m, tags: [[b["ランダム"], front(posts.rnd)], [b["一本道"], front(posts.line)], [b["やめる"], c.clone().add(new W.Vector3(0, 0, cm(12)))]] };
    // 駒そのものを押してもランに入る。窓の外を押したとき（2D版は閉じる）より先に受ける
    m.addEventListener("click", (e) => {
      if (e.target !== m) return;
      ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
      const h = ray.intersectObjects([posts.rnd, posts.line], true).find((i) => i.object.isMesh); if (!h) return; // 輪郭線（mesh() が付ける）は当たり判定が1mと太いので面だけ
      e.stopImmediatePropagation(); (posts.rnd.getObjectById(h.object.id) ? b["ランダム"] : b["一本道"]).click();
    }, true);
    choice.visible = true;
    world.look(c.clone().add(new W.Vector3(0, 0.4, 0.3)), c.clone().add(new W.Vector3(0, 0, cm(1)))); // 紙全体（48×35cm）が収まる高さ
  }
  // ホームの毎フレーム（screens3d.js）から呼ばれる。m：開いている「地図を選ぶ」窓（無ければ null）
  world.pickMap = (m) => {
    if (picking && picking.m !== m) { picking = null; choice.visible = false; world.look(); }
    if (!m) return;
    if (!picking) openChoice(m);
    const a = app.getBoundingClientRect(), s = kit.stage().s, v = new W.Vector3();
    picking.tags.forEach(([b, p]) => { v.copy(p).project(camera); b.style.left = ((v.x + 1) / 2 * innerWidth - a.left) / s + "px"; b.style.top = ((1 - v.y) / 2 * innerHeight - a.top) / s + "px"; });
    hand.position.copy(posts.rnd.position).setY(cm(7) + Math.sin(performance.now() / 350) * cm(0.6)); // ゆっくり上下する
    hand.quaternion.copy(camera.quaternion).multiply(Q(-0.5, 0, 0.25)); // 板の面をこちらへ向け、少し上へ傾けてランプの光を受ける。指先は駒へ
  };

  const mode0 = world.mode;
  world.mode = (m) => { mode0(m); group.visible = m === "map"; picking = null; choice.visible = false; if (m !== "map") { st = null; hop = null; clear(); } };
})(globalThis.BL = globalThis.BL || {});
