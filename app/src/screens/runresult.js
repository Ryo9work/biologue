(function (BL) {
  BL.screens = BL.screens || {};
  const el = BL.screens.el;

  BL.screens.runresult = function (root, nav) {
    const run = nav.run, text = BL.run.log(run);
    root.innerHTML = "";
    const c = el("div", "center"); root.appendChild(c);
    const big = el("div", "big", run.outcome === "完走" ? "Act1クリア" : run.outcome); c.appendChild(big);
    // パック入手の演出（2026-11-12 遼）：黒いパックが出て、期待させる音で溜める→パックの姿に変わる。レアパックは金色に光る。最後に「入手！」
    const prow = el("div", "packrow"); c.appendChild(prow);
    const packs = run.packs.map((k) => { const p = BL.screens.packEl(k); p.classList.add("dark"); prow.appendChild(p); return p; });
    const got = el("div", "sub gotpack", ""); c.appendChild(got);
    BL.sfx.play("charge");
    setTimeout(() => {
      packs.forEach((p) => p.classList.replace("dark", "shown"));
      BL.sfx.play(run.packs.includes("rare") ? "rarereveal" : "reveal");
      got.textContent = `${run.packs.map((k) => BL.run.PACK[k]).join("と")}を入手！（ホームの「パック」で開けられる）`;
      if (run.cardLost.length) { // カードロスト：失った持ち込みカードを暗く並べる
        const lr = el("div", "hand deckrow lostrow");
        run.cardLost.forEach((id) => lr.appendChild(BL.screens.withRar(BL.data, BL.screens.cardEl(BL.data, id, "off"), id)));
        got.after(el("div", "sub", `持ち込んだカードを${run.cardLost.length}枚失った`), lr);
      } else got.after(el("div", "sub", run.outcome === "完走" ? "完走したので、カードは失わなかった" : "最初の戦闘までに諦めたので、カードは失わなかった"));
      if (run.drop) { // ボスのドロップ：カードをそのまま見せる（レアの枠つき）
        got.after(el("div", "sub", `${BL.data.cards[run.drop].n}がついてきた！（所持カードに追加）`), BL.screens.withRar(BL.data, BL.screens.cardEl(BL.data, run.drop), run.drop));
      }
    }, 2200);
    const ta = el("textarea"); ta.readOnly = true; ta.value = text; ta.rows = 22; ta.className = "logbox";
    const msg = el("p", "", "");
    const cp = el("button", "", "ログをコピー");
    cp.onclick = () => BL.screens.copy(text, msg, ta);
    const home = el("button", "primary", "ホームへ"); home.onclick = nav.home;
    const row = el("div", "btnrow"); row.append(cp, home);
    c.append(row, msg, ta);
    // スマホは「ホームへ」が画面の外に見切れるので、パックが出た後は画面のどこを押してもホームへ（ボタン・ログ欄は除く。2026-11-13 遼）
    if (BL.phone) {
      big.after(el("div", "sub", "画面をタップするとホームへ"));
      setTimeout(() => { c.onclick = (e) => { if (!e.target.closest("button, textarea")) nav.home(); }; }, 2200);
    }
  };
})(globalThis.BL = globalThis.BL || {});
