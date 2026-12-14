(function (BL) {
  // 3D版：画面が変わるたびに、奥の3D（world.js）の場面を切り替える。画面の中身・操作は2D版の画面をそのまま使う（docs/spec/product-3d.md §6.3・§6.4）
  const S = BL.screens, world = BL.world;
  // ホーム左上のロゴ（ブランドA「脈絡」を仮使用。遼の採否待ち）。差し替えはこの画像を置き換えるだけ。タイトルは別の札の絵（下）
  const LOGO = "assets/brand/logo.png";

  // タイトル（Figma 08「01 タイトル」124:296、§8.4）：9つの環境のキーアートの一枚絵に、金の縁の札を重ねる。札を押すと「始まる」音が鳴り、鳴り終わりでホームへ。
  // 机の上に置く見せ方の例外。版の番号は右下の隅（.ver）だけ残す
  const title2d = S.title;
  S.title = function (root, nav) {
    title2d.apply(this, arguments);
    const c = root.querySelector(".center"); if (!c) return;
    c.classList.add("title3d");
    // 押せる範囲は札の本体（横長の八角形、world.css の clip-path）。絵は押す場所の後ろに置き、押している間だけ沈ませる
    c.innerHTML = `<div class="plate"><button type="button" data-sfx="start" aria-label="はじめる"></button><img src="assets/brand/title-logo.png" alt="BIOLOGUE"></div><p class="hint">札を押してはじめる</p>`;
    let gone = false;
    c.querySelector(".plate button").onclick = () => { if (gone) return; gone = true; c.classList.add("go"); setTimeout(nav.home, 1000); };
  };

  // カードの絵：BGAが作り直したBASIC 28枚（590:860。materials/cards/*/finished を横400pxのwebpに縮めた写し）。2D版は今の絵のまま
  // 数字を重ねる位置は world.css（body.w3d .ov など）。裏向きのヒントで切り出す所はこの絵の座標（コスト(21,21)109角、種族の印は右上）
  S.cardSrc = (id) => `assets/cards3d/${id}.webp`;
  S.cardCrop = { cost: [21, 21, 109], tribe: [470, 28, 92], iw: 590 };

  // 机に物の無いボタン（チュートリアル・ルールブック）は、右上の「設定」の隣の「？」にまとめる（BCI 2026-12-09 仮置き。机の物に割り当てるのは3Dが揃ってから）。
  // 設定（#gear）と同じく画面の外側に置いて並びを揃え、中身はホームを描くたびにその画面のボタンへつなぎ直す
  const help = document.createElement("button"); help.id = "help3d"; help.type = "button"; help.title = "遊び方"; help.textContent = "？";
  const menu = document.createElement("div"); menu.id = "helpmenu"; menu.hidden = true;
  document.body.append(help, menu);
  help.onclick = () => { menu.hidden = !menu.hidden; };

  // ホーム：2D版のボタンを、机の上の物（地図・図鑑・パック）の名札にする。物を押しても同じボタンが押される
  const home2d = S.home;
  S.home = function (root) {
    home2d.apply(this, arguments);
    const c = root.querySelector(".center"); c.classList.add("home3d");
    const btns = {};
    c.querySelectorAll(".btnrow > button.box").forEach((b) => {
      const k = b.firstChild.textContent; btns[k] = b;
      b.classList.add(world.acts[k] ? "tag" : "side");
    });
    // 地図の札は見本どおり「ランに出る」を主にした明るい札（押した先は同じ）
    if (btns["地図"]) { btns["地図"].classList.add("run"); btns["地図"].firstChild.textContent = "ランに出る"; btns["地図"].querySelector("small")?.remove(); }
    c.insertAdjacentHTML("afterbegin", `<img class="logo3d" src="${LOGO}" alt="BIOLOGUE">`);
    menu.replaceChildren(...[...c.querySelectorAll("button.side")].map((b) => {
      const p = document.createElement("button"); p.type = "button"; p.textContent = b.firstChild.textContent;
      p.onclick = () => { menu.hidden = true; b.click(); }; return p;
    }));
    world.onAct = (k) => btns[k] && btns[k].click();
    world.onFrame = () => {
      const m = root.querySelector(".modal");
      world.pickMap(m && m.querySelector("h2")?.textContent === "地図を選ぶ" ? m : null); // 地図の選択（§9.3、map3d.js）
      if (!c.isConnected || m) return;
      Object.keys(world.acts).forEach((k) => {
        const b = btns[k]; if (!b) return;
        const p = world.screenOf(world.acts[k]);
        b.style.left = p.x + "px"; b.style.top = p.y + "px"; b.hidden = !p.on;
      });
    };
  };

  // 持ち込み（§9.6）：同じカードの山の厚み。残りの枚数（右上の「×n」）が2枚以上なら、下にカードの縁を重ねる（world.css の data-pile）
  const app = document.getElementById("app");
  new MutationObserver(() => {
    // 平面の画面（§9.9）：カードの名前とレア度は「…」で切らず、横だけ縮めて収める（中央寄せのまま）
    if (document.body.dataset.world === "flat") app.querySelectorAll(".card .name, .card .rarsm").forEach((n) => {
      n.style.cssText = ""; const s = n.scrollWidth, w = n.clientWidth;
      if (s > w) n.style.cssText = `width:${s}px;margin-left:${(w - s) / 2}px;transform:scaleX(${w / s})`;
    });
    if (document.body.dataset.world !== "bring") return;
    app.querySelectorAll(".deckrow:not(.tray) .card").forEach((d) => { d.dataset.pile = Math.min(3, +(d.querySelector(".cnt")?.textContent.slice(1)) || 0); });
  }).observe(app, { childList: true, subtree: true });

  // 場面と3Dの見せ方（§3）。ここに無い画面（ピック・結果・図鑑など）は平面で、奥の部屋は止めて暗く残す
  const MODE = { home: "home", pack: "pack", bring: "bring", map: "map", battle: "battle", tutorial: "battle", desk: "desk", deskTutorial: "desk" };
  ["title", "home", "zukan", "pack", "bring", "pick", "map", "event", "desk", "deskTutorial", "runresult", "battle", "result", "tutorial"].forEach((k) => {
    const f = S[k]; if (!f) return;
    S[k] = function () { world.nav = arguments[1]; world.mode(MODE[k] || "flat"); menu.hidden = true; return f.apply(this, arguments); }; // nav：机の物（desk3d.js）がランの持ち物を読む
  });
})(globalThis.BL = globalThis.BL || {});
