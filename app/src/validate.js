(function (BL) {
  // 手で書き換えたデータの間違いを、画面に出せる日本語の文にして返す
  BL.validate = function (data) {
    const errs = [];
    const d = data || {};
    const files = { balance: "balance", cards: "cards", effects: "cards", tribes: "cards", encounters: "enemies", map: "map", events: "events" };
    let broken = false;
    for (const k in files) {
      if (!d[k] || typeof d[k] !== "object") {
        errs.push(`data/${files[k]}.js が読み込めていません（書き方の誤りの可能性）`);
        broken = true;
      }
    }
    if (broken) return Array.from(new Set(errs));

    const { balance: b, cards, effects, encounters } = d;
    const isNum = (x) => typeof x === "number" && isFinite(x);
    const cardOk = (id) => Object.prototype.hasOwnProperty.call(cards, id);

    for (const k of ["gaugeHalf", "handStart", "draw", "maxTurns"]) {
      if (!isNum(b[k])) errs.push(`data/balance.js：${k} が数字ではありません`);
    }
    const nr = b.naturalResource;
    if (!nr) errs.push("data/balance.js：naturalResource がありません");
    else {
      if (!isNum(nr.rarePct)) errs.push("data/balance.js：naturalResource.rarePct が数字ではありません");
      if (!cardOk(nr.firstTurn)) errs.push(`data/balance.js：naturalResource.firstTurn に存在しないカード "${nr.firstTurn}" があります`);
      for (const k of ["common", "rare"]) {
        if (!Array.isArray(nr[k]) || !nr[k].length) errs.push(`data/balance.js：naturalResource.${k} が空か、並びではありません`);
        else nr[k].forEach((id) => { if (!cardOk(id)) errs.push(`data/balance.js：naturalResource.${k} に存在しないカード "${id}" があります`); });
      }
    }
    for (const k of ["bring", "bringRareMax", "packSize"]) {
      if (!isNum(b[k]) || b[k] < 0) errs.push(`data/balance.js：${k} が0以上の数字ではありません`);
    }
    if (!Array.isArray(b.startCollection) || b.startCollection.length < b.bring) errs.push(`data/balance.js：startCollection が並びでないか、持ち込み枚数（${b.bring}）より少ないです`);
    else b.startCollection.forEach((id) => { if (!cardOk(id)) errs.push(`data/balance.js：startCollection に存在しないカード "${id}" があります`); });
    const pw = b.packWeights || {};
    if (!["normal", "rare"].every((k) => pw[k] && Object.values(pw[k]).every(isNum))) errs.push("data/balance.js：packWeights は normal と rare に、レア度ごとの数字の重みを書いてください");
    if (!isNum(b.rarePackPct) || !isNum(b.starterPacks)) errs.push("data/balance.js：rarePackPct・starterPacks が数字ではありません");
    if (!Array.isArray(b.starterPack)) errs.push("data/balance.js：starterPack が並びではありません");
    else b.starterPack.forEach((id) => { if (!cardOk(id)) errs.push(`data/balance.js：starterPack に存在しないカード "${id}" があります`); });
    if (!Array.isArray(b.selectionFail) || !b.selectionFail.every(isNum)) errs.push("data/balance.js：selectionFail が数字の並びではありません");
    if (!isNum(b.costFail)) errs.push("data/balance.js：costFail が数字ではありません");
    if (!isNum(b.rerolls) || b.rerolls < 0) errs.push("data/balance.js：rerolls が0以上の数字ではありません");
    const hw = b.hintWeights || {};
    if (!Object.keys(hw).length || Object.keys(hw).some((k) => !BL.run.HINT[k] || !isNum(hw[k]))) errs.push("data/balance.js：hintWeights は cost／tribe／fx／role に数字の重みを書いてください");

    const m = d.map || {};
    for (const k of ["lanes", "bridge", "bonusInherit"]) if (!isNum(m[k])) errs.push(`data/map.js：${k} が数字ではありません`);
    if (!Array.isArray(m.pre) || !Array.isArray(m.post)) errs.push("data/map.js：pre・post が並びではありません");
    else [["first", m.first], ["mid", m.mid], ["boss", m.boss], ...m.pre.map((n, i) => [`pre の${i + 1}番目`, n]), ...m.post.map((n, i) => [`post の${i + 1}番目`, n]), ...(m.line || []).map((n, i) => [`line の${i + 1}番目`, n])].forEach(([where, n]) => {
      const at = `data/map.js：${where}のマス`;
      if (!n || !BL.run.TYPE[n.type] || n.type === "item") errs.push(`${at}の type "${n && n.type}" が正しくありません`);
      else if (BL.run.BATTLE.includes(n.type) && !encounters[n.encounter]) errs.push(`${at}に存在しない敵の出現表 "${n.encounter}" があります`);
      else if (n.type === "survival" && !(d.events.survival[n.label] || []).length) errs.push(`${at}の label "${n.label}" は data/events.js の survival にありません`);
    });

    for (const id in cards) {
      const c = cards[id];
      (c.fx || []).forEach((f) => { if (!effects[f]) errs.push(`data/cards.js：${id} のシンボル "${f}" は effects にありません`); });
      if (c.evo && !cardOk(c.evo)) errs.push(`data/cards.js：${id} の evo に存在しないカード "${c.evo}" があります`);
      if (!BL.run.RAR[c.rar]) errs.push(`data/cards.js：${id} の rar "${c.rar}" は C・U・R のどれでもありません`);
      for (const k of ["cost", "atk", "hp"]) if (!isNum(c[k])) errs.push(`data/cards.js：${id} の ${k} が数字ではありません`);
    }

    for (const eid in encounters) {
      const sch = encounters[eid].schedule || {};
      for (const turn in sch) {
        sch[turn].forEach((id) => { if (!cardOk(id)) errs.push(`data/enemies.js：${eid} の ${turn}ターン目に存在しないカード "${id}" があります`); });
      }
    }
    for (const g in d.events.survival || {}) {
      d.events.survival[g].forEach((e) => (e.cond && e.cond.tribes || []).forEach((t) => {
        if (!d.tribes[t]) errs.push(`data/events.js：生存圧「${e.name}」の種族 "${t}" は cards.js の tribes にありません`);
      }));
    }
    return errs;
  };
})(globalThis.BL = globalThis.BL || {});
