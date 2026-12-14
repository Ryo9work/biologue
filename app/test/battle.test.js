const { test, beforeEach } = require("node:test");
const assert = require("node:assert");
const BL = require("./load.js");
const R = BL.battle;

beforeEach(() => { BL.rng = () => 0; });

// 空の盤面から始める。敵の出現は遠い未来(50ターン目)だけにして邪魔を消す
function setup(mut) {
  const data = JSON.parse(JSON.stringify(BL.data));
  data.encounters.T = { name: "t", schedule: { 50: ["B01"] } };
  if (mut) mut(data);
  const s = R.create(data, ["B05", "B05", "B05", "B05"], "T");
  s.pf = [null, null, null, null, null]; s.ef = [null, null, null, null, null];
  return s;
}
const put = (s, side, i, id) => { const u = R.newUnit(s, id, side === s.pf ? "p" : "e"); side[i] = u; return u; };

test("通常攻撃と反撃", () => {
  const s = setup();
  const wolf = put(s, s.pf, 0, "B08"), bear = put(s, s.ef, 0, "B09");
  R.attackPhase(s, "p");
  assert.equal(bear.dmg, 2);
  assert.equal(s.pf[0], null); // 反撃3でオオカミ(体力3)が倒れる
  assert.ok(s.log.some((l) => l.text.includes("反撃")));
  assert.equal(wolf.dmg, 3);
});

test("直接攻撃で生命ゲージが押し引きされる", () => {
  const s = setup();
  put(s, s.pf, 0, "B05");
  R.attackPhase(s, "p");
  assert.deepEqual([s.eLife, s.pLife, s.dealt], [9, 11, 1]);
  put(s, s.ef, 1, "B05");
  R.attackPhase(s, "e");
  assert.deepEqual([s.eLife, s.pLife, s.taken], [10, 10, 1]);
});

test("飛翔は飛翔/対空でない正面を無視して本体へ", () => {
  const s = setup();
  put(s, s.pf, 0, "B16"); const mouse = put(s, s.ef, 0, "B05");
  R.attackPhase(s, "p");
  assert.equal(s.eLife, 9); assert.equal(mouse.dmg, 0);
});

test("対空/飛翔の正面は飛翔を止める", () => {
  for (const front of ["B11", "B16"]) {
    const s = setup();
    put(s, s.pf, 0, "B16"); const f = put(s, s.ef, 0, front);
    R.attackPhase(s, "p");
    assert.equal(s.eLife, 10, front); assert.equal(f.dmg > 0 || s.ef[0] === null, true);
  }
});

test("挑発は地上の直接攻撃を引き受ける", () => {
  const s = setup();
  put(s, s.pf, 0, "B05"); const snail = put(s, s.ef, 2, "B15");
  R.attackPhase(s, "p");
  assert.equal(snail.dmg, 1); assert.equal(s.eLife, 10);
});

test("生け贄は cost 体ちょうど必要で、召喚後に消える", () => {
  const s = setup();
  put(s, s.pf, 0, "B18"); put(s, s.pf, 1, "B18");
  s.hand = [{ id: "B12" }]; // コスト2
  assert.equal(R.summon(s, 0, [0], 2).ok, false);
  assert.equal(R.summon(s, 0, [0, 1, 3], 2).ok, false);
  assert.equal(s.hand.length, 1);
  const r = R.summon(s, 0, [0, 1], 2);
  assert.equal(r.ok, true);
  assert.equal(s.pf[0], null); assert.equal(s.pf[1], null);
  assert.equal(s.pf[2].id, "B12"); assert.equal(s.hand.length, 0);
});

test("株分け（四つ葉のクローバー）は1体で生け贄2体分。体の数はコストまで", () => {
  const s = setup();
  put(s, s.pf, 0, "B25"); put(s, s.pf, 1, "B18"); put(s, s.pf, 3, "B18");
  s.hand = [{ id: "B12" }, { id: "B05" }]; // コスト2、コスト1
  assert.equal(R.summon(s, 0, [0, 1, 3], 2).ok, false); // 3体はコスト2を超える
  assert.equal(R.summon(s, 0, [0], 2).ok, true); // 四つ葉1体でコスト2
  assert.equal(s.pf[1].id, "B18"); assert.equal(s.pf[2].id, "B12");
  assert.equal(R.summon(s, 0, [1], 0).ok, true); // 雑草は1体分のまま
});

test("生け贄にしたレーンに召喚できる。生け贄でない埋まったレーンには出せない", () => {
  const s = setup();
  put(s, s.pf, 0, "B18"); put(s, s.pf, 1, "B18");
  s.hand = [{ id: "B05" }]; // コスト1
  assert.equal(R.summon(s, 0, [0], 1).ok, false);
  const r = R.summon(s, 0, [0], 0);
  assert.equal(r.ok, true);
  assert.equal(s.pf[0].id, "B05"); assert.equal(s.pf[1].id, "B18");
});

test("敵の生命0で勝ち", () => {
  const s = setup(); s.eLife = 1; put(s, s.pf, 0, "B05");
  R.endTurn(s);
  assert.equal(s.result.win, true);
});

test("自分の生命0で負け", () => {
  const s = setup(); s.pLife = 1; put(s, s.ef, 0, "B05");
  R.endTurn(s);
  assert.equal(s.result.win, false);
});

test("今後の出現が無く敵が全滅していれば勝ち", () => {
  const s = setup((d) => { d.encounters.T.schedule = { 1: ["B01"] }; });
  s.ef = [null, null, null, null, null];
  R.endTurn(s);
  assert.equal(s.result.win, true);
  assert.match(s.result.reason, /いなくなった/);
});

test("maxTurns 到達で引き分け", () => {
  const s = setup(); s.turn = s.data.balance.maxTurns;
  R.endTurn(s);
  assert.equal(s.result.win, null);
});

test("balance.gaugeHalf を変えると開始時の生命が変わる", () => {
  const s = setup((d) => { d.balance.gaugeHalf = 7; });
  assert.deepEqual([s.pLife, s.eLife], [7, 7]);
});

test("自然の恵み：生け贄にすると召喚したカードの最大体力+1（無傷でも増える）", () => {
  const s = setup();
  put(s, s.pf, 0, "B20"); s.hand = [{ id: "B05" }]; // ネズミ（生け贄1）
  assert.ok(R.summon(s, 0, [0], 0).ok);
  assert.equal(R.curHp(s, s.pf[0]), BL.data.cards.B05.hp + 1);
});

test("共生：両隣に植物がいれば自分+2、植物はそれぞれ+1", () => {
  const s = setup();
  const a = put(s, s.pf, 0, "B20"), m = put(s, s.pf, 1, "B21"), b = put(s, s.pf, 2, "B20");
  assert.equal(R.maxHp(s, m), BL.data.cards.B21.hp + 2);
  assert.equal(R.maxHp(s, a), BL.data.cards.B20.hp + 1);
  assert.equal(R.maxHp(s, b), BL.data.cards.B20.hp + 1);
});

// 出現：予定のレーンに敵がいたら、後ろで待って空いた次のターンに同じレーンへ出る
test("予告：待っている敵が2体いれば先頭を見せ、出たら次を見せる（2026-11-13 遼）", () => {
  const s = setup(); s.wait[2] = ["B05", "B01"];
  let f = R.forecast(s); assert.equal(f.lanes[2], "B05"); assert.equal(f.wait[2], 1);
  s.wait[2].shift(); // 先頭が出られた
  f = R.forecast(s); assert.equal(f.lanes[2], "B01"); assert.equal(f.wait[2], 0);
});

test("出現：ふさがったレーンの敵は待ち、前が倒れた次のターンに出る", () => {
  const s = setup((d) => { d.encounters.T = { name: "t", schedule: { 2: ["B05"], 9: ["B01"] } }; });
  s.plan[2] = [{ id: "B05", lane: 3 }];
  put(s, s.ef, 3, "B09"); s.pLife = s.eLife = 99;
  R.endTurn(s);
  assert.deepEqual(s.wait[3], ["B05"]);
  assert.equal(R.forecast(s).lanes[3], "B05"); assert.equal(R.forecast(s).wait[3], 0); // 待っている敵を予告の枠に出し続ける
  assert.equal(R.forecast(s).plan[3], false); // 予定の敵ではないのでピンセットでは動かせない
  s.ef[3] = null; // 前の敵が倒れた
  R.endTurn(s);
  assert.equal(s.ef[3].id, "B05");
  assert.equal(s.wait[3].length, 0);
});
test("予告：同じターンの敵は別々のレーンに予定される", () => {
  const s = setup((d) => { d.encounters.T = { name: "t", schedule: { 2: ["B05", "B01"], 9: ["B01"] } }; });
  const fo = R.forecast(s);
  assert.equal(fo.lanes.filter(Boolean).length, 2);
});

test("変態：受けた傷は成体へ引き継ぐが、変態で死なず体力1は残る", () => {
  const s = BL.battle.create(BL.data, ["B05"], "A_early");
  s.ef = s.ef.map(() => null); s.plan = {}; s.wait = [[], [], [], [], []];
  const tad = BL.battle.newUnit(s, "B10", "p"); tad.dmg = 1; s.pf = [tad, null, null, null, null];
  const cat = BL.battle.newUnit(s, "B02", "p"); cat.dmg = 1; s.pf[3] = cat; // イモムシ体2→チョウ体1
  BL.battle.endTurn(s);
  assert.equal(s.pf[0].id, "B11"); assert.equal(s.pf[0].dmg, 1);
  assert.equal(s.pf[3].id, "B03"); assert.equal(BL.battle.curHp(s, s.pf[3]), 1);
});

test("出現：予告の敵は敵の攻撃の直前に出て、そのターンのうちに攻撃する", () => {
  const s = setup((d) => { d.encounters.T = { name: "t", schedule: { 2: ["B05"], 9: ["B01"] } }; });
  s.plan[2] = [{ id: "B05", lane: 3 }]; s.pLife = s.eLife = 99;
  R.endTurn(s);
  assert.equal(s.ef[3].id, "B05");
  assert.equal(s.taken, R.atkOf(s, s.ef[3]));
  assert.equal(s.turn, 2);
});

test("攻撃力0：攻撃せず、正面の敵から反撃も受けない", () => {
  const s = setup(); s.pLife = s.eLife = 99;
  const bug = put(s, s.pf, 0, "B04"); const weed = put(s, s.ef, 0, "B18");
  R.attackPhase(s, "e");
  assert.equal(bug.dmg, 0); assert.equal(weed.dmg, 0);
  assert.equal(s.taken, 0);
});

test("腐土の贈り物：生け贄は全部倒れてから召喚、その後に1体ごとに+1（召喚したカードも対象）", () => {
  const s = setup();
  put(s, s.pf, 0, "B22"); put(s, s.pf, 1, "B22");
  s.hand = [{ id: "B12" }]; // コスト2
  assert.equal(R.summon(s, 0, [0, 1], 0).ok, true);
  assert.equal(s.pf[0].hpUp, 2); // 場に残るのは召喚したカードだけなので2回とも届く
});

test("腐土の贈り物：同時に倒れた仲間には配らない", () => {
  const s = setup();
  const w = put(s, s.pf, 0, "B22"), m = put(s, s.pf, 1, "B05"), keep = put(s, s.pf, 2, "B05");
  w.dmg = 9; m.dmg = 9;
  R.removeDead(s, s.pf, null);
  assert.equal(keep.hpUp, 1); assert.equal(m.hpUp, 0);
});

// 勝ちが見えたら切り上げる：もう敵が出てこず、何もしなくても毎回勝つ時だけ、勝った終わりの状態を返す
test("切り上げの判定（sureWin）", () => {
  const s = setup((d) => { d.encounters.T.schedule = {}; });
  put(s, s.pf, 0, "B08"); put(s, s.ef, 1, "B05"); // オオカミ2が本体へ、ネズミ1が本体へ。押し合いで勝つ
  const w = R.sureWin(s);
  assert.equal(w && w.result.win, true);
  assert.equal(s.result, null); // 本物の戦闘は進めない
  assert.equal(s.turn, 1);
  // 聞くのはベルの後、相手の攻撃の前に1回だけ（2026-11-25 遼）。召喚・アイテムでは聞かない
  const t = setup((d) => { d.encounters.T.schedule = {}; }); put(t, t.pf, 0, "B08"); put(t, t.ef, 1, "B05");
  t.wantOffer = true; t.anim = []; t.hand = [{ id: "B18" }]; assert.ok(R.summon(t, 0, [], 4).ok);
  assert.ok(!t.anim.some((e) => e.k === "offer"));
  t.anim = []; R.endTurn(t);
  const k = t.anim.findIndex((e) => e.k === "offer"), own = t.anim.map((e) => e.owner);
  assert.ok(k >= 0 && t.anim.filter((e) => e.k === "offer").length === 1);
  assert.ok(own.lastIndexOf("p") < k && own.indexOf("e") > k && t.anim[k].win.result.win);
  t.wantOffer = false; t.anim = []; R.endTurn(t); assert.ok(!t.anim.some((e) => e.k === "offer"));
  s.pf[0] = null; put(s, s.ef, 2, "B09"); // 味方がいなければ負けるので出さない
  assert.equal(R.sureWin(s), null);
  const later = setup(); put(later, later.pf, 0, "B08"); // 50ターン目に敵が残っている
  assert.equal(R.sureWin(later), null);
});

test("反撃で倒しても狩りで攻撃力+1", () => {
  const s = setup();
  const wolf = put(s, s.pf, 0, "B08"); put(s, s.ef, 0, "B05");
  R.attackPhase(s, "e");
  assert.equal(s.ef[0], null); // オオカミの反撃でネズミが倒れる
  assert.equal(wolf.huntBonus, 1);
});

test("毒：攻撃した相手に毒が付き、その持ち主の次のターンの終わりに効く", () => {
  const s = setup();
  const mouse = put(s, s.pf, 0, "B05"); put(s, s.ef, 0, "B24"); // ネズミ(1/1)がベニテングタケ(0/2)を攻撃
  R.attackPhase(s, "p");
  assert.equal(mouse.poison, 1); assert.equal(mouse.dmg, 0); // 付いたターンには効かない
  R.attackPhase(s, "e"); assert.equal(mouse.dmg, 0); // 相手のターンでも効かない
  R.attackPhase(s, "p"); // 自分の次のターンの終わりに効く
  assert.equal(s.pf[0], null);
});

test("毒：毒持ちがその戦闘で倒れても1つだけ付き、重ねて溜まる。効いたら消える", () => {
  const s = setup();
  const bear = put(s, s.pf, 0, "B09"); put(s, s.ef, 0, "B24");
  R.attackPhase(s, "p"); // ヒグマ(3)がベニテングタケを倒す
  assert.equal(s.ef[0], null); assert.equal(bear.poison, 1);
  R.attackPhase(s, "e");
  put(s, s.ef, 0, "B24");
  R.attackPhase(s, "p"); // 前の毒1が効き、新しく1つ付く
  assert.equal(bear.dmg, 1); assert.equal(bear.poison, 1);
});

test("毒：奇襲で毒持ちに当てても、毒持ちが奇襲しても毒が付く（2026-11-13 遼）", () => {
  const s = setup(); s.phase = "main";
  put(s, s.ef, 0, "B24"); put(s, s.pf, 3, "B05"); put(s, s.pf, 4, "B05");
  s.hand = [{ id: "B07" }]; // ノネコ（奇襲）が出て、相手の場で唯一のベニテングタケに当てる
  assert.equal(R.summon(s, 0, [3, 4], 1).ok, true);
  assert.equal(s.pf[1].poison, 1);
  const t = setup(); t.phase = "main";
  const mouse = put(t, t.ef, 0, "B05"); put(t, t.pf, 4, "B05");
  t.hand = [{ id: "B24", fx: ["ambush"] }]; // 奇襲を受け継いだベニテングタケ
  assert.equal(R.summon(t, 0, [4], 1).ok, true);
  assert.equal(mouse.poison, 1);
});

test("普通のクローバー2体を同時に生け贄にすると、先に選んだ1枚が四つ葉に変わる。1体だけ・四つ葉まじりでは起きない", () => {
  const s = setup();
  const once = (ids) => { // ids：生け贄にするカード（レーン0から順に置く）
    s.pf = [null, null, null, null, null];
    const sps = ids.map((id, i) => { const sp = { id }; put(s, s.pf, i, id).sp = sp; return sp; });
    s.hand = [{ id: "B23" }]; // コスト2
    return { r: R.summon(s, 0, ids.length > 2 ? [0, 1] : ids.map((_, i) => i), 4), sps };
  };
  let { r, sps } = once(["B19", "B19"]);
  assert.deepEqual(r.grown, ["B25"]); assert.equal(sps[0].id, "B25"); assert.equal(sps[0].adapted, true); assert.equal(sps[1].id, "B19");
  ({ r, sps } = once(["B19", "B25"])); assert.deepEqual(r.grown, []); assert.equal(sps[0].id, "B19");
  ({ r, sps } = once(["B25", "B25"])); assert.deepEqual(r.grown, []);
  ({ r, sps } = once(["B19", "B18"])); assert.deepEqual(r.grown, []);
});

test("四つ葉に変わったクローバーは四つ葉として墓地へ行き、記録は「生け贄→変わった」の順。断ると墓地もクローバーに戻る（2026-11-24 遼）", () => {
  const s = setup(); s.grave.p = [];
  const a = { id: "B19" }; put(s, s.pf, 0, "B19").sp = a; put(s, s.pf, 1, "B19").sp = { id: "B19" }; s.hand = [{ id: "B23" }];
  const n = s.log.length; R.summon(s, 0, [0, 1], 4);
  assert.deepEqual(s.grave.p, ["B19", "B25"]); // 変わった姿が一番上（2026-11-25 遼）
  const t = s.log.slice(n).map((l) => l.text);
  assert.ok(t.findIndex((x) => x.startsWith("🍀")) > t.findIndex((x) => x.startsWith("生け贄：")));
  BL.run.declineAdapt(BL.data, a, null, s.grave.p); assert.deepEqual(s.grave.p, ["B19", "B19"]);
});

test("ランのクローバーは1体ずつ生け贄にしても、合計3回目で四つ葉に変わる", () => {
  const s = setup(), sp = { id: "B19" };
  for (let k = 1; k <= 3; k++) {
    s.pf = [null, null, null, null, null]; put(s, s.pf, 0, "B19").sp = sp;
    s.hand = [{ id: "B05" }];
    assert.deepEqual(R.summon(s, 0, [0], 0).grown, k === 3 ? ["B25"] : []);
  }
  assert.equal(sp.id, "B25");
});

test("裏のルール：獣族がアナウサギを生け贄にするとウサギ肉。獣族以外では出ない", () => {
  const s = setup();
  s.pf = [null, null, null, null, null]; put(s, s.pf, 0, "B06"); put(s, s.pf, 1, "B06"); put(s, s.pf, 2, "B18");
  s.hand = [{ id: "B08" }]; // オオカミ（獣・コスト3）
  assert.equal(R.summon(s, 0, [0, 1, 2], 0).meat, 2);
  s.pf = [null, null, null, null, null]; put(s, s.pf, 0, "B06"); put(s, s.pf, 1, "B06");
  s.hand = [{ id: "B23" }]; // オーク（草）
  assert.equal(R.summon(s, 0, [0, 1], 0).meat, 0);
});

test("ウサギ肉：味方の体力は上限まで、生命は真ん中まで1回復", () => {
  const s = setup(); s.phase = "main";
  const w = put(s, s.pf, 0, "B08"); w.dmg = 1;
  assert.equal(R.useItem(s, "meat", { owner: "p", lane: 0 }), true); assert.equal(w.dmg, 0);
  assert.equal(R.useItem(s, "meat", { owner: "p", lane: 0 }), false); // 減っていなければ使えない
  const half = s.data.balance.gaugeHalf; s.pLife = half - 1; s.eLife = half + 1;
  assert.equal(R.useItem(s, "meat", { life: true }), true); assert.equal(s.pLife, half);
  assert.equal(R.useItem(s, "meat", { life: true }), false);
});

test("敵が出た瞬間に予告列から消える（出現の演出中に残らない）", () => {
  const s = setup(); s.ef = s.ef.map(() => null); s.wait = [[], [], [], [], []];
  s.plan[s.turn + 1] = [{ id: "B05", lane: 1 }, { id: "B05", lane: 3 }];
  s.anim = [];
  R.endTurn(s);
  const sp = s.anim.filter((e) => e.k === "spawn" && e.view.ef[1] && e.view.ef[1].id === "B05");
  assert.ok(sp.length);
  assert.equal(sp[0].view.fc.lanes[1], null);
});

test("ハサミ：敵でも味方でも場の1体をすぐ破壊する", () => {
  const s = setup();
  put(s, s.ef, 1, "B09"); put(s, s.pf, 2, "B08");
  assert.equal(R.useItem(s, "scissors", { owner: "e", lane: 1 }), true);
  assert.equal(s.ef[1], null);
  assert.equal(R.useItem(s, "scissors", { owner: "p", lane: 2 }), true);
  assert.equal(s.pf[2], null);
  assert.equal(R.useItem(s, "scissors", { owner: "e", lane: 0 }), false); // 空きマスには使えない
});

test("餌：味方1体の攻撃力・体力+2。その戦闘の間だけ（ランの個体は変わらない）、敵には使えない", () => {
  const s = setup();
  const sp = BL.run.spec("B08"), w = R.newUnit(s, "B08", "p", sp); s.pf[0] = w; put(s, s.ef, 0, "B09");
  const a = R.atkOf(s, w), h = R.curHp(s, w);
  assert.equal(R.useItem(s, "bait", { owner: "p", lane: 0 }), true);
  assert.equal(R.atkOf(s, w), a + 2);
  assert.equal(R.curHp(s, w), h + 2);
  assert.deepEqual([sp.atk, sp.hp, sp.ups], [0, 0, 0]);
  assert.equal(R.useItem(s, "bait", { owner: "e", lane: 0 }), false);
});

test("ピンセット：同じ列の中で動かす・入れ替える。予告列の敵も動かせる", () => {
  const s = setup();
  const a = put(s, s.pf, 0, "B08"), b = put(s, s.pf, 3, "B05");
  assert.equal(R.useItem(s, "tweezers", { owner: "p", row: "f", lane: 0, to: 3 }), true);
  assert.equal(s.pf[3], a); assert.equal(s.pf[0], b);
  assert.equal(R.useItem(s, "tweezers", { owner: "p", row: "f", lane: 1, to: 2 }), false); // 空きマスはつまめない
  s.plan[s.turn + 1] = [{ id: "B09", lane: 2 }];
  assert.equal(R.useItem(s, "tweezers", { owner: "e", row: "q", lane: 2, to: 4 }), true);
  assert.equal(R.forecast(s).lanes[4], "B09");
  assert.equal(R.useItem(s, "tweezers", { owner: "p", row: "q", lane: 4, to: 0 }), false); // 自分には予告列がない
});

test("標本瓶：相手の墓地の1枚を瓶へ、割ると手札に", () => {
  const s = setup();
  s.grave.e = ["B01", "B09"];
  assert.equal(R.useItem(s, "jar", { grave: 1 }), true);
  assert.deepEqual(s.grave.e, ["B01"]); assert.equal(s.jar, "B09");
  const n = s.hand.length;
  assert.equal(R.breakJar(s), true);
  assert.equal(s.hand.length, n + 1); assert.equal(s.hand[n].id, "B09"); assert.equal(s.jar, null);
  s.grave.p = ["B05"]; s.grave.e = []; // 自分の墓地からは取れない（シャベルの役目）
  assert.equal(R.useItem(s, "jar", { side: "p", grave: 0 }), false);
  assert.deepEqual(s.grave.p, ["B05"]);
});

test("シャベル：自分の墓地からランダムに2枚を手札へ（空なら使えない）", () => {
  const s = setup();
  assert.equal(R.useItem(s, "shovel"), false);
  s.grave.p = ["B01", "B05", "B09"];
  const n = s.hand.length;
  assert.equal(R.useItem(s, "shovel"), true);
  assert.equal(s.hand.length, n + 2); assert.equal(s.grave.p.length, 1);
  assert.deepEqual(s.hand.slice(n).map((x) => x.id).concat(s.grave.p).sort(), ["B01", "B05", "B09"]);
  s.grave.p = ["B01"]; assert.equal(R.useItem(s, "shovel"), true); assert.deepEqual(s.grave.p, []); // 1枚しかなければ1枚
});

test("生命のスープ：3回復。開始時の真ん中より上には行かない", () => {
  const s = setup(), half = s.data.balance.gaugeHalf;
  assert.equal(R.useItem(s, "soup"), false); // 減っていない
  s.pLife = half - 5; s.eLife = half + 5;
  assert.equal(R.useItem(s, "soup"), true); assert.equal(s.pLife, half - 2); assert.equal(s.eLife, half + 2);
  assert.equal(R.useItem(s, "soup"), true); assert.equal(s.pLife, half); assert.equal(s.eLife, half);
});


test("ラベル：自分の側の、貼った種族のカードだけに効く（攻撃+1・シンボル）", () => {
  const s = setup();
  const wolf = put(s, s.pf, 0, "B08"), mouse = put(s, s.pf, 1, "B05"), bear = put(s, s.ef, 0, "B09"), ant = put(s, s.pf, 2, "B01");
  const a = R.atkOf(s, wolf), b = R.atkOf(s, bear), c = R.atkOf(s, ant);
  s.labels = { 獣: ["atk", "flying"] };
  assert.equal(R.atkOf(s, wolf), a + 1); assert.ok(R.hasFx(s, mouse, "flying"));
  assert.equal(R.atkOf(s, bear), b); assert.equal(R.hasFx(s, bear, "flying"), false); // 敵の獣には効かない
  assert.equal(R.atkOf(s, ant), c); // 別の種族
});

test("カードに貼ったラベル：そのカードだけに効く。テラリウムと同じラベルなら2つ分（2026-11-24 遼）", () => {
  const s = setup();
  const w1 = put(s, s.pf, 0, "B08"), w2 = put(s, s.pf, 1, "B08"); w1.sp = { id: "B08", label: "atk" }; w2.sp = { id: "B08" };
  const a = R.atkOf(s, w2);
  assert.equal(R.atkOf(s, w1), a + 1); assert.equal(R.atkOf(s, w2), a);
  w2.sp.label = "flying"; assert.ok(R.hasFx(s, w2, "flying")); assert.equal(R.hasFx(s, w1, "flying"), false);
  s.labels = { 獣: ["atk"] }; assert.equal(R.atkOf(s, w1), a + 2); assert.equal(R.atkOf(s, w2), a + 1);
});

test("虫取り網：相手の盤の昆虫族1体を手札へ（墓地には行かない）。虫でない・自分の側には使えない", () => {
  const s = setup();
  put(s, s.ef, 0, "B01"); put(s, s.ef, 1, "B09"); put(s, s.pf, 0, "B01");
  const n = s.hand.length;
  assert.equal(R.useItem(s, "net", { owner: "e", lane: 1 }), false); // ヒグマ
  assert.equal(R.useItem(s, "net", { owner: "p", lane: 0 }), false); // 自分の側の虫には使えない
  assert.equal(R.useItem(s, "net", { owner: "e", lane: 0 }), true);
  assert.equal(s.ef[0], null); assert.equal(s.hand.length, n + 1); assert.equal(s.hand[n].id, "B01"); assert.deepEqual(s.grave.e, []);
});

test("統率：両隣の獣族の攻撃+1。獣族以外・離れた味方・敵には効かない（2026-11-13 BCI・遼）", () => {
  const s = setup();
  put(s, s.pf, 1, "B26"); const a = put(s, s.pf, 0, "B05"), b = put(s, s.pf, 2, "B04"), far = put(s, s.pf, 4, "B05"), foe = put(s, s.ef, 0, "B05");
  assert.deepEqual([a, b, far, foe].map((u) => R.atkOf(s, u)), [2, 1, 1, 1]); // b はバッタ（昆虫）
});

test("自分のオオカミは1回の戦闘で3体目を倒すとアルファに（画面のない時はすぐ変わる）。傷と狩りの上乗せは残り、ランの個体も変わる。敵のオオカミは変わらない（2026-11-13 BCI）", () => {
  const s = setup();
  const sp = { id: "B08", atk: 0, hp: 0, cost: 0, fx: [] };
  const w = R.newUnit(s, "B08", "p", sp); s.pf[0] = w; w.dmg = 1;
  for (let k = 1; k <= 3; k++) {
    assert.equal(w.id, "B08"); put(s, s.ef, 0, "B05"); R.attackPhase(s, "p"); assert.equal(s.ef[0], null);
  }
  assert.equal(s.pf[0], w); assert.equal(w.id, "B26"); assert.equal(w.dmg, 1); assert.equal(w.huntBonus, 3);
  assert.equal(sp.id, "B26"); assert.ok(sp.adapted);
  assert.equal(R.atkOf(s, w), 3 + 3); // アルファの3＋狩り3
  const e = setup(), ew = put(e, e.ef, 0, "B08");
  for (let k = 0; k < 3; k++) { put(e, e.pf, 0, "B05"); R.attackPhase(e, "e"); }
  assert.equal(ew.id, "B08");
});

test("こぐま：場で2ターン経つとヒグマに。傷は残る（2026-11-13 BCI）", () => {
  const s = setup(), c = put(s, s.ef, 0, "B28"); c.dmg = 1;
  R.endTurn(s); assert.equal(c.id, "B28");
  R.endTurn(s); assert.equal(s.ef[0], c); assert.equal(c.id, "B09"); assert.equal(c.dmg, 1);
  assert.equal(R.hasFx(s, c, "wrath"), false); // 母の怒りは無くなる
});

test("母の怒り：こぐまが倒れると、同じ側のクマの仲間（ヒグマ・こぐま）の攻撃+2。他のカードには付かない（2026-11-13 BCI）", () => {
  const s = setup();
  put(s, s.pf, 0, "B08"); put(s, s.ef, 0, "B28");
  const bear = put(s, s.ef, 2, "B09"), cub = put(s, s.ef, 3, "B28"), mouse = put(s, s.ef, 4, "B05");
  R.attackPhase(s, "p");
  assert.equal(s.ef[0], null);
  assert.deepEqual([bear, cub, mouse].map((u) => u.atkUp), [2, 2, 0]);
});

test("変わる先のないカードが変態を継承したら、攻撃力・体力+1だけ（1回。2026-11-13 遼）", () => {
  const s = setup(); s.phase = "main";
  const u = put(s, s.pf, 0, "B05"); u.sp = { id: "B05", fx: ["metamorph"] };
  const fx = R.hasFx(s, u, "metamorph"); assert.ok(fx);
  R.endTurn(s); R.endTurn(s);
  assert.equal(s.pf[0], u); assert.equal(u.id, "B05"); assert.equal(R.atkOf(s, u), 2); assert.equal(R.maxHp(s, u), 2);
});

test("特殊適応を断ると元に戻り、そのランではもう変わらない（2026-11-13 遼）", () => {
  const s = setup(), sp = { id: "B19" };
  const once = () => { s.pf = [null, null, null, null, null]; put(s, s.pf, 0, "B19").sp = sp; put(s, s.pf, 1, "B19").sp = { id: "B19" }; s.hand = [{ id: "B23" }]; return R.summon(s, 0, [0, 1], 4); };
  assert.deepEqual(once().grown, ["B25"]);
  BL.run.declineAdapt(BL.data, sp); assert.equal(sp.id, "B19"); assert.ok(!sp.adapted);
  assert.deepEqual(once().grown, ["B25"]); // もう1枚の方が変わる
  const m = { id: "B27", fx: [] }, rec = { grown: "B27" };
  BL.run.declineAdapt(BL.data, m, rec); assert.equal(m.id, "B02"); assert.deepEqual(m.fx, ["poison"]); assert.equal(rec.grown, null);
});

test("画面では3体目を倒した攻撃の後で戦闘を止めて聞き、答えてから続ける。断ればオオカミの数値のまま（2026-11-13 遼）", () => {
  const go = (yes) => {
    const s = setup(); s.anim = []; s.phase = "main";
    const sp = { id: "B08", atk: 0, hp: 0, cost: 0, fx: [] }, w = R.newUnit(s, "B08", "p", sp); s.pf[0] = w; w.kills = 2;
    put(s, s.ef, 0, "B05"); const foe = put(s, s.ef, 1, "B23"); put(s, s.pf, 1, "B05"); // レーン2は続きで攻撃する
    R.endTurn(s);
    assert.equal(s.phase, "ask"); assert.equal(s.ask.id, "B26"); assert.equal(w.id, "B08"); assert.equal(foe.dmg, 0); // レーン2はまだ攻撃していない
    R.answerAdapt(s, yes);
    assert.equal(s.phase, "main"); assert.ok(foe.dmg > 0); // 続きが進んだ
    return { w, sp };
  };
  let { w, sp } = go(false); assert.equal(w.id, "B08"); assert.equal(sp.id, "B08"); assert.ok(sp.noAdapt);
  ({ w, sp } = go(true)); assert.equal(w.id, "B26"); assert.equal(sp.id, "B26"); assert.ok(sp.adapted);
});

// BATのrun-006：3ターン目に「残り1体」と出たのに何も出なかった。そのターンの敵は前のターンの終わりにもう出ている
test("このあと出てくる敵の数に、もう出た敵を数えない", () => {
  const s = BL.battle.create(BL.data, ["B05", "B05", "B05"], "act1_2"), sch = BL.data.encounters.act1_2.schedule;
  const later = (t) => Object.keys(sch).filter((k) => +k > t).reduce((a, k) => a + sch[k].length, 0);
  assert.strictEqual(R.spawnsLeft(s), later(1));
  while (s.turn < 3 && s.phase === "main") R.endTurn(s);
  if (s.phase === "main") assert.strictEqual(R.spawnsLeft(s) - s.wait.reduce((a, q) => a + q.length, 0), later(3));
});

// 2026-11-24 遼：戦闘開始から場にいる敵の幼体は、1ターン目は幼体のまま。2ターン目の始めに変態する
test("最初からいる敵の幼体は1ターン目に変態しない", () => {
  const s = BL.battle.create(BL.data, ["B05", "B05", "B05"], "act1_2");
  assert.deepStrictEqual(s.ef.filter(Boolean).map((u) => u.id).sort(), ["B02", "B10"]);
  R.endTurn(s);
  assert.ok(s.ef.some((u) => u && u.id === "B03") && s.ef.some((u) => u && u.id === "B11"), "2ターン目にはチョウとアマガエル");
});
