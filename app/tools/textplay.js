#!/usr/bin/env node
// 文字で遊ぶ道具（BAT用。2026-11-10 遼）。画面を使わず、本物のルール（src/rules）でランを1回遊ぶ。
//   node app/tools/textplay.js new        新しいランを始める（地図はランダム。前のランは消える）
//   node app/tools/textplay.js new line   一本道の地図で始める（画面版の「一本道」）
//   node app/tools/textplay.js 3          3番を選ぶ
//   node app/tools/textplay.js            今の場面をもう一度見る
//   node app/tools/textplay.js rules      遊び方の説明
//   node app/tools/textplay.js new tutorial   チュートリアル「遊び方（戦闘）」（終わると続けて「特殊適応」へ進める）
//   node app/tools/textplay.js new adaptation-tutorial  チュートリアル「特殊適応」だけ
//   node app/tools/textplay.js new desk-tutorial  チュートリアル「実験机」（戦わずに、練習用の持ち物で机を使う）
//   node app/tools/textplay.js reset      手持ちのカードを最初（チュートリアル直後の新しいプレイヤー）に戻す
// 状態は「種（乱数のもと）＋選んだ番号の並び」だけを保存し、毎回最初から再生する。
// ルールの状態は個体を参照で持ち合うため、そのまま保存すると壊れる。再生なら本物のルールをそのまま使える
// 画面版（src/screens）で選べることは全部ここでも選べるようにする（2026-11-23 遼）。画面版に選べる操作を足したら、ここにも足す
const fs = require("node:fs"), path = require("node:path");
const BL = require("../test/load.js");
const R = BL.run, B = BL.battle, D = BL.data;
const DIR = process.env.TEXTPLAY_DIR || path.join(__dirname, "../../AI_TEAM/agents/BAT/logs");
const SAVE = path.join(DIR, "textplay-state.json");
// 手持ちのカード（画面版の nav.save.collection にあたる）。ランをまたいで残し、ランの終わりに持ち帰ったカードを足す（2026-11-24 遼・BCI：BATの008〜010）
const COL = path.join(DIR, "textplay-collection.json");
const newCol = () => { const c = {}; D.balance.startCollection.concat(D.balance.starterPack, ["B25"]).forEach((id) => (c[id] = (c[id] || 0) + 1)); return c; }; // チュートリアル後の新しいプレイヤーの手持ち。B25：特殊適応のチュートリアルでもらう四つ葉（画面版 tutorial.js の cloverGiven）
const loadCol = () => (fs.existsSync(COL) ? JSON.parse(fs.readFileSync(COL, "utf8")) : newCol());
const CMD = "node " + __filename;

const RULES = `【遊び方】
- 地図を下から上へ、17マス進む。最後のボスに勝てば完走。戦闘で負けるとそこで終わり
- 最初のマスはピック：銀貨をもらい、並んだカードを買ってこのランのデッキに足せる（買わなくてもよい。残りの銀貨は商店で使える）
- 戦闘：場は自分と敵それぞれ5レーン。自分のターンに手札からカードを出し、「ターン終了」で攻撃が始まる
- カードを出すには、コストと同じ数だけ自分の場のカードを生け贄にする（コスト0は生け贄なし）
- 毎ターン最初に、自分の場の空いたレーンへ資源のカード（雑草など）が1枚自然に生える。生け贄の元になる
- 攻撃：各カードは正面のレーンの相手を攻撃する。正面が空なら相手の本体（生命）に当たる。攻撃された側は生きていれば反撃する
- 生命ゲージ：自分と敵で合計を押し合う。本体に与えたダメージの分、相手の生命が減って自分の生命が増える。相手を0にすれば勝ち
- 出てくる敵がもういなくて敵の場も空になっても勝ち。決まったターン数で決着しなければ引き分け（先へ進める）
- 予告：次のターンにどのレーンへ敵が出るかが見える。敵がいるレーンに出る敵は、そのレーンが空くまで後ろで待つ
- シンボル：カードの特殊能力。カードの説明に書いてある
- 戦闘用アイテム（3枠）：戦闘中に自分の番で使う。1回使うとなくなる
- 実験机：地図やマスの中で開ける。ラベルをテラリウムに貼る（その種族のカード全部に効く）かカード1枚に貼る（そのカードだけに効く）・小瓶や培養液をデッキの1枚に使う（ランの間ずっと効く）
- 銀貨：ピックと、戦闘に勝つともらえる。ピックと商店で使う`;

const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const cn = (id) => D.cards[id].n;
const ROLE = { Producer: "生産者", Consumer: "消費者", Predator: "捕食者", Decomposer: "分解者" };
const fxText = (ks) => ks.map((k) => `${D.effects[k].jp}（${D.effects[k].desc}）`).join("、");
// カード1枚の説明。sp（ランの個体）を渡すと強化・継承込み。rar：画面版でレア度の枠が付く所（BL.screens.withRar）では名前の後にレア度も出す
function cardText(id, sp, rar) {
  const c = D.cards[id], s = sp ? R.stats(D, sp) : { cost: c.cost, atk: c.atk, hp: c.hp, fx: c.fx };
  const up = sp ? [sp.atk && `攻+${sp.atk}`, sp.hp && `体+${sp.hp}`, sp.cost && `コスト-${sp.cost}`, sp.inh && "継承済み", sp.clone && "複製", sp.label && `${R.itemName(D, "L:" + sp.label)}を貼ってある`].filter(Boolean) : [];
  return `${c.n}${rar ? `［${R.RAR[c.rar]}］` : ""}（コスト${s.cost} 攻${s.atk}/体${s.hp} ${D.tribes[c.t]}・${ROLE[c.role]}${up.length ? " " + up.join(" ") : ""}）` + (s.fx.length ? ` シンボル：${fxText(s.fx)}` : "");
}
const hintText = (id, kind) => {
  const c = D.cards[id];
  return kind === "cost" ? `コスト${c.cost}` : kind === "tribe" ? D.tribes[c.t] : kind === "role" ? ROLE[c.role] : c.fx.map((k) => D.effects[k].jp).join("・") || "シンボルなし";
};
// アイテム・ラベル・テラリウムの名前と説明（画面版 BL.screens.thingDesc と同じ文）
function thingDesc(key) {
  if (key.startsWith("L:")) { const k = key.slice(2); return "テラリウムかカード1枚に貼れる。" + (k === "atk" || k === "hp" ? `テラリウムなら、その種族のカード全部の${k === "atk" ? "攻撃力" : "体力"}+1。カード1枚なら、そのカードだけ+1` : `テラリウムなら、その種族のカード全部が「${D.effects[k].jp}」を持つ。カード1枚なら、そのカードだけが持つ：${D.effects[k].desc}`) + "（ランの間。貼ったらはがせない。上から貼り直すと、前のラベルは消える）"; }
  if (key.startsWith("T:")) return `${D.tribes[key.slice(2)]}のテラリウム。ラベルを貼ると、その種族のカード全部に効く`;
  return (D.items[key] || D.vials[key]).desc;
}
const thing = (key) => (key.startsWith("C:") ? cardText(key.slice(2), null, true) : `${R.itemName(D, key)}（${thingDesc(key)}）`);
const evoFrom = (to) => Object.keys(D.cards).find((id) => [D.cards[id].sacEvo, D.cards[id].killEvo, D.cards[id].poisonEvo].includes(to));

/* ---------- 再生 ---------- */
// 手を選ぶたびに、前の手の記録を消す。チュートリアルの「次へ」だけは消さない：ターンの記録を見ながら案内を読むため（2026-11-24 BATの報告：「⚡ 奇襲」の行を指す案内で、記録が消えていた）
const fresh = (g, k) => { if (!(g.tut && k === "n")) g.msg = []; };
function replay(st) {
  BL.rng = rng(st.seed);
  const g = { run: st.tut ? null : R.create(D, new Date(st.started), !!st.line), ui: { bring: [], hand: -1, sac: [], from: null, asked: false, item: -1, grab: null, desk: false, ds: null, adapt: [], pick: null }, msg: [] };
  if (st.tut) tutStart(g, st.tut);
  g.col = st.col || loadCol(); // 始めた時の手持ち。途中で手持ちの記録が変わっても（reset など）、同じ手を再生できるように。col のない記録は前の版で始めたもの
  for (const k of st.moves) { const o = options(g).find((x) => x.key === k); if (!o) throw new Error("記録の再生に失敗：" + k); fresh(g, k); o.go(); }
  return g;
}

// ランの終わり：報酬のパック・ボスのドロップ・失うカード（画面版 main.js の runresult と同じ）
function endRun(run) {
  if (run.phase !== "done" || run.packs) return;
  // 抽選は別の乱数で行う。表示のたびに呼ばれるので、本番の乱数を使うと呼んだ順で結果が変わるため
  const main = BL.rng; BL.rng = rng(run.nodeIdx * 7919 + run.records.length);
  run.packs = R.rewardPacks(run); run.drop = R.bossDrop(run); run.cardLost = R.cardLoss(run); BL.rng = main; // 失う枚数は今0（balance.cardLoss）。戻したら画面版と同じく手持ちから引く
}

/* ---------- 場面ごとの選択肢（key は保存用、label は表示用、go は実行） ---------- */
const options = (g) => (g.tut ? tutOptions(g) : playOptions(g));
function playOptions(g) {
  const run = g.run, ui = g.ui, out = [], add = (key, label, go) => out.push({ key, label, go });
  const s = run.battle;
  if (run.phase === "done") return endRun(run), out;
  // 特殊適応の窓（クローバーの召喚・継承や遺伝子注射のドクガ）：もう変わっているので、断ると元に戻す（画面版 BL.screens.adapt）
  if (ui.adapt.length) { // 1回の召喚で2枚変わることがあるので、順に聞く
    const a = ui.adapt[0];
    add("ady", "適応する", () => { g.msg.push(`${cn(a.to)}に適応した。`); ui.adapt.shift(); });
    add("adn", "適応しない", () => { R.declineAdapt(D, a.sp, a.rec, a.grave); g.msg.push(`適応しなかった（${cn(a.sp.id)}のまま）。`); ui.adapt.shift(); });
    return out;
  }
  if (s) return battleOptions(g, s, add), out;
  if (run.phase === "map" && run.pasteDue) { run.pasteDue = false; ui.desk = true; } // 台紙にラベルが来たら机が開く（画面版 nav.map）
  if (ui.desk) return deskOptions(g, add), out;
  if (run.phase === "bring") {
    const n = D.balance.bring, used = (id) => ui.bring.filter((x) => x === id).length, left = (id) => Math.min(g.col[id], D.balance.bringMax) - used(id);
    if (ui.bring.length === n) add("ok", `この${n}枚で決定`, () => { R.setBring(run, ui.bring); });
    else Object.keys(g.col).filter((id) => left(id) > 0 && !R.bringLimit(D, ui.bring, id)).forEach((id) => add("b" + id, `${cardText(id, null, true)}　残り${left(id)}枚`, () => ui.bring.push(id)));
    if (ui.bring.length) add("reset", "選び直す", () => (ui.bring = []));
    return out;
  }
  if (run.phase === "cardget" && !run.hint) {
    run.cands.forEach((id) => add("p" + id, cardText(id, null, true), () => { g.msg.push(`${cn(id)}をデッキに加えた。`); R.pick(run, id); }));
    return out;
  }
  if (run.phase === "cardget") {
    run.cands.forEach((id, i) => add(`h${i}:${id}`, `伏せたカード${i + 1}：${hintText(id, run.hint)}`, () => {
      g.msg.push(`表に返した：${run.cands.map((x) => (x === id ? "★" : "") + cardText(x, null, true)).join(" ／ ")}`, `${cn(id)}をデッキに加えた。`);
      R.pick(run, id);
    }));
    if (run.rerolls > 0) add("reroll" + run.rerolls, `引き直す（残り${run.rerolls}回）`, () => R.reroll(run));
    return out;
  }
  if (run.phase === "map") {
    R.next(run).forEach((k) => { const n = R.at(run, run.nodeIdx, k), many = run.board.rows[run.nodeIdx].length > 1; add("go" + k, `${many ? `道${k + 1}：` : ""}${mapName(run, n, run.nodeIdx, k)}へ進む`, () => { R.go(run, k); if (run.battle) g.msg.push(...run.battle.log.map((l) => l.text)); }); });
  } else if (run.phase === "selection") {
    const ev = run.ev, t = D.events.selection[ev.stat];
    if (ev.lost) add("next", "次へ", () => R.leave(run));
    else {
      const list = ev.target ? (R.canAdapt(run, ev.target) ? [ev.target] : []) : run.deck.filter((x) => R.canAdapt(run, x));
      list.forEach((sp) => add("a" + run.deck.indexOf(sp), `${ev.target ? "適応を続ける：" : "強化する："}${cardText(sp.id, sp)}${D.events.selection.warn[sp.ups] && ev.stat !== "cost" ? "　注意：" + D.events.selection.warn[sp.ups] : ""}`, () => {
        R.adapt(run, sp);
        g.msg.push(ev.lost ? D.events.selection.lose.replace("{card}", cn(sp.id)) : `${cn(sp.id)}の${t.name}が1${ev.stat === "cost" ? "下がった" : "上がった"}。`);
        if (!ev.lost && R.canAdapt(run, sp) && t.more) g.msg.push(t.more[ev.tries.length - 1] || "");
      }));
      add("leave", "ここで立ち去る", () => R.leave(run));
    }
  } else if (run.phase === "survival") {
    const ev = run.ev, e = D.events.survival[R.node(run).label].find((x) => x.name === ev.name);
    if (ev.ok === null) add("go", "進む", () => {
      R.survive(run);
      g.msg.push(ev.ok ? `${e.ok} ${cn(ev.hero.id)}がいたおかげで、群れは生き延びることができた。` : ev.victim ? e.lose.replace("{card}", cn(ev.victim.id)) : "失う個体はいなかった。");
    });
    else add("next", "次へ", () => R.leave(run));
  } else if (run.phase === "inherit") {
    if (!ui.from) run.deck.forEach((sp, i) => { if (!sp.inh && run.deck.some((y) => R.canInherit(D, sp, y))) add("f" + i, `継承元にする：${cardText(sp.id, sp)}`, () => (ui.from = sp)); });
    else {
      const from = ui.from;
      run.deck.forEach((sp, i) => { if (R.canInherit(D, from, sp)) add("t" + i, `継承先にする：${cardText(sp.id, sp)}`, () => {
        const was = cn(sp.id), r = R.inherit(run, from, sp);
        g.msg.push(`${cn(from.id)}のシンボル${run.records.at(-1).moved.map((k) => "「" + D.effects[k].jp + "」").join("") || "（なし）"}が${was}へ移った。${cn(from.id)}は失われた。`); ui.from = null;
        if (r.grown) ui.adapt.push({ sp, rec: run.records.at(-1), to: r.grown });
      }); });
      add("back", "継承元を選び直す", () => (ui.from = null));
    }
    add("skip", "使わない", () => { ui.from = null; R.leave(run); });
  } else if (run.phase === "cull") {
    if (run.ev.removed || run.ev.kept) add("next", "次へ", () => R.leave(run));
    else {
      run.deck.forEach((sp, i) => add("c" + i, `取り除く：${cardText(sp.id, sp)}`, () => { R.cull(run, sp); g.msg.push(D.events.cull.removed.replace("{card}", cn(sp.id))); }));
      add("keep", "使わない", () => { run.ev.kept = true; g.msg.push(D.events.cull.kept); });
    }
  } else if (run.phase === "item") {
    // 候補を選ぶ。戦闘用の枠が埋まっていたら、持ち物の1つを手放して入れ替える（画面版と同じ）
    const ev = run.ev, take = (id, slot) => { const had = slot >= 0 && run.items[slot]; R.takeItem(run, id, slot); ui.pick = null; g.msg.push(`${R.itemName(D, id)}を手に入れた。` + (had ? `${R.itemName(D, had)}を手放した。` : "")); };
    const needSwap = (id) => !id.startsWith("L:") && !id.startsWith("T:") && !D.vials[id] && !run.items.includes(null);
    if (!ui.pick) ev.cands.forEach((id) => {
      if (D.vials[id] && run.vials.length >= D.balance.vialMax) return; // 実験用がいっぱいで、もらえない（場面の文に出す）
      add("i" + id, `${needSwap(id) ? "選ぶ" : "もらう"}：${thing(id)}`, () => (needSwap(id) ? (ui.pick = id) : take(id)));
    });
    else {
      run.items.forEach((id, k) => add(`d${k}`, `手放す：枠${k + 1}の${thing(id)}`, () => take(ui.pick, k)));
      add("back", "選び直す", () => (ui.pick = null));
    }
    add("leave", "もらわない", () => { ui.pick = null; R.leave(run); });
  } else if (run.phase === "shop") {
    run.ev.stock.forEach((e, i) => { if (!R.cantBuy(run, e)) add("buy" + i, `買う：${thing(stockKey(e))}　${e.price}銀貨`, () => { R.buy(run, i); g.msg.push(`${R.itemName(D, stockKey(e))}を買った。残り${run.coins}銀貨。`); }); });
    add("leave", run.ev.pick ? "ピックを終える" : "店を出る", () => R.leave(run));
  }
  add("desk", "実験机を開く（テラリウム・ラベル・小瓶）", () => { ui.desk = true; }); // 画面版：地図の「実験机」、マスの中の「机を見る」
  add("giveup", "ランを諦める", () => R.giveUp(run));
  return out;
}
const stockKey = (e) => (e.kind === "label" ? "L:" + e.k : e.kind === "terr" ? "T:" + e.k : e.kind === "card" ? "C:" + e.k : e.k);

// 実験机（画面版 screens/desk.js）：ラベルを貼る（はがせない。上から貼ると前のは消える）、小瓶・培養液・遺伝子注射をデッキの1枚に使う
function deskOptions(g, add) {
  const run = g.run, ui = g.ui, ds = ui.ds;
  if (!ds) {
    run.vials.forEach((k, i) => add(`v${i}${k}`, `使う：${thing(k)}`, () => (ui.ds = { vial: i })));
    run.sheet.forEach((k) => add("L" + k, `貼る：${thing("L:" + k)}`, () => (ui.ds = { label: k }))); // テラリウムが無くてもカードに貼れる（2026-11-24 遼）
    add("close", "実験机を閉じる", () => { ui.desk = false; });
    return;
  }
  if (ds.label) {
    run.terrs.forEach((x, i) => add(`P${i}`, `${D.tribes[x.t]}のテラリウムに貼る（種族のカード全部に効く）${x.label ? `（貼ってある${R.itemName(D, "L:" + x.label)}は消える）` : ""}`, () => {
      R.paste(run, i, ds.label); g.msg.push(`${R.itemName(D, "L:" + ds.label)}を${D.tribes[x.t]}のテラリウムに貼った。`); ui.ds = null;
    }));
    run.deck.forEach((sp, i) => add(`S${i}`, `カードに貼る（このカードだけに効く）：${cardText(sp.id, sp)}${sp.label ? `（貼ってある${R.itemName(D, "L:" + sp.label)}は消える）` : ""}`, () => {
      R.stick(run, sp, ds.label); g.msg.push(`${R.itemName(D, "L:" + ds.label)}を${cn(sp.id)}に貼った。`); ui.ds = null;
    }));
  }
  else {
    const v = D.vials[run.vials[ds.vial]], name = v.n;
    const use = (sp, to) => {
      const was = cn((to || sp).id);
      R.useVial(run, ds.vial, sp, to); ui.ds = null;
      const rec = run.records.at(-1);
      g.msg.push(v.inherit ? `遺伝子注射で${cn(sp.id)}のシンボル${(rec.moved.map((k) => "「" + D.effects[k].jp + "」").join("") || "（なし）")}を${was}に受け継がせた。${cn(sp.id)}は消えた。` : v.copy ? `培養液で${was}を複製した。` : `${name}を${was}に使った。`);
      if (rec.grown) ui.adapt.push({ sp: to, rec, to: rec.grown }); // イモムシが毒を得てドクガに
    };
    if (v.inherit && !ds.from) run.deck.forEach((sp, i) => { if (run.deck.some((y) => R.canInherit(D, sp, y))) add(`F${i}`, `元にする（消える）：${cardText(sp.id, sp)}`, () => (ds.from = sp)); });
    else if (v.inherit) run.deck.forEach((sp, i) => { if (R.canInherit(D, ds.from, sp)) add(`T${i}`, `受け継がせる：${cardText(sp.id, sp)}`, () => use(ds.from, sp)); });
    else run.deck.forEach((sp, i) => add(`V${i}`, `${name}を使う：${cardText(sp.id, sp)}`, () => use(sp)));
  }
  add("dsno", "やめる", () => (ui.ds = null));
}

// 戦闘用アイテムの使い先（画面版 screens/battle.js の canTarget と同じ決まり）。{ label, t } の並び
function itemTargets(s, id) {
  const it = D.items[id], L = [], half = D.balance.gaugeHalf, u = (o, i) => `${o === "p" ? "味方" : "敵"}のレーン${i + 1}の${cn((o === "p" ? s.pf : s.ef)[i].id)}`;
  if (it.target === "self") return (id === "shovel" ? s.grave.p.length : s.pLife < half) ? [{ label: "使う", t: undefined }] : [];
  if (it.target === "grave") return s.jar ? [] : s.grave.e.map((c, i) => ({ label: `相手の墓地の${cn(c)}を瓶に入れる`, t: { grave: i } }));
  if (it.target === "bug") s.ef.forEach((x, i) => { if (x && D.cards[x.id].t === "昆虫") L.push({ label: u("e", i), t: { owner: "e", lane: i } }); });
  else if (id === "meat") {
    s.pf.forEach((x, i) => { if (x && x.dmg > 0) L.push({ label: u("p", i), t: { owner: "p", lane: i } }); });
    if (s.pLife < half) L.push({ label: "自分の生命", t: { life: true } });
  } else ["p", "e"].forEach((o) => { if (o === "e" && it.target !== "any") return; (o === "p" ? s.pf : s.ef).forEach((x, i) => { if (x) L.push({ label: u(o, i), t: { owner: o, lane: i } }); }); });
  return L;
}

function battleOptions(g, s, add) {
  const run = g.run, ui = g.ui;
  const finish = () => { if (s.result) { const v = R.verdict(s.result); g.msg.push(`戦闘の結果：${v}（${s.result.reason}）`); if (!run.tut) R.recordBattle(run, s); ui.asked = false; } };
  // ルールを進め、増えた戦闘ログを見せる。s.anim は画面の演出用の記録（ここでは捨てる）。空でも残すのは、オオカミの特殊適応で戦闘を止めて聞くため
  const act = (fn) => { const n = s.log.length; ui.belled = fn.bell || (ui.belled && s.phase === "ask"); fn(); s.anim = []; g.msg.push(...s.log.slice(n).map((l) => l.text)); finish(); };
  g.offer = false;
  if (s.phase === "ask") { // オオカミ→アルファ：倒した攻撃の直後で戦闘が止まっている。選んだ姿で続きを計算する
    add("ady", "適応する", () => act(() => B.answerAdapt(s, true)));
    add("adn", "適応しない", () => act(() => B.answerAdapt(s, false)));
    return;
  }
  if (ui.belled && !ui.asked && !s.result && ui.item < 0 && ui.hand < 0) { // 勝ちが見えたら切り上げを聞く（ベルの後だけ。画面版は相手のターンに入る所で聞くが、文字版はターンをまとめて見せるので、そのターンの終わりで聞く。2026-11-25 遼。断ったらその戦闘ではもう聞かない）
    // 見込みの試しは別の乱数で行う。本番の乱数を進めると、再生したときに結果がずれるため
    const main = BL.rng; BL.rng = rng(s.turn * 7919 + s.log.length);
    const w = B.sureWin(s); BL.rng = main;
    if (w) {
      g.offer = true;
      add("cutyes", "勝利する", () => {
        const total = D.balance.gaugeHalf * 2, turn = s.turn;
        const CRUSH = ["相手を圧倒した！", "勝負あり！ 相手は退いていった", "完全勝利！ もう立ち向かってくる敵はいない"]; // 画面版 screens/battle.js と同じ
        Object.assign(s, w, { eLife: 0, pLife: total, result: { win: true, reason: CRUSH[Math.floor(BL.rng() * CRUSH.length)] }, cut: { turn, took: true } });
        s.log.push({ text: "勝利を手にした（切り上げ）", cls: "turn" });
        ui.asked = true; finish();
      });
      add("cutno", "続ける", () => { ui.asked = true; s.cut = { turn: s.turn, took: false }; });
      return;
    }
  }
  const items = run.items;
  if (ui.item >= 0) { // アイテムを選んでいる：使い先を選ぶ
    const k = ui.item, id = items[k], it = D.items[id];
    const use = (t) => act(() => {
      if (B.useItem(s, id, t)) { if (id === "jar") s.jarSlot = k; items[k] = null; } else g.msg.push(`${it.n}は使えませんでした`);
      ui.item = -1; ui.grab = null;
    });
    if (it.target === "move") {
      const fc = B.forecast(s);
      if (!ui.grab) {
        s.ef.forEach((x, i) => { if (x) add(`g e f${i}`, `つまむ：敵の盤のレーン${i + 1}の${cn(x.id)}`, () => (ui.grab = { owner: "e", row: "f", lane: i })); });
        fc.plan.forEach((p, i) => { if (p) add(`g e q${i}`, `つまむ：予告列のレーン${i + 1}の${cn(fc.lanes[i])}`, () => (ui.grab = { owner: "e", row: "q", lane: i })); });
        s.pf.forEach((x, i) => { if (x) add(`g p f${i}`, `つまむ：味方の盤のレーン${i + 1}の${cn(x.id)}`, () => (ui.grab = { owner: "p", row: "f", lane: i })); });
      } else {
        const gr = ui.grab, row = gr.row === "q" ? fc.lanes : (gr.owner === "p" ? s.pf : s.ef).map((x) => x && x.id);
        for (let i = 0; i < 5; i++) if (i !== gr.lane) add(`to${i}`, `レーン${i + 1}へ動かす${row[i] ? `（${cn(row[i])}と入れ替え）` : ""}`, () => use(Object.assign({}, gr, { to: i })));
        add("regrab", "つまみ直す", () => (ui.grab = null));
      }
    } else itemTargets(s, id).forEach((x, i) => add(`t${i}`, `${it.n}を使う：${x.label}`, () => use(x.t)));
    add("icancel", "アイテムをやめる", () => { ui.item = -1; ui.grab = null; });
    return;
  }
  if (ui.hand < 0) {
    s.hand.forEach((sp, i) => {
      const cost = B.costOf(s, sp), units = B.sacPaid(s, s.pf.map((u, k) => k).filter((k) => s.pf[k])); // 株分けは2体分
      if (cost <= units && (cost > 0 || s.pf.some((u) => !u))) add(`s${s.turn}h${i}`, `出す：${cardText(sp.id, sp)}`, () => { ui.hand = i; ui.sac = []; });
    });
    items.forEach((id, k) => {
      if (s.jar && !id && s.jarSlot === k) return add(`jar${k}`, `標本瓶を割る（${cn(s.jar)}が手札に加わる）`, () => act(() => B.breakJar(s)));
      if (!id) return;
      if (D.items[id].target === "move" ? s.pf.concat(s.ef).some(Boolean) || B.forecast(s).plan.some(Boolean) : itemTargets(s, id).length) {
        const self = D.items[id].target === "self";
        add(`u${k}${id}`, `アイテムを使う：${D.items[id].n}`, () => (self ? act(() => { if (B.useItem(s, id)) items[k] = null; }) : (ui.item = k)));
      }
    });
    add("end" + s.turn, "ターン終了（攻撃へ）", () => act(Object.assign(() => B.endTurn(s), { bell: true })));
    add("giveup", "ランを諦める", () => { run.battle = null; R.giveUp(run); });
  } else {
    const sp = s.hand[ui.hand], cost = B.costOf(s, sp);
    if (B.sacPaid(s, ui.sac) < cost) s.pf.forEach((u, i) => { if (u && !ui.sac.includes(i)) add("x" + i, `生け贄にする：レーン${i + 1}の${cn(u.id)}`, () => ui.sac.push(i)); });
    else s.pf.forEach((u, i) => { if (!u || ui.sac.includes(i)) add("l" + i, `レーン${i + 1}に出す`, () => act(() => {
      const r = B.summon(s, ui.hand, ui.sac, i);
      if (!r.ok) g.msg.push(r.error);
      ui.hand = -1; ui.sac = [];
      if (r.ok) r.grownSp.forEach((sp, j) => ui.adapt.push({ sp, to: r.grown[j], grave: s.grave.p })); // 生け贄のクローバーが四つ葉に
      for (let n = 0; n < (r.meat || 0); n++) { // ウサギ肉は空いた枠へ（中身の入った標本瓶の枠は使わない。画面版 gainMeat）
        const k = run.items.findIndex((x, j) => !x && !(s.jar && s.jarSlot === j));
        if (k < 0) { g.msg.push("持ち物がいっぱいで、ウサギ肉は持てなかった"); break; }
        run.items[k] = "meat"; g.msg.push("ウサギ肉を手に入れた。");
      }
    })); });
    add("cancel", "やめる（手札を選び直す）", () => { ui.hand = -1; ui.sac = []; });
  }
}

/* ---------- 場面の文 ---------- */
const mapName = (run, n, r, k) => (["selection", "survival"].includes(n.type) && run.route[r] !== k ? "？" : R.label(n));
function unitText(s, u) {
  if (!u) return "空き";
  const fx = B.hasFx, ks = Object.keys(D.effects).filter((k) => fx(s, u, k));
  return `${cn(u.id)} 攻${B.atkOf(s, u)}/体${B.curHp(s, u)}` + (ks.length ? `［${ks.map((k) => D.effects[k].jp).join("・")}］` : "") + (u.hidden ? "（潜伏中）" : "");
}
// 持ち物（戦闘用・実験用・テラリウム・ラベル台紙・銀貨）
function belongings(run, s) {
  const L = [];
  L.push("戦闘用アイテム：" + run.items.map((k, i) => `[${i + 1}] ` + (s && s.jar && !k && s.jarSlot === i ? `標本瓶（中身：${cn(s.jar)}。割ると手札に加わる）` : k ? thing(k) : "空き")).join("　"));
  L.push(`実験用（${run.vials.length}/${D.balance.vialMax}）：` + (run.vials.map(thing).join("　") || "なし"));
  L.push("テラリウム：" + (run.terrs.map((x) => `${D.tribes[x.t]}${x.label ? `（${thing("L:" + x.label)}を貼ってある）` : "（ラベルなし）"}`).join("　") || "なし"));
  if (!s) L.push("ラベル台紙：" + (run.sheet.map((k) => thing("L:" + k)).join("　") || "なし"));
  L.push(`銀貨：${run.coins}`);
  return L;
}
function adaptText(to) {
  const from = evoFrom(to);
  return [`【特殊適応】${cn(from)}が${cardText(to)}になれます。`, "適応すると、ランが終わった後でも引き継がれます。",
    D.cards[from].sacEvo === to ? `条件：${cn(from)}を2体同時に生け贄にした、または1枚をランの中で合計3回生け贄にした → ${cn(to)}` : ""].filter(Boolean).join("\n");
}
const scene = (g) => (g.tut ? tutScene(g) : playScene(g));
function playScene(g) {
  const run = g.run, L = [], s = run.battle, here = run.nodeIdx, ui = g.ui;
  if (run.phase === "done") {
    endRun(run);
    L.push(`【ラン終了】結果：${run.outcome}`, `最終デッキ（${run.deck.length}枚）：${run.deck.map((sp) => cardText(sp.id, sp)).join(" ／ ")}`);
    L.push(`報酬：${run.packs.map((k) => R.PACK[k]).join("と")}を入手（ホームの「パック」で開けられる）`);
    if (run.drop) L.push(`${cn(run.drop)}［${R.RAR[D.cards[run.drop].rar]}］がついてきた！（所持カードに追加）`);
    const ad = run.deck.concat(run.lost.map((x) => x.sp)).filter((sp) => sp.adapted);
    if (ad.length) L.push(`特殊適応で変わったカードを持ち帰った（所持カードに追加）：${ad.map((sp) => cn(sp.id)).join("、")}`);
    return L.join("\n");
  }
  if (ui.adapt.length) return adaptText(ui.adapt[0].to);
  if (s) {
    const fc = B.forecast(s);
    L.push(run.tut ? `【チュートリアルの戦闘】ターン${s.turn}` : `【戦闘】マス${here + 1}/${run.board.rows.length} ${R.label(R.node(run))}：${D.encounters[s.encounter].name}　ターン${s.turn}/${D.balance.maxTurns}`);
    L.push(`生命：自分 ${s.pLife} ／ 敵 ${s.eLife}（合計${s.data.balance.gaugeHalf * 2}を押し合う。相手を0にすれば勝ち）`);
    const pre = fc.lanes.map((id, i) => (id ? `レーン${i + 1}に${cn(id)}` : null)).filter(Boolean), wait = fc.wait.map((n, i) => (n ? `レーン${i + 1}はその後ろに${n}体` : null)).filter(Boolean);
    L.push(`次の敵の出現予告：${pre.join("、") || "なし"}${wait.length ? "　待機中：" + wait.join("、") : ""}　（このあと出てくる敵：残り${B.spawnsLeft(s)}体）`);
    L.push("敵の場　：" + s.ef.map((u, i) => `[${i + 1}] ${unitText(s, u)}`).join("　"));
    L.push("自分の場：" + s.pf.map((u, i) => `[${i + 1}] ${unitText(s, u)}`).join("　"));
    L.push("手札：" + (s.hand.map((sp) => cardText(sp.id, sp)).join(" ／ ") || "なし") + `　山札：${s.deck.length}枚`);
    L.push(`墓地：自分 ${s.grave.p.map(cn).join("・") || "なし"}　／　相手 ${s.grave.e.map(cn).join("・") || "なし"}`);
    L.push(...belongings(run, s).slice(0, run.tut ? 1 : undefined)); // チュートリアルは戦闘用アイテムだけ（画面版も右端のアイテムだけ）
    if (s.phase === "ask") L.push("", adaptText(s.ask.id), "（戦闘はここで止まっています。選んだ姿で続きを計算します）");
    if (ui.item >= 0) { const id = run.items[ui.item]; L.push(`選んでいるアイテム：${D.items[id].n}` + (ui.grab ? `（つまんでいる：${ui.grab.owner === "p" ? "味方の盤" : ui.grab.row === "q" ? "予告列" : "敵の盤"}のレーン${ui.grab.lane + 1}。同じ列の中で動かす）` : "")); }
    if (ui.hand >= 0) { const sp = s.hand[ui.hand]; L.push(`選んでいるカード：${cn(sp.id)}（生け贄 ${B.sacPaid(s, ui.sac)}/${B.costOf(s, sp)}${ui.sac.length ? "：" + ui.sac.map((i) => `レーン${i + 1}`).join("・") : ""}）`); }
    if (g.offer) L.push("もう出てくる敵はいません。このまま戦えば勝てる見込みです。勝利を手にしますか？");
    return L.join("\n");
  }
  if (ui.desk) {
    L.push(`【実験机】デッキ（${run.deck.length}枚）：${run.deck.map((sp) => cardText(sp.id, sp)).join(" ／ ")}`, ...belongings(run));
    if (ui.ds && ui.ds.label) L.push(`選んでいるラベル：${R.itemName(D, "L:" + ui.ds.label)}。${run.terrs.length ? "貼るテラリウムかカードを選ぶ" : "貼るカードを選ぶ"}`);
    if (ui.ds && ui.ds.vial >= 0) { const v = D.vials[run.vials[ui.ds.vial]]; L.push(`選んでいる実験用：${v.n}。` + (v.inherit ? (ui.ds.from ? `${cn(ui.ds.from.id)}のシンボルを受け継ぐカードを選ぶ（${cn(ui.ds.from.id)}は消える）` + (ui.ds.from.label ? `\n${cn(ui.ds.from.id)}に貼ったラベルは引き継げません（カードと一緒に消えます）` : "") : "元にするカードを選ぶ（消える）") : "使うカードを選ぶ")); }
    return L.join("\n");
  }
  if (run.phase === "bring") return `【持ち込み】持ち込むカードを${D.balance.bring}枚選ぶ（${g.ui.bring.length}/${D.balance.bring}。同じカードは${D.balance.bringMax}枚まで、レアは合わせて${D.balance.bringRareMax}枚まで）` + (g.ui.bring.length ? "\n選んだ：" + g.ui.bring.map(cn).join("、") : "");
  const deck = `今のデッキ（${run.deck.length}枚）：${run.deck.map((sp) => cardText(sp.id, sp)).join(" ／ ")}`;
  if (run.phase === "cardget") return (run.hint ? `【カード獲得】マス${here + 1}/${run.board.rows.length}　カードは伏せられている。手がかりは「${R.HINT[run.hint]}」だけ。1枚選ぶ` : `【エリート撃破の報酬】Uncommonだけから3枚。1枚選ぶ`) + "\n" + deck;
  if (run.phase === "map") {
    L.push(`【地図】次はマス${here + 1}/${run.board.rows.length}。${deck}`, ...belongings(run));
    L.push("この先の地図（上ほど先。？は入るまで中身が分からない。道は自分の道と、橋のかかった隣の道にだけ進める）：");
    for (let r = run.board.rows.length - 1; r >= here; r--) {
      const row = run.board.rows[r], br = run.board.cross[r];
      L.push(`　マス${r + 1}：` + row.map((n, k) => (row.length > 1 ? `道${k + 1} ` : "") + mapName(run, n, r, k)).join("　") + (br ? `　（マス${r}→${r + 1}に橋：${br.map(([a, b]) => `道${a + 1}⇔道${b + 1}`).join("、")}）` : ""));
    }
    if (here > 0 && run.board.rows[here - 1].length > 1) L.push(`今いる道：道${run.lane + 1}`);
    return L.join("\n");
  }
  const ev = run.ev, head = `【${R.label(R.node(run))}】マス${here + 1}/${run.board.rows.length}`;
  if (run.phase === "selection") {
    const t = D.events.selection[ev.stat];
    return [head, ev.stat === "cost" ? "今回変わる能力：コスト（生け贄の数-1。失敗するとその個体を失う）" : `今回伸びる能力：${t.name}（+1。強化を重ねるほど失敗しやすく、失敗するとその個体を失う）`, ev.target ? "" : t.intro, ev.stat === "cost" && !ev.target ? t.warn : ""].filter(Boolean).join("\n");
  }
  if (run.phase === "survival") {
    const label = R.node(run).label, e = D.events.survival[label].find((x) => x.name === ev.name);
    return [head + "：" + ev.name, ev.ok === null ? D.events.survivalLead[label] : "", ev.ok === null ? e.intro : ""].filter(Boolean).join("\n");
  }
  if (run.phase === "inherit") return `${head}\n` + (g.ui.from ? `継承先を選ぶ（${cn(g.ui.from.id)}のシンボルを全部受け取る。重なるものは増えない。シンボルが全部重なる個体は選べない）` + (g.ui.from.label ? `\n${cn(g.ui.from.id)}に貼ったラベルは引き継げません（カードと一緒に消えます）` : "") : "継承元を選ぶ（この個体は失われ、シンボルが全部、継承先へ移る）");
  if (run.phase === "cull") return `${head}\n` + (run.ev.removed || run.ev.kept ? "" : D.events.cull.intro + "\n取り除く1枚を選ぶ（ラン終了まで戻らない）");
  if (run.phase === "item") {
    L.push(`【${ev.elite ? "エリートの報酬" : ev.get ? "アイテム取得" : ev.sticker ? "テラリウム" : "アイテム"}】マス${here + 1}/${run.board.rows.length}`,
      ev.elite ? "エリートを倒した。テラリウムを1つ選べる。" : ev.sticker ? "ラベルは、テラリウムにもカード1枚にも貼れる。テラリウムなら、その種族のカード全部に効く。カード1枚なら、そのカードだけに効く。1つもらえる。" : "アイテムが落ちていた。1つもらえる。",
      "候補：" + ev.cands.map((id) => thing(id) + (D.vials[id] && run.vials.length >= D.balance.vialMax ? "【実験用がいっぱいで、もらえない】" : "")).join(" ／ "), ...belongings(run));
    if (ui.pick) L.push(`持ち物がいっぱい。${R.itemName(D, ui.pick)}の代わりに手放す1つを選ぶ（手放したものは消える）`);
    return L.join("\n");
  }
  if (run.phase === "shop") {
    L.push(run.ev.pick ? `【ピック】マス${here + 1}/${run.board.rows.length}　銀貨：${run.coins}（買ったカードはこのランのデッキに入る。残りの銀貨は商店で使える）` : `【商店】マス${here + 1}/${run.board.rows.length}　銀貨：${run.coins}`);
    run.ev.stock.forEach((e) => { const why = R.cantBuy(run, e); L.push(`・${thing(stockKey(e))}　${e.price}銀貨${why ? `【${why}】` : ""}`); });
    L.push(...belongings(run).slice(0, -1));
    return L.join("\n");
  }
  return head;
}

/* ---------- チュートリアル（画面版 src/screens/tutorial.js の写し。2026-11-24 遼：BATにも画面版と同じチュートリアルを） ---------- */
// 戦闘は画面版と同じ台本（BL.tutorial.create / clover）。案内の文も画面版と同じ順・同じ中身にする。画面版の文を変えたら、ここも変える。
// 文字だけなので「光った所を押す」「タップ」は「選ぶ」に、「左上」などの場所は文字版の表示の名前に言い換えた。
// 画面版で演出を止めて見せる所（ベルの後）は、文字版ではターンの記録がいっぺんに出るので、「続きを見てみましょう」だけの場面は省いた。
// k のある場面は、その操作だけを選べる手に出す。k の無い場面は「次へ」だけ
const tHand = (id) => (o, s) => /^s\d+h\d+$/.test(o.key) && s.hand[+o.key.split("h")[1]].id === id;
const tKey = (k) => (o) => o.key === k, tBell = (o) => o.key.startsWith("end");
function tutSteps(kind) {
  const fx = (k) => `「${D.effects[k].jp}」`;
  // 実験机（画面版 BL.screens.deskTutorial と同じ順・同じ文。2026-11-26 遼）。練習の持ち物は BL.tutorial.desk
  if (kind === "desk") return [
    { t: "実験机のチュートリアルです。\nランで手に入れた道具やラベルは、ここで使います。" },
    { t: "実験机は、ランの地図からいつでも開けます。\n戦闘中は開けません。" },
    { t: "「戦闘用アイテム」の行は、戦闘用のアイテムです。\n何を持っているかを確認できます。机の上では使えません。" },
    { t: "「実験用」の行は、実験用のアイテムです。\nここで、デッキのカードに使います。" },
    { t: "攻撃力の小瓶を選んでください。", k: tKey("v0vialAtk") },
    { t: "オオカミを選ぶと、攻撃力が1上がります。", k: tKey("V0") },
    { t: "実験用のアイテムは、1回使うとなくなります。\n効果は、ランの間ずっと続きます。" },
    { t: "「テラリウム」の行がテラリウムです。\nラベルを貼ると、その種族のカード全部に効きます。" },
    { t: "台紙のラベル「攻撃+1」を選んでください。", k: tKey("Latk") },
    { t: "獣族のテラリウムを選んで、貼ります。", k: tKey("P0") },
    { t: "獣族のオオカミとネズミに効くようになりました。" },
    { t: "貼ったラベルは、はがせません。\nでも、新しいラベルを上から貼ることはできます。" },
    { t: "ラベル「体力+1」を選んでください。", k: tKey("Lhp") },
    { t: "同じテラリウムを選んで、貼ります。", k: tKey("P0") },
    { t: "「体力+1」に貼り替わりました。\n前の「攻撃+1」は消えて、もう戻りません。" },
    { t: "ラベルは、カード1枚にも貼れます。\nラベル「奇襲」を選んでください。", k: tKey("Lambush") },
    { t: "オオカミを選んで貼ります。オオカミだけに効きます。", k: tKey("S0") },
    { t: "カードに貼ったラベルも、はがせません。\n上から貼り直すと、前のラベルは消えます。" },
    { t: "最後は遺伝子注射です。選んでください。", k: tKey("v0gene") },
    { t: "遺伝子注射は、1枚のシンボルを、別の1枚に受け継がせます。\n元にしたカードは消えます。" },
    { t: "ラベルを貼ったオオカミを、元に選んでみましょう。", k: tKey("F0") },
    { t: "カードに貼ったラベルは、引き継げません。\n元のカードと一緒に消えます。" },
    { t: "小瓶の効果も、貼ったラベルも、ランの間だけです。\nランが終わると消えます。" }
  ];
  if (kind === "clover") return [
    { t: "生き物は、生き延びるために姿を変えてきました。\nBIOLOGUEのカードも同じです。" },
    { t: "ランの中で、ある条件を満たしたカードは、新しい姿に生まれ変わります。\nこのゲームだけの仕組み「特殊適応」です。" },
    { t: "実際に見てみましょう。手札のクローバーを選んでください。", k: tHand("B19") },
    { t: "レーン1に出します。", k: tKey("l0") },
    { t: "もう1枚のクローバーも選んでください。", k: tHand("B19") },
    { t: "レーン2に出します。", k: tKey("l1") },
    { t: "アマガエルを選んでください。コスト2なので、2体を生け贄にします。", k: tHand("B11") },
    { t: "1体目：クローバーを選びます。", k: tKey("x0") },
    { t: "2体目：もう1体のクローバーを選びます。", k: tKey("x1") },
    { t: "ネズミの正面、レーン3にアマガエルを出します。", k: tKey("l2") },
    { t: "クローバーが、特殊適応の条件を満たしました。\n「適応する」を選んでください。", k: tKey("ady") }, // 画面版も「適応しない」は押せない
    { t: "生け贄にした2体のうち、先に選んだクローバーが、幸運を呼ぶ四つ葉のクローバーに生まれ変わりました。" },
    { t: "特殊適応は、処理の途中で姿だけが変わります。\n生け贄だったクローバーは、四つ葉に変わってそのまま墓地へ行きました。" },
    { t: "場に出ているカードが変われば、変わった姿のまま場に残ります。" },
    { t: `四つ葉のクローバーのカードを見てみましょう。\n特殊適応すると、イラストも効果も変わります。\n${cardText("B25")}` },
    { t: `効果${fx("division")}：生け贄にすると、1体で2体分になります。\nより強力なカードを、少ない手間で呼び出せます。` },
    { t: "特殊適応したカードは、ランが終わっても手元に残ります。" },
    { t: "ターン終了（ベル）を選んで、ネズミを倒しましょう。", k: tBell }
  ];
  return [
    { t: "BIOLOGUEへようこそ。実際に1回戦いながら、遊び方を説明します。" },
    { t: "「生命」の行が生命です。敵と自分で、合わせて6を押し合います。" },
    { t: "攻撃が相手の本体に当たると、そのぶん押し込めます。敵の生命を0にするか、出てくる敵をすべて倒せば勝ちです。" },
    { t: `まずはカードの見方です。手札のオオカミを見てみましょう。\n${cardText("B08")}` },
    { t: "最初はカードの名前です。" },
    { t: `種族シンボルです。オオカミは「${D.tribes[D.cards.B08.t]}」です。` },
    { t: "「コスト3」がコストです。出すときに、場の味方をこの数だけ生け贄にします。オオカミは3体必要です。" },
    { t: "「攻2」が攻撃力です。正面の敵に、正面が空いていれば、対戦相手のHPにこの数だけダメージを与えます。" },
    { t: "「体3」が体力です。ダメージを受けると受けた分だけ減り、0になると倒れます。" },
    { t: `「シンボル：」の後が効果シンボルです。オオカミの効果${fx("hunt")}は、敵を倒すたびに攻撃力が1上がります。` },
    { t: "種族の後は、生き物のつながりの中での役割（エコロール）です。オオカミは捕食者（Predator）です。" },
    { t: "では戦ってみましょう。ターンの開始時に、リソースが自然に1体ランダムな場所に生成されます。今はレーン1に雑草が生成されています。" },
    { t: "手札の雑草を選んでください。雑草はコスト0なので、生け贄なしで出せます。", k: tHand("B18") },
    { t: "空いているレーン2を選ぶと、そこに出せます。", k: tKey("l1") },
    { t: "次はネズミです。コスト1なので、場の味方を1体生け贄にします。ネズミを選んでください。", k: tHand("B05") },
    { t: "生け贄にする雑草（レーン1）を選びます。", k: tKey("x0") },
    { t: "空いているレーン3を選んで、ネズミを出します。", k: tKey("l2") },
    { t: "「次の敵の出現予告」が予告です。ターン終了（ベル）を選ぶと、まず自分のカードが攻撃します。そのあと、予告のノネコが敵の場に出てきて、続けて敵が攻撃します。" },
    { t: "攻撃はすべてオートです。\n準備ができたら、ターン終了（ベル）を選びます。" },
    { t: "自分のカードが左から順に攻撃して、次に敵が攻撃します。\n攻撃力0のカードは攻撃しません。" },
    { t: "では、ターン終了（ベル）を選んでみましょう。", k: tBell },
    { t: `ネズミが敵の本体に1ダメージ。そのあと現れたノネコが、効果${fx("ambush")}で雑草を倒しました。` },
    { t: "カードの「シンボル」が効果シンボルです。\n効果には様々な種類があります。" },
    { t: `効果は、発動するタイミングで分かれています。\n${fx("ambush")}は「${D.effects.ambush.timing}」の効果で、場に出た瞬間に発動します。` },
    { t: "ほかに、攻撃する時（攻撃時）、攻撃した後（攻撃後）、狙われた時（標的時）、倒れた時（死亡時）、場にいる間ずっと（永続）などがあります。" },
    { t: "効果の内容は、カードの説明の「シンボル：」の後にいつも書いてあります。" },
    { t: `戦闘の記録では、発動した効果が「⚡」の行で出ます。\n「⚡ ${D.effects.ambush.jp}」の行が、いま発動した${fx("ambush")}です。` },
    { t: "ノネコの正面は空いていたので、本体に1ダメージを受けて押し返されました。自分の生命は残り3です。" },
    { t: "2ターン目です。リソースの雑草がレーン1に生成され、手札にネズミが1枚来ました。" },
    { t: "予告にヒグマが出ています。ノネコと同じように、相手のターンの初めに敵の場へ出てきます。" },
    { t: "ネズミを選んでください。", k: tHand("B05") },
    { t: "生け贄にする雑草（レーン1）を選びます。", k: tKey("x0") },
    { t: "ノネコの正面、レーン4に出します。", k: tKey("l3") },
    { t: "ターン終了（ベル）を選んで、ノネコを攻撃してみましょう。", k: tBell },
    { t: "ネズミがノネコに1ダメージを与えました。でも、ノネコの体力は2なので、まだ倒れていません。" },
    { t: "攻撃したカードが先にダメージを与えます。\n相手が倒れなかったら、反撃を受けます。" },
    // 文字版は相手のターンまでいっぺんに進むので、画面版の「これから相手のターン」を済んだことの言い方にする（2026-11-24 BATの報告）
    { t: "反撃を受けて、ネズミは倒れてしまいましたね。\nそのあと自分のターンが終わり、相手のターンになりました。" },
    { t: "相手のターンは、まず予告のヒグマが出てきて、そのあと敵が左から順に攻撃しました。" },
    { t: "ヒグマがネズミを倒しました。ノネコは正面が空いていたので、本体に1ダメージ。自分の生命は残り3です。" },
    { t: "3ターン目です。リソースの雑草がレーン4に生成され、手札にも雑草が1枚来ました。" },
    { t: "ヒグマの攻撃力は3です。正面が空いているので、このままでは次の相手のターンに本体へ3ダメージ。負けてしまいます。" },
    { t: "そんな時はアイテムです。ハサミを選んでください。", k: tKey("u0scissors") },
    { t: "切りたいカード、ヒグマを選びます。", k: (o) => o.label.includes("敵のレーン3") },
    { t: "ハサミは、場のカード1枚をすぐ破壊します。\nアイテムは1回使うとなくなります。" },
    { t: "アイテムはほかにもいろいろあります。\n地図の「？」や商店で手に入り、図鑑でも見られます。" },
    { t: `では、ノネコを倒しましょう。木苺を選んでください。木苺は生け贄になると、出したカードの体力を1上げます（${fx("blessing")}）。`, k: tHand("B20") },
    { t: "レーン1に出します。", k: tKey("l0") },
    { t: "手札の雑草を選んでください。", k: tHand("B18") },
    { t: "レーン5に出します。", k: tKey("l4") },
    { t: "オオカミを選んでください。コスト3なので、3体を生け贄にします。", k: tHand("B08") },
    { t: "1体目：木苺を生け贄に選びます。", k: tKey("x0") },
    { t: "2体目：雑草を選びます。", k: tKey("x3") },
    { t: "3体目：もう1体の雑草を選びます。", k: tKey("x4") },
    { t: "ノネコの正面、レーン4にオオカミを出します。", k: tKey("l3") },
    { t: `木苺の${fx("blessing")}で、オオカミの体力が4になりました。` },
    { t: "オオカミは、体力が1に減ったノネコを倒せます。ターン終了（ベル）を選びましょう。", k: tBell }
  ];
}
// 終わりの画面（画面版の end / cloverEnd と同じ文）。特殊適応の影は、文字版では何の影かを書く
function tutEnd(kind) {
  const h = D.balance.gaugeHalf;
  if (kind === "battle") return [["チュートリアル完了", "出てくる敵をすべて倒したので、勝ちです。", `本番のランでは、持ち込む${D.balance.bring}枚を選び、地図を進みながら戦います。`, `生命は今回の3ずつ（合わせて6）ではなく、${h}ずつ（合わせて${h * 2}）になります。`]];
  return [
    ["特殊適応", "どのカードが、何をきっかけに、どんな姿へ変わるのか。", "それは、遊びながら見つけるしかありません。"],
    ["特殊適応", "きっかけには、いくつかの種類があります。どのカードにも、まだ見ぬ姿が眠っているかもしれません。",
      "・？（オオカミの影）経験：ランの中で、特定の行動を何度もくり返す（たくさん倒す など）", "・？（影なし）能力：攻撃力・体力・コストが、特定の値になる",
      "・？（イモムシの影）シンボル：新しい効果シンボルを受け継ぐ", "・？（働きアリの影）バイオーム：特定のバイオーム（すみか）で戦う"],
    [cardText("B25"), "四つ葉のクローバーを手に入れました。ランに持ち込めます。", "まだ見ぬ姿を、ランの中で探してみましょう。"]
  ];
}
function tutStart(g, kind) {
  g.tut = { kind, steps: tutSteps(kind), i: 0, page: 0 };
  if (kind === "desk") { g.run = BL.tutorial.desk(D); g.ui.desk = true; return; }
  const s = (kind === "clover" ? BL.tutorial.clover : BL.tutorial.create)(D, true);
  g.run = { tut: true, battle: s, phase: "battle", items: kind === "clover" ? [null, null, null] : ["scissors", null, null], vials: [], terrs: [], coins: 0 };
  g.ui.hand = -1; g.ui.sac = []; g.ui.item = -1; g.ui.adapt = [];
}
function tutOptions(g) {
  const T = g.tut, s = g.run.battle;
  if (T.kind === "desk" && T.i >= T.steps.length - 1) return []; // 最後の案内で終わり（画面版は完了画面）
  if (s && s.result) {
    const pages = tutEnd(T.kind);
    if (T.kind === "battle") return [{ key: "next", label: "次へ：特殊適応", go: () => tutStart(g, "clover") }];
    if (T.page >= pages.length - 1) return [];
    return [{ key: "n", label: "次へ", go: () => T.page++ }, { key: "q", label: "やめる", go: () => (T.page = pages.length - 1) }];
  }
  const st = T.steps[T.i];
  if (!st.k) return [{ key: "n", label: "次へ", go: () => T.i++ }];
  return playOptions(g).filter((o) => st.k(o, s)).map((o) => Object.assign({}, o, { go: () => { o.go(); T.i++; } }));
}
function tutScene(g) {
  const T = g.tut, s = g.run.battle;
  if (T.kind === "desk") return `【チュートリアル：実験机】\n案内：${T.steps[T.i].t}\n` + (T.i >= T.steps.length - 1 ? "\nチュートリアル完了。実験机は、ランの地図の「実験机」から開けます。このチュートリアルの持ち物は練習用です。手持ちのカードは変わりません。\n" : "") + "\n" + playScene(g);
  if (s.result) return tutEnd(T.kind)[T.kind === "battle" ? 0 : T.page].join("\n");
  const head = `【チュートリアル：${T.kind === "clover" ? "特殊適応" : "遊び方（戦闘）"}】\n案内：${T.steps[T.i].t}\n`;
  return head + "\n" + playScene(g);
}

// ランの終わりに、持ち帰ったカードを手持ちに足して保存する（画面版 main.js の runresult と同じ：ボスのドロップ・特殊適応したカードを足し、失ったカードを引く）。
// パックは足さない：画面版はホームで開けてから所持に入るが、文字版にはホームが無いため
function keep(g) {
  const run = g.run, c = loadCol(); // 始めた時の手持ち（g.col）ではなく今の手持ちに足す：ランの途中の reset を打ち消さないため
  if (run.drop) c[run.drop] = (c[run.drop] || 0) + 1;
  run.deck.concat(run.lost.map((x) => x.sp)).filter((sp) => sp.adapted).forEach((sp) => (c[sp.id] = (c[sp.id] || 0) + 1));
  (run.cardLost || []).forEach((id) => (c[id] = Math.max(0, (c[id] || 0) - 1)));
  fs.writeFileSync(COL, JSON.stringify(c));
}

/* ---------- 入口 ---------- */
function show(g) {
  const o = options(g);
  // 特殊適応を聞いている間は「変わった」の行を出さない。ルールは先に変えておき、断ると元に戻す作りのため（画面版も窓を閉じるまで見せない。2026-11-24 BATの報告）
  const m = g.msg.filter((l) => l && !(g.ui.adapt.length && l.startsWith("🍀")));
  if (m.length) console.log(m.join("\n") + "\n");
  console.log(scene(g));
  if (o.length) console.log("\n選べる手：\n" + o.map((x, i) => `  ${i + 1}. ${x.label}`).join("\n") + `\n→ 番号を選んでください（${CMD} 番号）`);
  else console.log(g.tut ? `\nチュートリアルはここまでです。ランを始めるには：${CMD} new` : `\nランはここまでです。新しく始めるには：${CMD} new`);
}
function main(arg, arg2) {
  fs.mkdirSync(DIR, { recursive: true });
  if (arg === "rules") return console.log(RULES);
  if (arg === "reset") { fs.writeFileSync(COL, JSON.stringify(newCol())); return console.log("手持ちのカードを最初（チュートリアルを終えたばかりの新しいプレイヤー）に戻しました。"); }
  if (arg === "new") {
    const tut = arg2 === "tutorial" ? "battle" : arg2 === "adaptation-tutorial" ? "clover" /* 名前だけで何のチュートリアルか分かるように（2026-11-24 遼） */ : arg2 === "desk-tutorial" ? "desk" : undefined;
    const st = { seed: Math.floor(Math.random() * 2 ** 31), started: new Date().toISOString(), line: arg2 === "line", tut, col: loadCol(), moves: [] };
    fs.writeFileSync(SAVE, JSON.stringify(st));
    const d = new Date(st.started), p = (n) => String(n).padStart(2, "0");
    console.log(`【BIOLOGUE ${BL.version}（文字版）】始めた日時：${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}\n`); // 感想の記録に版と日時を書くため（2026-11-24 遼）
    if (!tut) console.log(RULES + "\n");
    return show(replay(st));
  }
  if (!fs.existsSync(SAVE)) return console.log(`まだランがありません。始めるには：${CMD} new`);
  const st = JSON.parse(fs.readFileSync(SAVE, "utf8")), g = replay(st);
  if (arg === undefined) return show(g);
  const o = options(g)[Number(arg) - 1];
  if (!o) { console.log(`「${arg}」は選べません。1〜${options(g).length}の番号で選んでください。\n`); return show(g); }
  g.offer = false; fresh(g, o.key); o.go(); st.moves.push(o.key);
  fs.writeFileSync(SAVE, JSON.stringify(st));
  if (g.run.phase === "done") { endRun(g.run); keep(g); const d = new Date(st.started), p = (n) => String(n).padStart(2, "0"); fs.writeFileSync(path.join(DIR, `run-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.log`), "遊び方：文字だけ（textplay）\n" + R.log(g.run)); } // 遼・BCIが読むプレイログ（画面版と同じ形式）
  show(g);
}
if (require.main === module) main(process.argv[2], process.argv[3]);
module.exports = { replay, options, scene, keep, COL };
