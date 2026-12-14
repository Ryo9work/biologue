const { test, beforeEach } = require("node:test");
const assert = require("node:assert");
const BL = require("./load.js");
const R = BL.run;

beforeEach(() => { BL.rng = () => 0; });

// 地図作りは決まりを守れるまで切り直すので、乱数が「いつも0」だと終わらない。地図だけは種つきの乱数で作る
const seeded = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mk = (data, seed = 7) => { const keep = BL.rng; BL.rng = seeded(seed); const run = R.create(data); BL.rng = keep; return run; };
// 光っているマスのうち1つ目へ進んで入る。clear：入ったマスを済ませる（戦闘は勝ち・カード獲得は1枚目・ほかは抜ける）
const step = (run) => R.go(run, R.next(run)[0]);
const clear = (run) => { if (run.phase === "cardget") R.pick(run, run.cands[0]); else if (run.battle) R.recordBattle(run, fake(true)); else if (run.phase !== "map") R.leave(run); };

// 戦闘を作らず、決着済みの戦闘状態だけを渡す
const fake = (win) => ({ encounter: "A_early", turn: 5, dealt: 7, taken: 3, pLife: 12, eLife: 8, result: { win, reason: "理由X" } });
// 持ち込み3枚で始め、一番前のピックは何も買わずに抜けて、最初の戦闘の前に立つ
const start = () => {
  const run = mk(BL.data);
  R.setBring(run, ["B05", "B07", "B08"]);
  step(run); R.leave(run);
  return run;
};

test("デッキ作り：持ち込み3枚で地図へ。枚数が違えば拒否", () => {
  const run = mk(BL.data);
  assert.equal(R.setBring(run, ["B05"]).ok, false);
  R.setBring(run, ["B05", "B05", "B07"]);
  assert.equal(run.phase, "map");
  assert.equal(run.deck.length, 3);
});

test("持ち込みの枚数上限：同じカードは2枚まで、レアは合わせて1枚まで（2026-11-23 遼）", () => {
  assert.equal(R.setBring(mk(BL.data), ["B05", "B05", "B05"]).ok, false); // 同じカード3枚
  assert.equal(R.setBring(mk(BL.data), ["B08", "B08", "B05"]).ok, false); // レア2枚
  assert.equal(R.setBring(mk(BL.data), ["B08", "B07", "B07"]).ok, true);  // レア1枚・アンコモン2枚
  assert.match(R.bringLimit(BL.data, ["B08"], "B08"), /2枚|1枚/);
});

test("ピック：一番前のマス。コイン7枚と、引けるカード10枚が並び、買ったカードはこのランのデッキに入る（2026-11-23 遼）", () => {
  const run = mk(BL.data); R.setBring(run, ["B05", "B07", "B08"]);
  assert.equal(R.at(run, 0, 0).type, "pick");
  step(run);
  const { stock } = run.ev, pk = BL.data.balance.pick;
  assert.equal(run.phase, "shop"); assert.ok(run.ev.pick); assert.equal(run.coins, pk.coins);
  assert.equal(stock.length, pk.slots); assert.equal(new Set(stock.map((e) => e.k)).size, pk.slots); // 同じカードは並ばない
  stock.forEach((e) => { const c = BL.data.cards[e.k]; assert.ok(!c.noDraw); assert.equal(e.price, BL.data.balance.shop.cardPrice[c.rar]); });
  const i = stock.findIndex((e) => e.price <= run.coins), k = stock[i].k;
  assert.ok(R.buy(run, i)); assert.equal(run.deck.length, 4); assert.equal(run.deck.at(-1).id, k); assert.equal(run.coins, pk.coins - stock[i].price);
  R.leave(run); assert.equal(run.phase, "map"); assert.equal(run.coins, pk.coins - stock[i].price); // 残りは商店へ持ち越す
  assert.match(R.log(run), /ピック/);
  // レアは1枠2%：rng を振ってもレアの割合はおよそ2%
  BL.rng = Math.random; let r = 0, n = 0;
  for (let t = 0; t < 300; t++) { const x = mk(BL.data); R.setBring(x, ["B05", "B07", "B08"]); BL.rng = Math.random; step(x); x.ev.stock.forEach((e) => { n++; if (BL.data.cards[e.k].rar === "R") r++; }); }
  assert.ok(r / n < 0.05, `レアの割合 ${r}/${n}`);
});

test("3択は有効なカードID3つで、Cが重く出る", () => {
  const ids = R.draw3(BL.data);
  assert.equal(ids.length, 3);
  ids.forEach((id) => assert.ok(BL.data.cards[id]));
  assert.equal(new Set(ids).size, 3); // 重複なし（rng=0 でも別のカード）
  BL.rng = Math.random;
  let c = 0, n = 3000;
  for (let i = 0; i < n; i++) R.draw3(BL.data).forEach((id) => { if (BL.data.cards[id].rar === "C") c++; });
  const pool = Object.values(BL.data.cards).filter((x) => !x.noDraw); // 引けないカード（四つ葉・ヒグマ・新カード）は数えない
  const nC = pool.filter((x) => x.rar === "C").length, nAll = pool.length;
  const expect = (3 * nC) / (3 * nC + (nAll - nC));
  assert.ok(Math.abs(c / (n * 3) - expect) < 0.05);
});

test("マスを順に進み、ボス勝利で完走。cardgetでデッキが増える", () => {
  const run = start(), types = [];
  for (let i = 1; i < run.board.rows.length; i++) {
    assert.equal(run.nodeIdx, i);
    step(run); types[i] = R.node(run).type;
    if (types[i] === "cardget") {
      assert.equal(run.phase, "cardget"); const before = run.deck.length;
      R.pick(run, run.cands[0]); assert.equal(run.deck.length, before + 1);
    } else if (types[i] === "itemget") { // アイテム取得：「アイテムの？」と同じ3択（戦闘用か小瓶）
      assert.equal(run.phase, "item"); assert.ok(run.ev.get); assert.equal(run.ev.cands.length, 3);
      assert.ok(run.ev.cands.every((k) => BL.data.items[k] || BL.data.vials[k]));
      R.leave(run);
    } else if (R.EVENT.includes(types[i])) {
      assert.equal(run.phase, types[i]); assert.equal(run.battle, null);
      if (run.phase !== "map") R.leave(run); // 生存圧は入った時に判定済み。ほかは「使わない」で抜ける
    } else {
      assert.ok(run.battle);
      assert.equal(run.battle.pLife, BL.data.balance.gaugeHalf); // 毎回新しい生命ゲージ
      const win = types[i] === "midboss" || (i % 2 ? true : null);
      R.recordBattle(run, fake(win)); // 引き分けも先へ進む
      if (types[i] === "midboss") { // 中ボスに勝つとアンコモンだけの3択
        assert.equal(run.phase, "cardget");
        run.cands.forEach((id) => assert.equal(BL.data.cards[id].rar, "U"));
        R.pick(run, run.cands[0]);
        assert.match(R.log(run), /報酬で選んだもの/);
        assert.equal(run.phase, "item"); assert.ok(run.ev.elite); assert.equal(run.ev.cands.length, 3); assert.ok(run.ev.cands.every((k) => k.startsWith("T:"))); // 報酬の後はテラリウムの3択
        R.takeItem(run, run.ev.cands[0]); assert.equal(run.terrs.length, 1);
      }
    }
  }
  assert.equal(run.phase, "done"); assert.equal(run.outcome, "完走");
});

test("パック：1つの中で重ならない。レアパックはUが出やすい。はじめのパックは固定3枚", () => {
  const d = BL.data, U = (ids) => ids.filter((id) => d.cards[id].rar === "U").length;
  assert.deepEqual(R.drawPack(d, "starter"), ["B22", "B01", "B08"]);
  BL.rng = Math.random;
  let un = 0, ur = 0;
  for (let i = 0; i < 2000; i++) {
    const a = R.drawPack(d, "normal"), b = R.drawPack(d, "rare");
    assert.equal(new Set(a).size, 3); assert.equal(new Set(b).size, 3);
    un += U(a); ur += U(b);
  }
  assert.ok(ur > 1.5 * un, `U：通常${un} レア${ur}`); // Uのカードが増えると比は2倍前後まで縮む（B24追加時 約1.98倍）
});

test("報酬パック：完走はレアと通常。負け・諦めはどちらか1つ（レアは約33%）", () => {
  const run = start(); run.outcome = "完走";
  assert.deepEqual(R.rewardPacks(run), ["rare", "normal"]);
  run.outcome = "諦めた"; BL.rng = Math.random;
  let rare = 0; for (let i = 0; i < 3000; i++) { const p = R.rewardPacks(run); assert.equal(p.length, 1); if (p[0] === "rare") rare++; }
  assert.ok(Math.abs(rare / 3000 - 0.33) < 0.04, `レア ${rare}/3000`);
  run.packs = ["normal"]; assert.match(R.log(run), /報酬：パック/);
});

test("一本道：data.map.line の並びを順に通って完走し、ログに一本道と出る", () => {
  const run = R.create(BL.data, null, true); R.setBring(run, ["B05", "B07", "B08"]);
  const types = [];
  while (run.phase !== "done") { assert.deepEqual(R.next(run), [0]); step(run); types.push(R.node(run).type); while (run.battle || (run.phase !== "map" && run.phase !== "done")) { if (run.battle) R.recordBattle(run, fake(true)); else clear(run); } }
  assert.deepEqual(types, BL.data.map.line.map((n) => n.type)); assert.equal(run.outcome, "完走");
  assert.match(R.log(run), /地図：一本道/);
});

test("負けたらランが終わる", () => {
  const run = start();
  step(run); R.recordBattle(run, fake(true));      // マス1 戦闘
  goTo(run, "selection"); R.leave(run);            // 選択圧（強化せずに抜ける）
  goTo(run, "battle"); R.recordBattle(run, fake(false)); // 次の戦闘で敗北
  const at = run.nodeIdx + 1;
  assert.equal(run.phase, "done"); assert.equal(run.outcome, "敗退");
  assert.match(R.log(run), /マス\d+（道\d・選択圧）：体力　強化しなかった/);
  assert.ok(R.log(run).includes(`結果：敗退（マス${at}）`));
});

test("ログに必須項目が入る", () => {
  const run = start();
  step(run); R.recordBattle(run, fake(true));
  const t = R.log(run);
  for (const k of ["版：" + BL.version, "日時：", "データ識別：", "gaugeHalf=10", "handStart=", "draw=", "maxTurns=", "bring=3", "pick.coins=7", "rarePct=15",
    "持ち込み：", "マス1（ピック）", "マス2（戦闘）", "失ったカード：なし", "勝利", "理由X", "ターン数：5", "与ダメージ：7", "被ダメージ：3", "自分生命：12", "敵生命：8",
    "地図（下から", "マス4：未到達", "マス10（エリート）：未到達", "結果：途中", "最終デッキ（"]) assert.ok(t.includes(k), k);
  assert.match(t, /データ識別：[0-9a-f]{8}\n/);
});

// 指定したマスの種類まで進んで入る（進める道にその種類があればそこへ。無ければ1つ目の道へ進んで済ませる）
const goTo = (run, type) => {
  for (;;) {
    const hit = R.next(run).find((k) => R.at(run, run.nodeIdx, k).type === type);
    if (hit !== undefined) return R.go(run, hit);
    step(run); clear(run);
  }
};

test("選択圧：強化回数で失敗率が上がり、失敗した個体は失われる。3回で上限", () => {
  const run = start(); goTo(run, "selection");
  const sp = run.deck[0];
  BL.rng = () => 0.5; // 0.5*100=50：0%・33% は成功、67% は失敗
  assert.equal(R.adapt(run, sp).ok, true); assert.equal(R.adapt(run, sp).ok, true);
  assert.equal(R.adapt(run, run.deck[1]).ok, false); // 1回の訪問では同じ個体だけ
  assert.equal(sp.ups, 2); assert.equal(sp[run.ev.stat], 2);
  R.adapt(run, sp);
  assert.ok(!run.deck.includes(sp)); assert.equal(run.lost[0].why, "選択圧");
  R.leave(run);
  assert.match(R.log(run), /対象：.*成功→成功→失敗（喪失）/);
  assert.match(R.log(run), /失ったカード：.*選択圧/);
  const fresh = R.spec("B05"); fresh.ups = 3;
  assert.equal(R.canAdapt(run, fresh), false);
});

test("選択圧の種類は weights の重みで決まる（hp50/atk40/cost10）", () => {
  const b = BL.data.balance, keep = b.itemPct; b.itemPct = 0; // 乱数が大きいと「？」がアイテムになるので、ここでは止める
  const at = (r) => { const run = start(); BL.rng = () => r; goTo(run, "selection"); return run.ev.stat; };
  assert.equal(at(0.49), "hp"); assert.equal(at(0.5), "atk"); assert.equal(at(0.89), "atk"); assert.equal(at(0.9), "cost");
  b.itemPct = keep;
});

test("選択圧・コスト：1訪問1回、1個体ラン中1回、コスト0不可。失敗率は初回から33%。召喚の生け贄も1減る", () => {
  const run = start(); goTo(run, "selection"); run.ev.stat = "cost";
  const wolf = run.deck.find((x) => x.id === "B08");
  assert.equal(R.canAdapt(run, R.spec("B18")), false); // 雑草はコスト0
  BL.rng = () => 0.32; // 32 < 33：初回でも失敗しうる
  const fresh = R.spec("B08"); run.deck.push(fresh);
  assert.equal(R.adapt(run, fresh).ok, true); assert.ok(run.ev.lost); assert.ok(!run.deck.includes(fresh));
  run.ev = { stat: "cost", target: null, tries: [] };
  BL.rng = () => 0.33;
  assert.equal(R.adapt(run, wolf).ok, true);
  assert.equal(wolf.cost, 1); assert.equal(wolf.ups, 1); assert.equal(R.stats(run.data, wolf).cost, BL.data.cards.B08.cost - 1);
  assert.equal(R.adapt(run, wolf).ok, false); // 続けられない
  const done = run.ev;
  run.ev = { stat: "cost", target: null, tries: [] };
  assert.equal(R.canAdapt(run, wolf), false); // 済みの個体は選べない
  run.ev = { stat: "atk", target: null, tries: [] };
  assert.equal(R.canAdapt(run, wolf), true); // 攻撃・体力は強化回数の上限まで
  run.ev = done; R.leave(run);
  assert.match(R.log(run), /選択圧）：コスト　対象：オオカミ\(B08\)　成功/);
  assert.match(R.log(run), /オオカミ\(B08\)\[コスト-1\]/);
  const s = BL.battle.create(BL.data, [wolf], "A_early");
  assert.equal(BL.battle.costOf(s, wolf), BL.data.cards.B08.cost - 1);
});

test("強化と継承は次の戦闘にも引き継がれる", () => {
  const run = start(); goTo(run, "selection");
  const sp = run.deck[0]; run.ev.stat = "atk";
  R.adapt(run, sp); R.leave(run);
  goTo(run, "battle");
  const s = run.battle;
  const u = BL.battle.newUnit(s, sp.id, "p", s.deck.concat(s.hand).find((x) => x === sp));
  assert.equal(BL.battle.atkOf(s, u), BL.data.cards[sp.id].atk + 1);
});

test("生存圧：条件を満たせば失わず、外せばランダムに1枚失う", () => {
  const d = BL.data, deck = ["B05", "B07"].map(R.spec);
  assert.equal(R.survives(d, deck, { tribes: ["獣"] }), true);
  assert.equal(R.survives(d, deck, { tribes: ["魚", "鳥"] }), false);
  assert.equal(R.survives(d, deck, { minHp: 3 }), false);
  deck[0].hp = 2; // 強化後の値で判定
  assert.equal(R.survives(d, deck, { minHp: 3 }), true);
  assert.equal(R.survives(d, deck, { roles: 2 }), true);
  assert.equal(R.survives(d, deck, { roles: 3 }), false);
  assert.deepEqual(R.saviors(d, deck, { minHp: 3 }), [deck[0]]); // 助けた個体を名指しできる
  assert.deepEqual(R.saviors(d, deck, { roles: 2 }), deck);
  const run = start(); goTo(run, "survival"); // 入った時は候補だけ決まり、「進む」で判定
  assert.equal(run.ev.name, "大雨"); // rng=0 は候補の1つ目。デッキに草・菌なし
  assert.equal(run.ev.ok, null); assert.equal(run.lost.length, 0);
  R.survive(run); assert.equal(R.survive(run).ok, false); // 判定は1回だけ
  assert.equal(run.ev.ok, false); assert.equal(run.lost.length, 1); assert.ok(!run.deck.includes(run.ev.victim));
  R.leave(run);
  assert.match(R.log(run), /マス\d+（道\d・生存圧・天候）：大雨　失敗　喪失：/);
});

test("継承：シンボルが移り、継承元は失われ、継承先は継承済み。全部重なる組み合わせは選べない", () => {
  const run = start(); goTo(run, "inherit");
  const cat = run.deck.find((x) => x.id === "B07"), wolf = run.deck.find((x) => x.id === "B08"), mouse = run.deck.find((x) => x.id === "B05");
  const oak = R.spec("B23"), cat2 = R.spec("B07");
  assert.equal(R.canInherit(run.data, cat, cat2), false); // 奇襲が重なる
  assert.equal(R.canInherit(run.data, cat, oak), false);  // 不変はシンボルを得ない
  assert.equal(R.inherit(run, cat, wolf).ok, true);
  assert.deepEqual(wolf.fx, ["ambush"]); assert.ok(wolf.inh); assert.ok(!run.deck.includes(cat));
  assert.equal(R.canInherit(run.data, mouse, wolf), false); // 継承済みは使えない
  assert.equal(run.phase, "map");
  assert.match(R.log(run), /ノネコ\(B07\) → オオカミ\(B08\)　移ったシンボル：奇襲/);
  assert.match(R.log(run), /オオカミ\(B08\)\[\+奇襲 継承済み\]/);
});

test("淘汰：選んだ1枚を取り除く。使わないも選べる", () => {
  const run = start(); goTo(run, "cull");
  const sp = run.deck[0], n = run.deck.length;
  assert.equal(R.cull(run, sp).ok, true);
  assert.equal(R.cull(run, run.deck[0]).ok, false); // 1回だけ
  assert.equal(run.deck.length, n - 1); assert.equal(run.phase, "cull"); // 文を見せてから出る
  R.leave(run); assert.equal(run.phase, "map");
  assert.match(R.log(run), /マス\d+（道\d・淘汰）：取り除いた：/);
  const run2 = start(); goTo(run2, "cull"); R.leave(run2);
  assert.match(R.log(run2), /マス\d+（道\d・淘汰）：使わない/);
});

test("カード獲得：ヒントの種類が決まり、引き直しはラン中2回・同じヒントのまま。中ボス報酬はヒントなしで引き直せない", () => {
  const run = start(); goTo(run, "cardget");
  assert.equal(run.hint, "cost"); // rng=0 は hintWeights の1つ目
  assert.equal(R.reroll(run).ok, true); assert.equal(R.reroll(run).ok, true); assert.equal(R.reroll(run).ok, false);
  assert.equal(run.rerolls, 0); assert.equal(run.hint, "cost"); assert.equal(new Set(run.cands).size, 3);
  R.pick(run, run.cands[0]);
  assert.match(R.log(run), /カード獲得）：ヒント：コスト　引き直し：2回/);
  assert.equal(run.hint, null);
  run.phase = "cardget"; run.reward = true; run.cands = R.draw3(run.data, "U"); run.rerolls = 1;
  assert.equal(R.reroll(run).ok, false);
});

test("諦める：ランが終わり、ログに「諦めた」と止まったマスが残る", () => {
  const run = start();
  step(run); // 1マス目の戦闘の途中で諦める
  R.giveUp(run);
  assert.equal(run.phase, "done");
  assert.match(R.log(run), /結果：諦めた（マス2）/);
});

// 切り上げ（0.3.35）：提案したターンと、受けたか断ったかがログに残る（BCI依頼：通常の勝ちと区別するため）
test("ログに切り上げが残る", () => {
  const run = start();
  step(run); R.recordBattle(run, Object.assign(fake(true), { cut: { turn: 4, took: true } }));
  assert.match(R.log(run), /切り上げ：4ターン目に提案　受けた/);
  assert.doesNotMatch(R.log(start()), /切り上げ/);
});

// 地図の決まり（docs/spec/map.md）。BCIの見本 docs/balance/mapgen.js の check() で、通れるすべての道を確かめる（完了条件：違反0件）
test("地図：通れるすべての道が mapgen.js の check() で違反0件。2回目の継承は約3割", () => {
  const { check } = require("../../docs/balance/mapgen.js"), m = BL.data.map, bad = {};
  let bonus = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const board = R.genMap(m, seeded(seed));
    assert.equal(board.rows.length, 17);
    R.paths(board).forEach((p) => { assert.equal(p[0].type, "pick"); const r = check(p.slice(1)); /* 見本はピックを足す前の16マス */ if (r) bad[r] = (bad[r] || 0) + 1; });
    if (board.rows.some((row) => row.some((n) => n.bonus))) bonus++;
  }
  assert.deepEqual(bad, {});
  assert.ok(bonus > 60 && bonus < 130, `2回目の継承が出た地図：${bonus}/300`);
});

test("地図：進めるのは同じ道と橋の先だけ。固定マスの後はどの道へも。通った道が残る", () => {
  const run = start(), { cross } = run.board;
  assert.deepEqual(R.next(run), [0]); assert.equal(R.go(run, 1).ok, false);
  step(run); clear(run);
  assert.deepEqual(R.next(run), [0, 1, 2]); // ①の後は3本とも
  R.go(run, 2); clear(run);
  for (let r = 3; r < 9; r++) {
    const ok = [run.lane, ...(cross[r] || []).flatMap(([a, b]) => (a === run.lane ? [b] : b === run.lane ? [a] : []))];
    assert.deepEqual(R.next(run).sort(), ok.sort());
    [0, 1, 2].filter((k) => !ok.includes(k)).forEach((k) => assert.equal(R.go(run, k).ok, false));
    R.go(run, ok[ok.length - 1]); clear(run); // 橋があれば渡る
  }
  assert.deepEqual(R.next(run), [0]); // ⑨エリートは1つ
  assert.equal(run.route.length, 9); assert.equal(run.route[2], 2);
  assert.match(R.log(run), /マス3（道3・/);
});

test("こぐまはレアでパック・候補に出ず、完走した時に20%で所持に入る。ヒグマはアンコモン（2026-11-13・11-24 遼）", () => {
  const d = BL.data; assert.equal(d.cards.B09.rar, "U"); assert.equal(d.cards.B28.rar, "R"); assert.equal(d.cards.B19.rar, "U"); assert.equal(d.cards.B25.rar, "R");
  BL.rng = Math.random;
  for (let i = 0; i < 300; i++) { assert.ok(!R.drawPack(d, "rare").includes("B28")); assert.ok(!R.draw3(d).includes("B28")); }
  const run = start(); run.outcome = "完走";
  BL.rng = () => 0.2; assert.equal(R.bossDrop(run), null); // 20 は 20% に入らない
  BL.rng = () => 0.19; assert.equal(R.bossDrop(run), "B28");
  run.outcome = "敗退"; assert.equal(R.bossDrop(run), null);
});

test("カードロスト：今は0枚（2026-11-23 遼）。数を増やせば負け・諦めで持ち込みから失い、完走と2戦目に入る前に諦めた時は失わない", () => {
  { const r0 = start(); r0.outcome = "敗退"; assert.deepEqual(R.cardLoss(r0), []); }
  const run = start(); run.data = Object.assign({}, BL.data, { balance: Object.assign({}, BL.data.balance, { cardLoss: 3 }) });
  const b = (n) => Array.from({ length: n }, () => ({ kind: "battle" }));
  BL.rng = Math.random;
  run.outcome = "完走"; run.records = b(5); assert.deepEqual(R.cardLoss(run), []);
  for (const out of ["敗退"]) {
    run.outcome = out; const l = R.cardLoss(run), left = run.bring.slice();
    assert.equal(l.length, 3);
    l.forEach((id) => { const i = left.indexOf(id); assert.ok(i >= 0); left.splice(i, 1); }); // 持ち込みの中から重ならずに
  }
  run.outcome = "諦めた"; run.records = []; assert.deepEqual(R.cardLoss(run), []); // 最初の戦闘の前
  run.battle = {}; assert.deepEqual(R.cardLoss(run), []); // 最初の戦闘の最中
  run.battle = null; run.records = b(1); assert.deepEqual(R.cardLoss(run), []); // 最初の戦闘の直後
  run.records = b(2); assert.equal(R.cardLoss(run).length, 3);
  run.records = b(1); run.battle = {}; assert.equal(R.cardLoss(run).length, 3); // 2戦目の最中
});

test("四つ葉のクローバーはパックにもカード獲得にも出ない", () => {
  const data = BL.data; let i = 0; BL.rng = () => (i++ * 0.137) % 1;
  for (let k = 0; k < 300; k++) { assert.ok(!BL.run.drawPack(data, "rare").includes("B25")); assert.ok(!BL.run.draw3(data, "R").includes("B25")); }
});

test("アイテムは手前の空き枠から入り、使った枠は空いたまま（ほかは動かない）", () => {
  const run = BL.run.create(BL.data, null, true);
  assert.ok(BL.run.addItem(run, "scissors")); assert.ok(BL.run.addItem(run, "bait"));
  run.items[0] = null; // ハサミを使った
  assert.deepEqual(run.items, [null, "bait", null]);
  assert.ok(BL.run.addItem(run, "jar"));
  assert.deepEqual(run.items, ["jar", "bait", null]);
  assert.ok(BL.run.addItem(run, "tweezers")); assert.equal(BL.run.addItem(run, "scissors"), false);
});

test("「？」マス：乱数が大きいとアイテムに変わる。候補は重ならない3つ。空きへ入る／いっぱいなら入れ替えて手放したものは消える", () => {
  const run = start();
  BL.rng = () => 0.99; goTo(run, "selection");
  assert.equal(run.phase, "item"); assert.equal(R.node(run).type, "item");
  assert.equal(new Set(run.ev.cands).size, 3);
  run.items = ["bait", "bait", null];
  assert.ok(R.takeItem(run, run.ev.cands[0]));
  assert.deepEqual(run.items, ["bait", "bait", run.records.at(-1).got]);
  assert.equal(run.phase, "map");

  const run2 = start(); run2.items = ["bait", "bait", "bait"];
  BL.rng = () => 0.99; goTo(run2, "selection");
  const c = run2.ev.cands.find((k) => k !== "bait");
  assert.equal(R.takeItem(run2, c), false); // いっぱいで枠を選んでいない
  assert.ok(R.takeItem(run2, c, 1));
  assert.deepEqual(run2.items, ["bait", c, "bait"]);
  assert.equal(run2.records.at(-1).dropped, "bait");
  assert.match(R.log(run2), /もらった：.*（手放した：餌）/);
});

test("デバッグ中は「？」マスが必ずアイテムになる", () => {
  const run = start(); run.debug = true; goTo(run, "selection");
  assert.equal(run.phase, "item");
});

test("テラリウムとラベル：貼る・上から貼り直すと前のは消える（はがせない）。ラベルが来たら貼る画面の合図。戦闘に種族ごとに渡る", () => {
  const run = start();
  R.gainLabel(run, "atk"); assert.equal(run.pasteDue, true); // カードにも貼れるので、ラベルだけでも出す（2026-11-24 遼）
  R.gainTerr(run, "獣"); assert.equal(run.pasteDue, true);
  assert.ok(R.paste(run, 0, "atk")); assert.deepEqual(run.sheet, []);
  R.gainLabel(run, "hunt"); assert.ok(R.paste(run, 0, "hunt")); assert.deepEqual(run.sheet, []); // 前の「攻撃+1」は台紙に戻らない（2026-11-26 遼）
  assert.deepEqual(R.labelMap(run), { 獣: ["hunt"] });
  assert.equal(R.paste(run, 0, "atk"), false); // 台紙に無いラベルは貼れない
  R.gainLabel(run, "atk"); R.paste(run, 0, "atk"); goTo(run, "battle"); assert.deepEqual(run.battle.labels, { 獣: ["atk"] }); // 戦闘に入ると渡る
});

test("小瓶：デッキの1枚にずっと+1。ショップ：コインで買う、足りない・いっぱいなら買えない。勝つとコイン", () => {
  const run = start(), sp = run.deck[0];
  run.vials = ["vialAtk"]; assert.ok(R.useVial(run, 0, sp)); assert.equal(sp.atk, 1); assert.deepEqual(run.vials, []);
  run.coins = 0; R.openShop(run); const st = run.ev.stock; // ピックでもらったコインを空にしてから
  assert.equal(st.filter((e) => e.kind === "label").length, 2);
  const v = st.findIndex((e) => e.kind === "vial");
  assert.equal(R.buy(run, v), false); // コイン0
  run.coins = 100; assert.ok(R.buy(run, v)); assert.equal(run.coins, 100 - st[v].price); assert.equal(R.buy(run, v), false); // 売り切れ
  const t = st.findIndex((e) => e.kind === "terr"); assert.ok(R.buy(run, t)); assert.equal(run.terrs.length, 1);
  R.leave(run); assert.match(R.log(run), /商店　買った：.*テラリウム/);
  const run2 = start(); const c = run2.coins; goTo(run2, "battle"); R.recordBattle(run2, fake(true));
  assert.equal(run2.coins, c + BL.data.balance.coins.battle);
});

test("「？」のアイテム：各枠が確率でラベルになり、もらうと台紙へ（持ち物の枠は使わない）", () => {
  const run = start(); run.items = ["bait", "bait", "bait"];
  BL.rng = () => 0.99; goTo(run, "selection");
  run.ev.cands[0] = "L:hunt";
  assert.ok(R.takeItem(run, "L:hunt")); assert.deepEqual(run.sheet, ["hunt"]); assert.deepEqual(run.items, ["bait", "bait", "bait"]);
  assert.match(R.log(run), /ラベル「狩り」/);
});

test("培養液：実験机でデッキの1枚を強化ごと複製（ランの間ずっと）", () => {
  const run = start(), sp = run.deck[0]; sp.atk = 2; sp.fx = ["hunt"];
  const n = run.deck.length;
  run.vials = ["culture"];
  assert.ok(R.useVial(run, 0, sp));
  assert.equal(run.deck.length, n + 1); assert.equal(run.deck[1].id, sp.id); assert.equal(run.deck[1].atk, 2);
  assert.notEqual(run.deck[1], sp); assert.notEqual(run.deck[1].fx, sp.fx); assert.deepEqual(run.vials, []);
  assert.equal(run.deck[1].clone, true); assert.ok(!sp.clone); // 増やした方だけ緑の靄
});

test("遺伝子注射：デッキの1枚のシンボルを別の1枚へ。元は消え、継承マスと同じく重なるシンボルや継承済みには使えない", () => {
  const run = start(), [a, b] = run.deck; a.fx = ["hunt"]; b.fx = [];
  const n = run.deck.length;
  run.vials = ["gene"];
  assert.equal(R.useVial(run, 0, a, a), false); // 自分自身へは不可
  assert.ok(R.useVial(run, 0, a, b));
  assert.ok(b.fx.includes("hunt")); assert.ok(b.inh); assert.ok(!run.deck.includes(a)); assert.equal(run.deck.length, n - 1);
  assert.deepEqual(run.vials, []); assert.equal(run.lost.at(-1).why, "遺伝子注射");
  run.vials = ["gene"]; const c = run.deck.find((x) => x !== b);
  assert.equal(R.useVial(run, 0, c, b), false); // 継承済みは受け継げない
});

test("継承・遺伝子注射：受け継ぐ側がまだ持っていないシンボルが全部移る（2026-11-25 遼）", () => {
  const two = () => { const run = start(), [a, b] = run.deck; a.fx = ["hunt", "poison"]; b.fx = []; return { run, a, b }; };
  { const { run, a, b } = two(); run.vials = ["gene"]; assert.ok(R.useVial(run, 0, a, b));
    assert.deepEqual(R.stats(run.data, b).fx.filter((k) => k === "hunt" || k === "poison"), ["hunt", "poison"]);
    assert.deepEqual(run.records.at(-1).moved, ["hunt", "poison"]); }
  // 重なるものは増えない。全部重なるなら選べない
  { const { run, a, b } = two(); b.fx = ["hunt"]; assert.ok(R.canInherit(run.data, a, b)); assert.deepEqual(R.passFx(run.data, a, b), ["poison"]); }
  { const { run, a, b } = two(); b.fx = ["hunt", "poison"]; assert.equal(R.canInherit(run.data, a, b), false); }
  assert.deepEqual(R.passFx(BL.data, R.spec("B26"), R.spec("B24")), ["hunt", "lead"]); // アルファ→ベニテングタケ：毒と合わせて3つ
});

test("「？」：シールの？はラベルかまだ無いテラリウム、アイテムの？は戦闘用と小瓶。どちらも重ならない3つ", () => {
  const d = BL.data, seen = { sticker: 0, item: 0 }, vialOrItem = (k) => !!(d.items[k] || d.vials[k]);
  for (let i = 0; i < 200; i++) {
    const run = start(); R.gainTerr(run, "獣"); run.debug = true; BL.rng = Math.random; goTo(run, "selection");
    const c = run.ev.cands; assert.equal(new Set(c).size, 3);
    if (run.ev.sticker) { seen.sticker++; assert.ok(c.every((k) => k.startsWith("L:") || (k.startsWith("T:") && k !== "T:獣")), c.join()); }
    else { seen.item++; assert.ok(c.every(vialOrItem), c.join()); }
  }
  assert.ok(seen.sticker > 60 && seen.item > 60, JSON.stringify(seen));
  const run = start(); run.phase = "item"; run.ev = { cands: ["T:草", "vialHp"], got: null };
  assert.ok(R.takeItem(run, "T:草")); assert.deepEqual(run.terrs.map((x) => x.t), ["草"]);
  run.phase = "item"; run.ev = { cands: ["vialHp"], got: null }; run.vials = ["vialAtk", "vialAtk", "vialAtk"];
  assert.equal(R.takeItem(run, "vialHp"), false); // 小瓶がいっぱい
  run.vials = []; assert.ok(R.takeItem(run, "vialHp")); assert.deepEqual(run.vials, ["vialHp"]);
});

test("イモムシは継承・遺伝子注射で毒を得るとドクガに変わり、ランの後に所持へ入る印が付く。毒以外では変わらない（2026-11-13 BCI）", () => {
  const prep = () => { const run = start(), from = R.spec("B24"), cat = R.spec("B02"); run.deck.push(from, cat); return { run, from, cat }; };
  { const { run, from, cat } = prep(); run.vials = ["gene"]; assert.ok(R.useVial(run, 0, from, cat));
    assert.equal(cat.id, "B27"); assert.ok(cat.adapted); assert.deepEqual(cat.fx, []); assert.equal(run.records.at(-1).grown, "B27"); }
  { const { run, from, cat } = prep(); goTo(run, "inherit"); const r = R.inherit(run, from, cat);
    assert.equal(r.grown, "B27"); assert.equal(cat.id, "B27"); assert.match(R.log(run), /ドクガ\(B27\)に変わった/); }
  { const { run, cat } = prep(), cat2 = run.deck.find((x) => x.id === "B07"); run.vials = ["gene"]; R.useVial(run, 0, cat2, cat);
    assert.equal(cat.id, "B02"); assert.ok(!cat.adapted); }
});

test("⑨エリートは乱数が大きい20%で「アルファの群れ」に。デバッグの設定で必ずにできる（2026-11-13 BCI）", () => {
  // 入る時の乱数を決めるため、入る直前で差し替える
  const encAt = (rng, force) => { const run = start(); run.forceAlpha = force;
    for (;;) { const hit = R.next(run).find((k) => R.at(run, run.nodeIdx, k).type === "midboss");
      if (hit !== undefined) { BL.rng = () => rng; R.go(run, hit); return run.battle.encounter; } step(run); clear(run); } };
  assert.equal(encAt(0.85), "act1_alpha"); assert.equal(encAt(0.75), "act1_mid"); assert.equal(encAt(0, true), "act1_alpha");
});

test("統率のラベルは商店にだけ並び、「？」のステッカーには出ない（2026-11-13 遼）", () => {
  BL.rng = Math.random; let shop = 0;
  for (let i = 0; i < 400; i++) {
    const run = start(); R.gainTerr(run, "獣"); run.debug = true; goTo(run, "selection");
    if (run.ev.sticker) assert.ok(!run.ev.cands.includes("L:lead"));
  }
  for (let i = 0; i < 400; i++) { const run = start(); R.openShop(run); if (run.ev.stock.some((x) => x.kind === "label" && x.k === "lead")) shop++; }
  assert.ok(shop > 0, "商店に一度も出ない");
});

test("ラベルをカード1枚に貼る：1枚に1つ、上から貼り直すと前のは消える（はがせない。2026-11-26 遼）。培養液の複製には付いてこない（2026-11-24 遼）", () => {
  const run = start(), a = run.deck[0], b = run.deck[1];
  R.gainLabel(run, "atk"); R.gainLabel(run, "hunt");
  assert.ok(R.stick(run, a, "atk")); assert.equal(a.label, "atk"); assert.deepEqual(run.sheet, ["hunt"]);
  assert.ok(R.stick(run, a, "hunt")); assert.equal(a.label, "hunt"); assert.deepEqual(run.sheet, []);
  R.gainLabel(run, "atk");
  assert.equal(R.stick(run, { id: "B05" }, "atk"), false); // デッキに無いカード
  assert.equal(R.unstick, undefined); assert.equal(R.peel, undefined); // はがす手はない
  R.stick(run, b, "atk"); run.vials = ["culture"]; R.useVial(run, 0, b);
  const copy = run.deck[run.deck.indexOf(b) + 1]; assert.ok(copy.clone); assert.equal(copy.label, null); assert.equal(b.label, "atk");
});
