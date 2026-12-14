(function (BL) {
  // 3D版の部屋と机（docs/spec/product-3d.md §6）。three.js r158 の1ファイル版（lib/three.min.js）。
  // 座標：机の天板の上面の中央が原点、1単位＝1m、上が+Y、プレイヤー側が+Z。
  // 物の大きさと位置は BGA 03 の寸法表（Figma 1625:133、cm、天板の左手前が原点）を at() で換算して置く。M1 は仮の箱（ワイヤーフレーム）
  const W = THREE;
  const canvas = document.getElementById("world");
  const renderer = new W.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); // 基準スマホで約60fps（2026-12-09 遼の実機確認）
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = W.PCFSoftShadowMap;
  const scene = new W.Scene();
  scene.background = new W.Color(0x1c1812);
  scene.fog = new W.Fog(0x1c1812, 2.2, 6);
  const camera = new W.PerspectiveCamera(43, 1, 0.01, 20);

  const at = (X, Z, Y = 0) => new W.Vector3((X - 80) / 100, Y / 100, (43 - Z) / 100);
  const rot = (deg) => -deg * Math.PI / 180; // BGA は上から見て時計回り。three は反時計回り

  // ---- 明かり：部屋は暖かい薄暗さ（BGA M2 ホーム見本 1705:8367）、ランプが見ている所を照らす
  scene.add(new W.AmbientLight(0x8a7458, 3.2));
  const LAMP_I = 5;
  const lamp = new W.SpotLight(0xffc58a, LAMP_I, 3.5, 0.75, 1, 0.5);
  lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024);
  scene.add(lamp, lamp.target);
  const rim = new W.DirectionalLight(0x6f8fb0, 0.4); rim.position.set(1, 2, -3); scene.add(rim);

  // ---- 仮の形を作る道具。輪郭線を付けて、形と位置が読めるようにする
  const mat = (color, o) => new W.MeshStandardMaterial(Object.assign({ color, roughness: 0.8 }, o));
  const EDGE = new W.LineBasicMaterial({ color: 0x9a8f7c, transparent: true, opacity: 0.35 });
  function mesh(geo, material, edges) {
    const m = new W.Mesh(geo, material); m.castShadow = m.receiveShadow = true;
    if (edges !== false) m.add(new W.LineSegments(new W.EdgesGeometry(geo, 30), EDGE));
    return m;
  }
  // w×d×h（cm、寸法表と同じ並び）の箱を、底面が y=bottom（cm）になるように置く
  function box(w, d, h, material, bottom = 0) {
    const m = mesh(new W.BoxGeometry(w / 100, h / 100, d / 100), material);
    m.position.y = (bottom + h / 2) / 100; return m;
  }
  // 紙・カードなどの薄い物（表の絵を上に向ける）
  function sheet(w, d, map, color) {
    const m = new W.Mesh(new W.PlaneGeometry(w / 100, d / 100), mat(color || 0xffffff, { map, roughness: 0.7 }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.001; m.receiveShadow = true; return m;
  }
  function put(obj, X, Z, deg = 0) { const g = new W.Group(); g.add(obj); g.position.copy(at(X, Z)); g.rotation.y = rot(deg); return g; }
  function canvasTex(w, h, draw) {
    const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
    const t = new W.CanvasTexture(c); t.colorSpace = W.SRGBColorSpace; return t;
  }
  const load = (src) => { const t = new W.TextureLoader().load(src, () => wake()); t.colorSpace = W.SRGBColorSpace; return t; };

  // ---- 部屋と机（天板 160×86×4、上面は床から74）
  const wood = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = "#3b2616"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      g.strokeStyle = `rgba(${20 + Math.random() * 30},${10 + Math.random() * 15},5,${0.25 + Math.random() * 0.3})`;
      g.lineWidth = 1 + Math.random() * 2;
      const y = Math.random() * h; g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x / 60 + i) * 4);
      g.stroke();
    }
  });
  const desk = new W.Group(); scene.add(desk);
  desk.add(box(160, 86, 4, mat(0xffffff, { map: wood }), -4));
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    const leg = box(5, 5, 70, mat(0x2a1a0e), -74); leg.position.x = sx * 0.75; leg.position.z = sz * 0.38; desk.add(leg);
  });
  const floor = new W.Mesh(new W.PlaneGeometry(10, 10), mat(0x0c0c0e)); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.74; floor.receiveShadow = true; scene.add(floor);

  // 生物学者：板に描いた影（2D）。顔は影で読めず、眼鏡だけがかすかに光る
  const figure = new W.Mesh(new W.PlaneGeometry(1.0, 2.0), new W.MeshBasicMaterial({ transparent: true, alphaTest: 0.02, fog: false,
    map: canvasTex(512, 1024, (g) => {
      const body = new Path2D();
      body.ellipse(256, 150, 62, 78, 0, 0, Math.PI * 2);
      body.moveTo(226, 215); body.lineTo(286, 215); body.lineTo(300, 260);
      body.bezierCurveTo(420, 270, 430, 300, 440, 420);
      body.lineTo(455, 700); body.lineTo(410, 705); body.lineTo(395, 470);
      body.lineTo(385, 1010); body.lineTo(127, 1010); body.lineTo(117, 470);
      body.lineTo(102, 705); body.lineTo(57, 700); body.lineTo(72, 420);
      body.bezierCurveTo(82, 300, 92, 270, 212, 260); body.closePath();
      g.fillStyle = "#08080a"; g.fill(body);
      g.save(); g.clip(body);
      const rg = g.createLinearGradient(380, 0, 470, 0);
      rg.addColorStop(0, "rgba(110,140,170,0)"); rg.addColorStop(1, "rgba(110,140,170,0.45)");
      g.fillStyle = rg; g.fillRect(380, 200, 100, 820); g.restore();
      g.fillStyle = "rgba(200,220,240,0.55)";
      g.beginPath(); g.ellipse(232, 150, 9, 3, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(282, 150, 9, 3, 0, 0, Math.PI * 2); g.fill();
    }) }));
  figure.position.set(-0.05, -0.45, -1.15); scene.add(figure); // 机の向こうに座った高さ（頭が画面の上端近く。BGA M2 ホーム見本）
  const wall = new W.Mesh(new W.PlaneGeometry(4, 3), new W.MeshBasicMaterial({ fog: false, map: canvasTex(256, 256, (g) => {
    const rg = g.createRadialGradient(128, 110, 5, 128, 120, 130);
    rg.addColorStop(0, "#716550"); rg.addColorStop(0.55, "#4a4034"); rg.addColorStop(1, "#1c1812");
    g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
  }) }));
  wall.position.set(0, 0.6, -2.4); scene.add(wall);

  // ---- 机の上の物（BGA 03）。group ごとに、どの場面で見せるかを分ける
  const groups = { common: new W.Group(), home: new W.Group(), battle: new W.Group() };
  Object.values(groups).forEach((g) => scene.add(g));

  // テラリウム 外寸42×29×34（ガラスはコード）、中身38×26×20
  const terr = new W.Group(), terrFrame = new W.Group(), terrIn = new W.Group(); terr.add(terrFrame, terrIn); // 木枠・台と中身は別々に差し替える（§6.2）
  terrFrame.add(box(42, 29, 2, mat(0x3a2414)));
  const glass = new W.Mesh(new W.BoxGeometry(0.42, 0.32, 0.29), mat(0xbfe0ff, { transparent: true, opacity: 0.12, roughness: 0.05, depthWrite: false }));
  glass.position.y = 0.18; terr.add(glass);
  glass.add(new W.LineSegments(new W.EdgesGeometry(glass.geometry), new W.LineBasicMaterial({ color: 0x9fb8c8, transparent: true, opacity: 0.5 })));
  terrIn.add(box(38, 26, 6, mat(0x2b1d12, { roughness: 1 }), 2));
  const leaf = mat(0x3f7a3a, { roughness: 0.7 }), moss = mat(0x5c8a2e, { roughness: 1 });
  for (let i = 0; i < 7; i++) {
    const h = 0.06 + ((i * 37) % 10) / 100;
    const p = mesh(new W.ConeGeometry(0.014, h, 6), leaf, false); p.position.set(-0.16 + i * 0.05, 0.08 + h / 2, ((i * 53) % 14 - 7) / 100); terrIn.add(p);
  }
  for (let i = 0; i < 6; i++) {
    const m = mesh(new W.SphereGeometry(0.028, 10, 8), moss, false); m.scale.y = 0.5; m.position.set(-0.15 + i * 0.06, 0.085, ((i * 29) % 16 - 8) / 100); terrIn.add(m);
  }
  const stone = mesh(new W.DodecahedronGeometry(0.03), mat(0x777066, { roughness: 0.9 }), false); stone.position.set(0.08, 0.1, 0.03); terrIn.add(stone);
  const terrPos = put(terr, 128, 65, -12); groups.common.add(terrPos);

  // ランプ 台18×16・高さ42・笠22。光は笠の中から
  const metal = mat(0x222222, { metalness: 0.6, roughness: 0.4 });
  const lampBody = new W.Group();
  const base = mesh(new W.CylinderGeometry(0.085, 0.09, 0.02, 24), metal); base.scale.z = 16 / 18; base.position.y = 0.01; lampBody.add(base);
  const pole = mesh(new W.CylinderGeometry(0.008, 0.008, 0.4, 8), metal, false); pole.position.y = 0.21; pole.rotation.z = -0.25; lampBody.add(pole);
  const shade = mesh(new W.ConeGeometry(0.11, 0.12, 24, 1, true), mat(0x2a2a20, { side: W.DoubleSide })); shade.position.set(0.08, 0.36, 0.02); shade.rotation.z = -0.6; lampBody.add(shade);
  const bulb = new W.Mesh(new W.SphereGeometry(0.02, 12, 8), new W.MeshBasicMaterial({ color: 0xffe2b0 })); bulb.position.set(0.1, 0.33, 0.02); lampBody.add(bulb);
  const lampPos = put(lampBody, 21, 68); groups.common.add(lampPos);
  lamp.position.copy(lampPos.position).add(new W.Vector3(0.1, 0.33, 0.02));
  lamp.target.position.set(0, 0, 0.17);

  // コイン 直径2.4×厚さ0.2。表は遼が採用済みの銀貨（生命樹メダリオン）を製品版でも使う。絵は上の面だけ、縁は銀色
  const coinMat = mat(0xb8b8b0, { metalness: 0.7, roughness: 0.35 });
  const coinFace = mat(0xffffff, { map: load("assets/coins/coin-front.png"), metalness: 0.4, roughness: 0.45 });
  const coin = () => { const c = mesh(new W.CylinderGeometry(0.012, 0.012, 0.002, 24), [coinMat, coinFace, coinMat], false); c.position.y = 0.001; return c; };

  // ホーム（BGA M2 ホーム見本 1705:8367 の並び）：手前に 図鑑・デッキケース・地図・パック・コイン・道具トレイ、奥に ランプとテラリウム。
  // 地図 48×35、図鑑 22×29×3、パック 9×13×0.7 は寸法表。デッキケースと道具トレイは寸法表に無いので見本から測った仮の大きさ
  const mapTex = canvasTex(256, 187, (g, w, h) => {
    g.fillStyle = "#d9c9a0"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#6b5a3a"; g.lineWidth = 3; g.setLineDash([8, 6]);
    [-50, 0, 50].forEach((dx) => { g.beginPath(); g.moveTo(w / 2, h - 14); g.quadraticCurveTo(w / 2 + dx * 1.6, h / 2, w / 2, 14); g.stroke(); });
  });
  const mapObj = sheet(48, 35, mapTex); mapObj.userData.act = "地図";
  groups.home.add(put(mapObj, 81, 39, -4));
  // 図鑑：表紙の絵（ブランド素材）を上の面に。箱の面の並びは +x,−x,+y(上),−y,+z,−z
  const green = mat(0x343b2b, { roughness: 0.6 });
  const book = new W.Group(); book.add(box(22, 29, 3, [green, green, mat(0xffffff, { map: load("assets/brand/book-cover.png"), roughness: 0.6 }), green, mat(0xe8dcc0), green]));
  book.userData.act = "図鑑"; groups.home.add(put(book, 24, 36, -3));
  groups.home.add(put(box(15, 10, 4, mat(0x734b33, { roughness: 0.6 })), 49, 32)); // デッキケース（押す先は未決）
  const pack = box(9, 13, 0.7, mat(0xe3d2ac)); pack.userData.act = "パック"; groups.home.add(put(pack, 112, 28, 6));
  groups.home.add(put(coin(), 118, 17), put(coin(), 121, 18), put(coin(), 119, 15));
  // コインの山（§9.2）：持っている枚数だけ積む。1つの山は10枚まで、それ以上は隣に次の山。全部で1つの InstancedMesh（描画3回）
  const COIN_GEO = new W.CylinderGeometry(0.012, 0.012, 0.002, 24);
  function coinStacks(n) {
    const g = new W.Group(), shown = Math.min(n, 100), im = new W.InstancedMesh(COIN_GEO, [coinMat, coinFace, coinMat], Math.max(1, shown)); // ponytail: 100枚より多くは積まない（数は札で読む）
    im.castShadow = im.receiveShadow = true; im.count = shown;
    const m = new W.Matrix4(), q = new W.Quaternion(), one = new W.Vector3(1, 1, 1);
    for (let i = 0; i < shown; i++) {
      const pile = Math.floor(i / 10), k = i % 10; // 山は左へ並べ、手前・奥に少しずらす
      q.setFromAxisAngle(new W.Vector3(0, 1, 0), i * 1.7);
      m.compose(new W.Vector3(-pile * 0.027 + Math.sin(i * 3.1) * 0.0007, 0.001 + k * 0.0021, (pile % 2) * 0.008 + Math.cos(i * 2.3) * 0.0007), q, one);
      im.setMatrixAt(i, m);
    }
    g.add(im); g.userData.coins = n; return g;
  }
  groups.home.add(put(box(17, 11, 1.5, mat(0x4a3324)), 136, 27, 5)); // 道具トレイ（中の道具は後で）

  // 戦闘：机の手前中央に盤（画面の部品）を寝かせる。ベルは3Dの仮の形（§6.3）で、押すのは盤の上のボタン
  const MAT = { center: at(80, 25), width: 0.64, pitch: 60 }; // 盤の幅（m）。舞台の横幅をこの幅に当てる。pitch：見下ろす角度（°）
  const MAP_PITCH = 55; // ランの地図は少し寝かせて、台と林床の小物の高さが見えるように（§9.4「斜め上から」）
  let pan = 0; // 地図で奥へ見渡した量（m）。ほかの場面では0
  const bell = new W.Group();
  bell.add(mesh(new W.CylinderGeometry(0.045, 0.05, 0.012, 24), mat(0x3a2a1a)));
  const dome = mesh(new W.SphereGeometry(0.035, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xc9a227, { metalness: 0.7, roughness: 0.3 }));
  dome.position.y = 0.012; bell.add(dome);
  const knob = mesh(new W.CylinderGeometry(0.004, 0.004, 0.02, 8), mat(0xc9a227, { metalness: 0.7 }), false); knob.position.y = 0.055; bell.add(knob);
  groups.battle.add(bell);

  // ---- 3D素材の差し替え口（§6.2）：assets/3d/<名前>.glb を置くと、その部品の仮の形と入れ替わる。無い部品は仮の形のまま。
  // 生成した素材は縮尺・原点がずれやすいので、寸法表の一番長い辺に合わせて縮め、底面の中心を置き場所に合わせ直す
  // ponytail: ランプの光の位置は仮の笠のまま。本物のランプが入ったら笠に合わせて lamp.position を直す
  const PARTS = { // 名前: [仮の形の入れ物, 一番長い辺 cm, 底の高さ cm, 三角形の上限]
    desk: [desk, 160, -74, 2000], terrarium_frame: [terrFrame, 42, 0, 2000], terrarium_inside: [terrIn, 38, 2, 15000],
    lamp: [lampBody, 42, 0, 5000], book: [book, 29, 0, 3000], bell: [bell, 9, 0, 2000]
  };
  function useGlb(loader) {
    Object.entries(PARTS).forEach(([name, [holder, longest, bottom, limit]]) => loader.load(`assets/3d/${name}.glb`, ({ scene: m }) => {
      const b = new W.Box3().setFromObject(m), size = b.getSize(new W.Vector3()), k = longest / 100 / Math.max(size.x, size.y, size.z);
      m.scale.setScalar(k);
      m.position.set(-(b.min.x + b.max.x) / 2 * k, bottom / 100 - b.min.y * k, -(b.min.z + b.max.z) / 2 * k);
      let tris = 0;
      m.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; tris += (o.geometry.index || o.geometry.attributes.position).count / 3; } });
      if (tris > limit) console.warn(`${name}.glb：三角形 ${tris}（上限 ${limit}、product-3d.md §6.2）`);
      holder.clear(); holder.add(m); wake();
    }, undefined, (e) => { if (!(e.response && e.response.status === 404)) console.warn(`${name}.glb を読めません`, e); })); // 置いていない部品は黙って仮の形のまま
  }
  // GLTFLoader は ES module なので後から読む（'three' の向け先は 3d.html の importmap）。読めない時（file:// など）は全部仮の形のまま
  import(new URL("lib/jsm/loaders/GLTFLoader.js", document.baseURI).href).then((x) => useGlb(new x.GLTFLoader()), (e) => console.warn("GLTFLoader を読めません", e));

  // ---- カメラ（§6.1）
  // 椅子を少し引いて座り、17°見下ろす。机の奥の縁が画面の中ほど、手前の縁が下端に来る（BGA M2 ホーム見本の机の縁から逆算）
  const SEAT = { pos: at(80, -78, 48), yaw: 0, pitch: rot(17) };
  const H_FOV = 65; // ホームの横の画角（基準スマホで縦32°）
  const view = { pos: SEAT.pos.clone(), yaw: 0, pitch: SEAT.pitch }, goal = { pos: SEAT.pos.clone(), yaw: 0, pitch: SEAT.pitch };
  let mode = "flat", gazing = false;
  const vfov = (h) => Math.min(75, 2 * Math.atan(Math.tan(h * Math.PI / 360) / camera.aspect) * 180 / Math.PI);
  const app = document.getElementById("app");
  const stage = () => { const s = parseFloat(app.style.getPropertyValue("--s")) || 1; return { s, w: app.offsetWidth, h: app.offsetHeight }; };

  // 机の上を斜めに見下ろすカメラ（戦闘・実験机）。盤の四隅が舞台の内側に収まる一番近い距離に置く
  function overlook(pitchDeg, fov) {
    const p = pitchDeg * Math.PI / 180, st = stage(), half = MAT.width / 2, depth = MAT.width * st.h / st.w / 2;
    camera.fov = fov; camera.updateProjectionMatrix();
    const lim = Math.min(1, st.w * st.s / innerWidth) * 0.98, c = MAT.center;
    const corners = [[-half, -depth], [half, -depth], [-half, depth], [half, depth]].map(([x, z]) => new W.Vector3(c.x + x, 0, c.z + z));
    for (let d = 0.2; d < 3; d += 0.005) {
      camera.position.set(c.x, c.y + Math.sin(p) * d, c.z + Math.cos(p) * d);
      camera.rotation.set(-p, 0, 0, "YXZ"); camera.updateMatrixWorld();
      if (corners.every((v) => { const q = v.clone().project(camera); return Math.abs(q.x) <= lim && Math.abs(q.y) <= 0.98; })) break;
    }
  }

  // 画面の部品（HTML）を3Dの机の面にぴったり重ねる変形（§6.3）。three の CSS3DRenderer と同じ計算を1つの matrix3d にまとめた。
  // 部品は舞台と同じ大きさで舞台の中央に置き、親に perspective（--F）を付ける。舞台の1pxは机の上で MAT.width / 舞台の幅 m
  const FY = new W.Matrix4().makeScale(1, -1, 1);
  function layMat() {
    const st = stage(), f = camera.projectionMatrix.elements[5] * innerHeight / st.s / 2, k = MAT.width / st.w;
    const obj = new W.Matrix4().compose(MAT.center.clone().setY(0.001), new W.Quaternion().setFromEuler(new W.Euler(-Math.PI / 2, 0, 0)), new W.Vector3(k, k, k));
    const m = new W.Matrix4().makeTranslation(0, 0, f).multiply(FY).multiply(camera.matrixWorldInverse).multiply(obj).multiply(FY);
    app.style.setProperty("--F", f + "px");
    app.style.setProperty("--mat3d", `matrix3d(${m.elements.map((v) => +v.toFixed(8)).join(",")})`);
  }
  // 机に貼った画面の部品の中心 → 机の上の点。舞台と同じ大きさで机に貼った物（.mat・#app の直下）の中での位置から出す
  function layerPt(el, dx = 0, dy = 0) {
    let x = el.offsetWidth / 2 + dx, y = el.offsetHeight / 2 + dy;
    for (let b = el; b && b !== app && !b.classList.contains("mat"); b = b.offsetParent) { x += b.offsetLeft; y += b.offsetTop; }
    return onMat(x, y);
  }
  // 盤の上の点（舞台の px）→ 机の上の点
  function onMat(x, y) { const st = stage(), k = MAT.width / st.w; return MAT.center.clone().add(new W.Vector3((x - st.w / 2) * k, 0, (y - st.h / 2) * k)); }
  // ベルの3Dを、盤の上のベルのボタンの中央に置く
  function placeBell() {
    let b = app.querySelector(".mat .bell"); if (!b) return;
    let x = b.offsetWidth / 2, y = b.offsetHeight / 2;
    for (; b && !b.classList.contains("mat"); b = b.offsetParent) { x += b.offsetLeft; y += b.offsetTop; }
    bell.position.copy(onMat(x, y)); wake();
  }

  // 机の上の1点に寄って見る（§9.2 コインの山を数える）。寄っている間も盤（HTML）を机に貼り直すので、文字や押す場所もいっしょに寄る。
  // もう一度押すか、どこかを押すと戻る（その1回の押しは他に使わない）
  const seat = { pos: new W.Vector3(), quat: new W.Quaternion() }, zoom = { to: null, k: 0, goal: 0 };
  function zoomPose() {
    if (!zoom.to) return;
    const e = 1 - Math.pow(1 - zoom.k, 3), near = zoom.to.clone().add(new W.Vector3(0, 0.13, 0.09));
    camera.position.lerpVectors(seat.pos, near, e);
    const look = new W.Matrix4().lookAt(near, zoom.to, new W.Vector3(0, 1, 0)), q = new W.Quaternion().setFromRotationMatrix(look);
    camera.quaternion.slerpQuaternions(seat.quat, q, e); camera.updateMatrixWorld();
  }
  function zoomAt(p) {
    if (p) { zoom.to = p.clone(); zoom.goal = 1; } else zoom.goal = 0;
    wake(1200);
  }
  document.addEventListener("click", (e) => { if (zoom.goal) { e.stopPropagation(); e.preventDefault(); zoomAt(null); } }, true);

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    canvas.style.width = innerWidth + "px"; canvas.style.height = innerHeight + "px";
    camera.aspect = innerWidth / innerHeight;
    setCamera(); wake();
  }
  function setCamera() {
    // 戦闘も実験机も、手前中央の約64cmに盤を当てる。机全体（160cm）に当てる案はスマホで札が読めない大きさになった（2026-12-09 実測）
    if (mode === "battle" || mode === "desk" || mode === "pack" || mode === "bring" || mode === "map") { // パック開封（pack3d.js）・持ち込み・ランの地図も同じ見下ろし
      overlook(mode === "map" ? MAP_PITCH : MAT.pitch, 30);
      camera.position.z -= pan; camera.updateMatrixWorld(); // 地図：盤に沿って奥へ見渡す（map3d.js）
      seat.pos.copy(camera.position); seat.quat.copy(camera.quaternion); zoomPose(); layMat(); return;
    }
    camera.fov = vfov(H_FOV); camera.updateProjectionMatrix();
  }
  addEventListener("resize", () => requestAnimationFrame(resize)); // main.js が舞台の倍率を入れた後に計算する

  // ---- 場面の切り替え。ホームだけ毎フレーム描き（ランプのゆらぎ・見渡し）、ほかは変わった時だけ描く（電池と発熱のため）
  let until = 0; // この時刻までは描き続ける
  function wake(ms = 300) { until = Math.max(until, performance.now() + ms); renderer.setAnimationLoop(loop); }
  function setMode(m) {
    mode = m; gazing = false; zoom.to = null; zoom.k = zoom.goal = 0; pan = 0;
    groups.home.visible = m === "home" || m === "flat";
    groups.battle.visible = m === "battle";
    document.body.dataset.world = m;
    if (m === "home" || m === "flat") { view.pos.copy(SEAT.pos); view.yaw = goal.yaw = 0; view.pitch = goal.pitch = SEAT.pitch; goal.pos.copy(SEAT.pos); }
    setCamera(); backBtn.hidden = true;
    if (m === "battle") requestAnimationFrame(placeBell);
    wake();
  }

  // ---- ホームの操作：何もない所をなぞると見渡す。物を押すと、その物の動き（screens3d.js が受ける）
  const ray = new W.Raycaster(), ndc = new W.Vector2();
  function hit(e, objs) { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); return ray.intersectObjects(objs, true).find((i) => i.object.isMesh); } // 輪郭線は当たり判定が太い（既定1m）ので面だけを見る
  const lookAt = (from, to) => { const d = to.clone().sub(from); return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) }; };
  const terrCenter = () => terrPos.position.clone().add(new W.Vector3(0, 0.12, 0));
  const backBtn = document.createElement("button"); backBtn.id = "wback"; backBtn.type = "button"; backBtn.textContent = "机に戻る"; backBtn.hidden = true; document.body.appendChild(backBtn);
  backBtn.onclick = () => { gazing = false; goal.pos.copy(SEAT.pos); goal.yaw = 0; goal.pitch = SEAT.pitch; backBtn.hidden = true; };
  function gazeTerrarium() {
    gazing = true; const c = terrCenter();
    goal.pos.set(c.x - 0.12, 0.26, c.z + 0.34); Object.assign(goal, lookAt(goal.pos, c)); backBtn.hidden = false;
  }
  // ホームで机の1点へ寄って見る（§9.3 地図の選択、map3d.js）。引数なしで席に戻る
  function look(pos, to) { gazing = false; backBtn.hidden = true; goal.pos.copy(pos || SEAT.pos); Object.assign(goal, pos ? lookAt(pos, to) : { yaw: 0, pitch: SEAT.pitch }); }
  let drag = null;
  canvas.addEventListener("pointerdown", (e) => { if (mode !== "home") return; drag = { x: e.clientX, y: e.clientY, moved: false, yaw: goal.yaw, pitch: goal.pitch }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 6) drag.moved = true;
    if (!drag.moved) return;
    const k = 2.2 / Math.min(innerWidth, innerHeight), base = gazing ? lookAt(goal.pos, terrCenter()) : SEAT, lim = gazing ? 0.35 : 0.75;
    goal.yaw = W.MathUtils.clamp(drag.yaw + dx * k, base.yaw - lim, base.yaw + lim);
    goal.pitch = W.MathUtils.clamp(drag.pitch + dy * k, -1.2, 0.35);
  });
  canvas.addEventListener("pointerup", (e) => {
    const moved = drag && drag.moved; drag = null;
    if (moved || mode !== "home") return;
    const h = hit(e, [groups.home, groups.common]);
    let o = h && h.object; while (o && !o.userData.act) o = o.parent;
    if (o) return world.onAct && world.onAct(o.userData.act);
    if (!gazing && h && terrPos.getObjectById(h.object.id)) gazeTerrarium();
  });

  // ---- 毎フレーム
  const CENTER = new W.Vector2(0, -0.45), DESK = new W.Plane(new W.Vector3(0, 1, 0), 0), gazePt = new W.Vector3(), clock = new W.Clock();
  function loop() {
    const dt = Math.min(clock.getDelta(), 0.1), t = clock.elapsedTime, f = 1 - Math.pow(0.002, dt);
    if (mode === "home") {
      view.pos.lerp(goal.pos, f); view.yaw += (goal.yaw - view.yaw) * f; view.pitch += (goal.pitch - view.pitch) * f;
      camera.position.copy(view.pos); camera.position.y += Math.sin(t * 1.3) * 0.002; // 座った体のわずかな揺れ
      camera.rotation.set(view.pitch, view.yaw, 0, "YXZ");
      // ランプは見ている所（画面のやや下が当たる机の上）を追って照らす
      ray.setFromCamera(CENTER, camera);
      if (ray.ray.intersectPlane(DESK, gazePt)) { gazePt.x = W.MathUtils.clamp(gazePt.x, -0.7, 0.7); gazePt.z = W.MathUtils.clamp(gazePt.z, -0.4, 0.4); lamp.target.position.lerp(gazePt, f * 0.6); }
      lamp.intensity = LAMP_I + Math.sin(t * 17) * 0.08 + Math.sin(t * 5.3) * 0.1;
      if (world.onFrame) world.onFrame();
    } else if (mode === "flat") {
      camera.position.copy(SEAT.pos); camera.rotation.set(SEAT.pitch, 0, 0, "YXZ"); lamp.target.position.set(0, 0, 0.17); lamp.intensity = LAMP_I;
    } else {
      lamp.target.position.copy(MAT.center); lamp.target.position.z -= pan; lamp.intensity = LAMP_I; if (world.onTick) world.onTick(dt); // 戦闘の秤の針・道具の動き（battle3d.js）
      if (zoom.to && zoom.k !== zoom.goal) {
        zoom.k = Math.abs(zoom.goal - zoom.k) < 0.01 ? zoom.goal : zoom.k + (zoom.goal - zoom.k) * (1 - Math.pow(0.004, dt));
        camera.position.copy(seat.pos); camera.quaternion.copy(seat.quat); zoomPose(); layMat(); wake(100);
        if (!zoom.k) zoom.to = null;
      }
    }
    figure.rotation.y = Math.atan2(camera.position.x - figure.position.x, camera.position.z - figure.position.z);
    renderer.render(scene, camera);
    if (mode !== "home" && performance.now() > until) renderer.setAnimationLoop(null);
  }

  // 3Dの物の画面上の位置（舞台の px）。ホームの物の名札に使う。横は物の中心の真下、縦は机の手前の縁に近い一列（Z=TAG_Z cm）にそろえる
  const tmp = new W.Vector3(), row = new W.Vector3(), TAG_Z = 7;
  function screenOf(obj) {
    new W.Box3().setFromObject(obj).getCenter(tmp); row.set(tmp.x, 0, at(0, TAG_Z).z).project(camera); tmp.project(camera);
    const st = stage(), a = app.getBoundingClientRect();
    return { x: ((tmp.x + 1) / 2 * innerWidth - a.left) / st.s, y: ((1 - row.y) / 2 * innerHeight - a.top) / st.s, on: tmp.z < 1 };
  }
  const acts = {}; [mapObj, book, pack].forEach((o) => { acts[o.userData.act] = o; });

  const world = BL.world = { mode: setMode, wake, screenOf, acts, placeBell, look, onAct: null, onFrame: null, onTick: null,
    // 戦闘の机の物（battle3d.js）が使う道具。px は盤（.mat）の上の舞台の px
    kit: { mesh, mat, canvasTex, load, onMat, layerPt, coinStacks, zoomAt, group: groups.battle, mPerPx: () => MAT.width / stage().w, pitch: MAT.pitch, mapPitch: MAP_PITCH, scene, camera,
      stage, pan: (v) => { if (v !== undefined && v !== pan) { pan = v; setCamera(); wake(); } return pan; } },
    // 確かめ用（ブラウザのコンソールから）
    _: { scene, camera, renderer, groups, get mode() { return mode; } } };
  resize(); setMode("flat");
})(globalThis.BL = globalThis.BL || {});
