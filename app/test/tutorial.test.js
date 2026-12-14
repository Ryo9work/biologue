const { test } = require("node:test");
const assert = require("node:assert");
const BL = require("./load.js");
const R = BL.battle;

// 台本どおりに操作すると、毎回同じ流れで勝つ（乱数に左右されない）
test("チュートリアルの台本：どんな乱数でも同じ流れで勝つ", () => {
  for (const r of [0, 0.5, 0.999]) {
    BL.rng = () => r;
    const s = BL.tutorial.create(BL.data);
    const ids = (f) => f.map((u) => u && u.id);
    const hand = (id) => s.hand.findIndex((x) => x.id === id);
    assert.deepEqual(s.hand.map((x) => x.id), ["B08", "B20", "B18", "B05"]);
    assert.deepEqual(ids(s.pf), ["B18", null, null, null, null]);
    assert.ok(R.summon(s, hand("B18"), [], 1).ok);
    assert.ok(R.summon(s, hand("B05"), [0], 2).ok);
    R.endTurn(s);
    assert.deepEqual([s.eLife, s.pLife], [3, 3]); // ネズミが1押し、ノネコに1押し返される
    assert.deepEqual(ids(s.ef), [null, null, null, "B07", null]);
    assert.deepEqual(ids(s.pf), ["B18", null, "B05", null, null]); // 奇襲で雑草が倒れ、レーン1に雑草が生えた
    assert.deepEqual(s.hand.map((x) => x.id), ["B08", "B20", "B05"]);
    assert.ok(R.summon(s, hand("B05"), [0], 3).ok); // ノネコの正面にネズミ
    R.endTurn(s);
    assert.deepEqual([s.eLife, s.pLife], [3, 3]); // ネズミ1が本体へ、ネズミ2は反撃で倒れ、ヒグマがネズミ1を倒し、空いた正面からノネコが1
    assert.deepEqual(ids(s.ef), [null, null, "B09", "B07", null]);
    assert.equal(R.curHp(s, s.ef[3]), 1); // ノネコは倒れずに残る
    assert.deepEqual(ids(s.pf), [null, null, null, "B18", null]);
    assert.deepEqual(s.hand.map((x) => x.id), ["B08", "B20", "B18"]);
    // 「このままでは負けてしまいます」が本当であること：何もせずにベルを押すと負ける
    const t = structuredClone(s); R.endTurn(t); assert.equal(t.result && t.result.win, false);
    assert.ok(R.useItem(s, "scissors", { owner: "e", lane: 2 })); // ハサミでヒグマを切る
    assert.equal(s.ef[2], null);
    assert.ok(R.summon(s, hand("B20"), [], 0).ok);
    assert.ok(R.summon(s, hand("B18"), [], 4).ok);
    assert.ok(R.summon(s, hand("B08"), [0, 3, 4], 3).ok);
    assert.equal(R.curHp(s, s.pf[3]), 4); // 木苺の恵み
    R.endTurn(s);
    assert.deepEqual(s.result, { win: true, reason: "出現する敵がいなくなった" });
  }
});

// 改行：文末を優先して切り、読点は文が入りきらない時だけ。幅は1文字=1で測る
test("チュートリアルの文の改行", () => {
  const L = (t, w) => BL.tutorial.lines(t, (x) => x.length, w);
  assert.deepEqual(L("左のゲージは生命です。上が敵、下が自分。合わせて4を押し合います。", 27),
    ["左のゲージは生命です。上が敵、下が自分。", "合わせて4を押し合います。"]);
  assert.deepEqual(L("いちばん上はカードの名前です。", 27), ["いちばん上はカードの名前です。"]);
  assert.deepEqual(L("あいうえおかきくけこ、さしすせそたちつてと。", 15), ["あいうえおかきくけこ、", "さしすせそたちつてと。"]);
  assert.deepEqual(L("句読点のないとても長い文", 5), ["句読点のないとても長い文"]); // 切れない時はそのまま（帯の中で折り返す）
  assert.deepEqual(L("あいう。\nえお、かき。", 4), ["あいう。", "えお、", "かき。"]); // 手の改行は守り、長い行はさらに切る
  assert.deepEqual(L("あいう。えおかきくけこさしすせそ。", 8), ["あいう。", "えおかきくけこさしすせそ。"]); // 長すぎる文は1行に分けて、はみ出しを小さく
});

// 特殊適応のチュートリアル：クローバー2枚を同時に生け贄にすると本物のルールで四つ葉に変わり、アマガエルがネズミを倒して勝つ
test("特殊適応のチュートリアルの台本：どんな乱数でも四つ葉に変わって勝つ", () => {
  for (const r of [0, 0.5, 0.999]) {
    BL.rng = () => r;
    const s = BL.tutorial.clover(BL.data), ids = (f) => f.map((u) => u && u.id), hand = (id) => s.hand.findIndex((x) => x.id === id);
    assert.deepEqual(s.hand.map((x) => x.id), ["B19", "B19", "B11"]);
    assert.deepEqual(ids(s.ef), [null, null, "B05", null, null]);
    assert.deepEqual(ids(s.pf), [null, null, null, null, "B18"]);
    assert.ok(R.summon(s, hand("B19"), [], 0).ok);
    assert.ok(R.summon(s, hand("B19"), [], 1).ok);
    const res = R.summon(s, hand("B11"), [0, 1], 2);
    assert.deepEqual(res.grown, ["B25"]);
    R.endTurn(s);
    assert.deepEqual(s.result, { win: true, reason: "出現する敵がいなくなった" });
  }
});
