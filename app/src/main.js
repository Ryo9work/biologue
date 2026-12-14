(function (BL) {
  const root = document.getElementById("app");

  // 1600x900 の舞台をウィンドウに収まる倍率で拡縮する。
  // スマホ（指で操作し、短い辺が600px未満）は 1200x560 の舞台に切り替える。1600x900 のままだと文字が約8pxになるため（2026-11-08 遼）。
  // 配置は style.css の .phone で上書きするだけなので、画面を回して切り替わっても描き直さなくてよい。?phone を付けるとPCでもスマホ表示
  const fit = () => {
    BL.phone = /[?&]phone/.test(location.search) || (matchMedia("(pointer:coarse)").matches && Math.min(innerWidth, innerHeight) < 600);
    root.classList.toggle("phone", BL.phone); document.body.classList.toggle("phone", BL.phone);
    const [w, h] = BL.phone ? [1200, 560] : [1600, 900];
    root.style.setProperty("--s", Math.min(innerWidth / w, innerHeight / h));
  };
  addEventListener("resize", fit); fit();

  function showError(title, lines) {
    root.innerHTML = "";
    const box = document.createElement("div"); box.className = "errors";
    const h = document.createElement("b"); h.textContent = title; box.appendChild(h);
    const ul = document.createElement("ul");
    lines.forEach((t) => { const li = document.createElement("li"); li.textContent = t; ul.appendChild(li); });
    box.appendChild(ul); root.appendChild(box);
  }

  // 画面遷移。切り替えのたびにふわっと出す。例外は真っ白にせず画面に出す
  function go(fn) {
    BL.sfx.play("page");
    root.classList.remove("fade"); void root.offsetWidth; root.classList.add("fade");
    // 画面を替えた時だけふわっと出す。残すと戦闘の描き直しのたびに透けて白く光る（2026-11-07 遼）
    root.addEventListener("animationend", () => root.classList.remove("fade"), { once: true });
    try { fn(); nav.logRun(); giveup.hidden = !nav.quitTut && (!nav.run || nav.run.phase === "done"); giveup.textContent = nav.quitTut ? (BL.phone ? "やめる" : "チュートリアルをやめる") : "諦める"; } catch (e) { showError("エラーが起きました", [String(e && e.stack || e)]); }
  }
  // 効果音：ボタンとカードを押した音は画面ごとに書かず、ここでまとめて鳴らす
  addEventListener("click", (e) => {
    const b = e.target.closest("button, .card");
    if (!b || b.disabled) return;
    BL.sfx.play(b.dataset.sfx || (b.classList.contains("bell") ? "bell" : b.classList.contains("card") ? "select" : "click")); // data-sfx：そのボタン専用の音（タイトルの札など）
  }, true);
  const S = BL.screens;
  // ラン中のテラリウムのラベル（種族→キー）。カードの絵に緑の印を出すのに使う。ランの外と、戦闘のチュートリアル中は無し（実験机のチュートリアルは練習の持ち物で出す）
  BL.screens.labs = () => ((!nav.quitTut || nav.run && nav.run.tut) && nav.run && nav.run.terrs && nav.run.phase !== "done" ? BL.run.labelMap(nav.run) : {});
  const nav = {
    run: null, // 今のラン（BL.run.create の状態）。ホームへ戻ると捨てる
    save: null, // 所持カードとパック数（BL.save）。変えたら nav.store() で保存する
    store: () => BL.save.store(nav.save),
    // ラン中は画面が変わるたび・戦闘の1手ごとにログを保存する。途中で閉じても残る
    logRun: () => { if (nav.run && !nav.run.tut) BL.save.putLog(+nav.run.startedAt, BL.run.log(nav.run)); },
    title: () => go(() => S.title(root, nav)),
    home: () => { nav.run = null; go(() => S.home(root, nav)); },
    zukan: () => go(() => S.zukan(root, nav)),
    // 図鑑の「出会った」：ラン中に表向きで見たカード。新しく見た時だけ保存する。デバッグ中は数えない
    // 所持カード。デバッグモード中は全カード5枚ずつの扱いで、本当の所持（nav.save.collection）には触れない（2026-11-07 遼）
    col: () => (nav.save.debug ? Object.fromEntries(Object.keys(BL.data.cards).map((id) => [id, 5])) : nav.save.collection),
    see: (ids) => { if (nav.save.debug) return; let n = 0; ids.forEach((id) => { if (id && !nav.save.seen[id]) { nav.save.seen[id] = true; n++; } }); if (n) nav.store(); },
    // パック（2026-11-10 遼）。tut：チュートリアルの続きで、はじめのパックを開ける案内つき
    pack: (tut) => go(() => S.pack(root, nav, tut === true)),
    // はじめのパック：チュートリアルを終えるか飛ばした時に1回だけ、固定3枚のパックと通常パックをもらう
    giveStarter: () => {
      const st = nav.save; if (st.starterGiven) return;
      st.starterGiven = true; st.packs.starter++; st.packs.normal += BL.data.balance.starterPacks; nav.store();
    },
    tutorial: (kind) => { nav.run = null; go(() => (kind === "desk" ? S.deskTutorial : S.tutorial)(root, nav, kind)); }, // kind："clover"＝特殊適応、"desk"＝実験机のチュートリアル
    startRun: (line) => { nav.run = BL.run.create(BL.data, null, line); nav.run.debug = nav.save.debug; nav.run.forceAlpha = !!nav.save.forceAlpha; if (nav.run.debug) BL.run.debugStart(nav.run);
      nav.run.firstTerr = !nav.save.debug && !Object.keys(nav.save.seen).some((k) => k.startsWith("T:"));
      go(() => S.bring(root, nav)); },
    pick: () => go(() => S.pick(root, nav)),
    // 地図へ。ランが終わっていれば結果、中ボス報酬の3択が待っていればそちら
    // テラリウムとラベルが両方そろったら、貼る画面（実験机）を自動で出す。商店は地図後半のマス
    // エリートの報酬はカードの後にテラリウムの3択（phase "item"）が続くので、それも画面へ（0.3.91で地図に戻って止まっていた）
    map: () => (nav.run.phase === "done" ? nav.runresult() : nav.run.phase === "cardget" ? nav.pick() : nav.run.phase === "shop" || nav.run.phase === "item" ? go(() => S.event(root, nav))
      : nav.run.pasteDue && nav.run.phase === "map" ? nav.desk() : go(() => S.map(root, nav))),
    viewMap: () => go(() => S.map(root, nav)), // マスの中から地図を見るだけ（map.js の view）
    desk: () => { nav.run.pasteDue = false; go(() => S.desk(root, nav)); },
    // 地図で「入る」を押した後：カード獲得の3択、戦闘、非戦闘マス
    enter: () => (nav.run.phase === "cardget" ? nav.pick() : nav.run.battle ? nav.battle() : go(() => S.event(root, nav))),
    battle: () => {
      // ponytail: 入手のマス（「？」）ができるまで、デバッグ中は戦闘のたびに空いた枠を持っていない種類で埋めて試す
      if (nav.run.debug) Object.keys(BL.data.items).filter((id) => !nav.run.items.includes(id)).forEach((id) => BL.run.addItem(nav.run, id));
      go(() => S.battle(root, nav));
    },
    result: (s) => go(() => S.result(root, nav, s)),
    // ランが終わったら報酬のパックを渡す（1ランで1回だけ。完走はレアと通常、負け・諦めはどちらか1つ。BL.run.rewardPacks）
    runresult: () => {
      const run = nav.run;
      if (!run.packs) {
        run.packs = BL.run.rewardPacks(run); run.packs.forEach((k) => nav.save.packs[k]++);
        run.drop = BL.run.bossDrop(run); // ボスのドロップ（ヒグマ）は所持へ直接
        if (run.drop && !nav.save.debug) nav.save.collection[run.drop] = (nav.save.collection[run.drop] || 0) + 1;
        // 特殊適応で変わったカードは、ランの後も所持カードに残る（docs/spec/alpha.md §4。デバッグ中は本当の所持に触れない）
        if (!nav.save.debug) run.deck.concat(run.lost.map((x) => x.sp)).filter((sp) => sp.adapted).forEach((sp) => { nav.save.collection[sp.id] = (nav.save.collection[sp.id] || 0) + 1; });
        // カードロスト：持ち込んだカードを所持から減らす。0枚になっても図鑑では「出会った」で見える
        run.cardLost = BL.run.cardLoss(run);
        if (!nav.save.debug) run.cardLost.forEach((id) => { const c = nav.save.collection; c[id] = Math.max(0, (c[id] || 0) - 1); nav.save.seen[id] = true; });
        nav.store();
      }
      go(() => S.runresult(root, nav));
    }
  };

  // 諦める：確認してからランを終え、負けと同じくランの結果へ（パックももらえる）
  const giveup = document.getElementById("giveup");
  // チュートリアル中は同じ場所が「チュートリアルをやめる」になり、ホームへ戻る（所持カードやパックは変わらない。2026-11-10 遼）
  giveup.onclick = () => {
    const tut = nav.quitTut, m = S.el("div", "modal"), box = S.el("div", "box settings");
    if (tut) box.append(S.el("h2", "", "チュートリアルをやめますか？"), S.el("p", "", "ホームに戻ります。チュートリアルはホームからいつでもやり直せます"));
    else box.append(S.el("h2", "", "本当に諦めますか？"), S.el("p", "", "このランは終わります（パックを1つもらえます）。" + (!BL.data.balance.cardLoss || BL.run.safeQuit(nav.run) ? "" : `持ち込んだカードを${BL.data.balance.cardLoss}枚失います`)));
    const yes = S.el("button", "primary", tut ? "やめる" : "諦める"), no = S.el("button", "", "続ける");
    yes.onclick = () => { m.remove(); if (tut) return tut(); BL.run.giveUp(nav.run); nav.runresult(); };
    no.onclick = () => m.remove();
    m.onclick = (e) => { if (e.target === m) m.remove(); };
    box.appendChild(S.el("div", "btnrow")).append(no, yes); m.appendChild(box); root.appendChild(m);
  };
  // 左下の歯車：どの画面でも設定を開く。開いている時にもう一度押すと閉じる（「閉じる」がスクロールの下にあるため。2026-11-09 遼）
  document.getElementById("gear").onclick = () => { const o = root.querySelector(".modal > .settings"); if (o) o.parentNode.close(); else S.settings(root, nav); };
  // スマホの全画面ボタン：アドレスバーを消して広く使う。全画面中は横向きに固定する（Android の Chrome）
  const full = document.getElementById("full");
  full.hidden = !document.fullscreenEnabled;
  full.onclick = () => {
    if (document.fullscreenElement) return document.exitFullscreen();
    document.documentElement.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock("landscape").catch(() => {}), () => {});
  };
  go(() => {
    const errs = BL.validate(BL.data);
    if (errs.length) return showError("データに間違いがあります（直してから開き直してください）", errs);
    nav.save = BL.save.load(BL.data); nav.store(); // あとから配ったカードをすぐ保存に残す
    nav.title();
  });
})(globalThis.BL = globalThis.BL || {});
