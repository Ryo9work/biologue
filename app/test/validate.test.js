const { test } = require("node:test");
const assert = require("node:assert");
const BL = require("./load.js");
const clone = () => JSON.parse(JSON.stringify(BL.data));

test("実データはエラー無し", () => {
  assert.deepEqual(BL.validate(BL.data), []);
});

test("bring が数字でない", () => {
  const d = clone(); d.balance.bring = "5";
  assert.ok(BL.validate(d).some((m) => m.includes("bring")));
});

test("地図の種類と出現表IDの誤りを検出", () => {
  const d = clone();
  d.map.pre.push({ type: "item" }, { type: "battle", encounter: "Z_nothing" });
  d.map.boss.encounter = "Z_boss";
  const e = BL.validate(d).join("\n");
  assert.match(e, /"item"/); assert.match(e, /Z_nothing/); assert.match(e, /Z_boss/);
  d.map.pre = "x";
  assert.match(BL.validate(d).join("\n"), /pre・post が並びではありません/);
});

test("データファイルが読み込めていない場合も落ちずにエラーを返す", () => {
  const d = clone(); delete d.encounters;
  const e = BL.validate(d);
  assert.ok(e.some((m) => m.includes("data/enemies.js が読み込めていません")));
  assert.ok(BL.validate(undefined).length > 0);
});

test("出現表・進化先・シンボルの誤りを検出", () => {
  const d = clone();
  d.encounters.A_early.schedule[1] = ["B77"];
  d.cards.B02.evo = "B88"; d.cards.B05.fx = ["nope"];
  const e = BL.validate(d).join("\n");
  assert.match(e, /B77/); assert.match(e, /B88/); assert.match(e, /nope/);
});
