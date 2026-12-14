const { test } = require("node:test");
const assert = require("node:assert");
const BL = require("./load.js");
require("../src/save.js");

const mem = {};
globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };

test("あとから足した初期所持カードは、前からの保存にも1回だけ配る", () => {
  mem["biologue-alpha.collection"] = JSON.stringify({ collection: { B05: 1 }, packs: 0 });
  let st = BL.save.load(BL.data); BL.save.store(st);
  assert.equal(st.collection.B01, 1);
  st = BL.save.load(BL.data);
  assert.equal(st.collection.B01, 1); // 2回目は配らない
  delete mem["biologue-alpha.collection"];
  st = BL.save.load(BL.data); BL.save.store(st);
  assert.equal(BL.save.load(BL.data).collection.B01, 1); // 新しく始めた人も1枚だけ
});

test("プレイログ：同じランは上書き、最新20回まで残す", () => {
  for (let i = 0; i < 25; i++) BL.save.putLog(i, "ラン" + i);
  BL.save.putLog(24, "ラン24 続き");
  const a = BL.save.logs();
  assert.equal(a.length, 20);
  assert.deepEqual([a[0].text, a[19].id], ["ラン24 続き", 5]);
});

test("初回のチュートリアル案内：新しく始めた人だけ未回答。答えたら残る。前からの保存は案内しない", () => {
  delete mem["biologue-alpha.collection"];
  let st = BL.save.load(BL.data); BL.save.store(st);
  assert.equal(BL.save.load(BL.data).tutAsked, false); // 起動時に保存しても、答えるまでは出す
  st.tutAsked = true; BL.save.store(st);
  assert.equal(BL.save.load(BL.data).tutAsked, true);
  mem["biologue-alpha.collection"] = JSON.stringify({ collection: { B05: 1 }, packs: 0 });
  assert.equal(BL.save.load(BL.data).tutAsked, true);
});

test("パック：0.3.53までの数1つは通常パックとして引き継ぐ。種類ごとの数とはじめのパックの配り済みが残る", () => {
  mem["biologue-alpha.collection"] = JSON.stringify({ collection: { B05: 1 }, packs: 2 });
  let st = BL.save.load(BL.data);
  assert.deepEqual(st.packs, { starter: 0, rare: 0, normal: 2 }); assert.equal(st.starterGiven, false);
  st.packs.rare = 1; st.starterGiven = true; BL.save.store(st);
  st = BL.save.load(BL.data);
  assert.deepEqual(st.packs, { starter: 0, rare: 1, normal: 2 }); assert.equal(st.starterGiven, true);
});

test("保存の形式の番号：番号の無い保存（α）は1にして書く。アプリより新しい番号の保存は上書きしない", () => {
  mem["biologue-alpha.collection"] = JSON.stringify({ collection: { B05: 2 }, packs: 1 });
  let st = BL.save.load(BL.data); BL.save.store(st);
  assert.equal(JSON.parse(mem["biologue-alpha.collection"]).schema, 1);
  assert.equal(BL.save.load(BL.data).collection.B05, 2);
  const future = JSON.stringify({ schema: 99, collection: { B05: 3 }, packs: { starter: 0, rare: 0, normal: 0 }, gift: 3 });
  mem["biologue-alpha.collection"] = future;
  st = BL.save.load(BL.data); st.collection.B05 = 0; BL.save.store(st);
  assert.equal(mem["biologue-alpha.collection"], future);
});

test("更新履歴：版の比べ方（0.3.9 < 0.3.10）と、新しい順に並んでいること", () => {
  assert.equal(BL.newer("0.3.10", "0.3.9"), true);
  assert.equal(BL.newer("0.3.9", "0.3.10"), false);
  assert.equal(BL.newer("0.3.64", "0.3.64"), false);
  BL.changelog.forEach(([v], i) => { if (i) assert.equal(BL.newer(BL.changelog[i - 1][0], v), true); });
  assert.equal(BL.changelog[0][0], BL.version); // 一番上は今の版
});
