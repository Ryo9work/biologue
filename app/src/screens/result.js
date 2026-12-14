(function (BL) {
  BL.screens = BL.screens || {};
  BL.screens.result = function (root, nav, s) {
    const r = s.result;
    const verdict = BL.run.verdict(r);
    BL.sfx.play(r.win === true ? "win" : r.win === false ? "lose" : "page");
    root.innerHTML = `<div class="center">
      <div class="big">${verdict}</div>
      <p>${r.reason}</p>
      <div class="panel" style="display:inline-block;text-align:left;min-width:260px">
        <div class="stat-row"><span>決着ターン</span><b>${s.turn}</b></div>
        <div class="stat-row"><span>与ダメージ累計</span><b>${s.dealt}</b></div>
        <div class="stat-row"><span>被ダメージ累計</span><b>${s.taken}</b></div>
        <div class="stat-row"><span>生命（自分 / 敵）</span><b>${s.pLife} / ${s.eLife}</b></div>
      </div><div><button class="primary" id="back">${r.win === false ? "ランの結果へ" : "次へ"}</button></div></div>`;
    // 勝った戦闘でもらえる銀貨を見せる（足すのは BL.run.recordBattle）
    const got = r.win === true && nav.run && nav.run.board && nav.run.data.balance.coins[BL.run.node(nav.run).type];
    if (got) root.querySelector(".panel").after(BL.screens.coins(got));
    root.querySelector("#back").onclick = () => {
      BL.run.recordBattle(nav.run, s);
      nav.map(); // ランの終わり・中ボス報酬への振り分けは nav.map が行う
    };
  };
})(globalThis.BL = globalThis.BL || {});
