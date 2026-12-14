const { test } = require("node:test");
const assert = require("node:assert");
// 手持ちの保存先を、BATの本物の保存先ではなく一時フォルダにする（テストがBATの手持ちを読んだり書いたりしないように）
process.env.TEXTPLAY_DIR = require("node:fs").mkdtempSync(require("node:path").join(require("node:os").tmpdir(), "textplay-"));
const { replay, options, scene, keep, COL } = require("../tools/textplay.js");

// 文字で遊ぶ道具：諦めずに番号を選び続けるとランが終わり、保存した手の並びを再生すると同じ場面に戻る
test("文字で遊ぶ道具：ランを最後まで遊べて、再生すると同じ場面になる", () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const st = { seed, started: "2026-11-10T00:00:00.000Z", moves: [] };
    let g = replay(st), pick = seed;
    for (let i = 0; i < 3000 && g.run.phase !== "done"; i++) {
      const o = options(g).filter((x) => x.key !== "giveup" && x.key !== "reset" && x.key !== "cancel" && x.key !== "back" && x.key !== "dsno" && x.key !== "icancel" && x.key !== "regrab");
      assert.ok(o.length, scene(g));
      const x = o[(pick = (pick * 31 + 7) % 9973) % o.length]; // 決まった並びで選ぶ（テストを毎回同じにする）
      g.offer = false; g.msg = []; x.go(); st.moves.push(x.key);
      if (i % 50 === 0) assert.equal(scene(replay(st)), scene(g));
    }
    assert.equal(g.run.phase, "done");
    assert.equal(scene(replay(st)), scene(g));
  }
});

// 画面版で選べることはテキスト版でも選べる（2026-11-23 遼）：狙って起こしにくい2つを直接確かめる
const BL = require("./load.js");
const toBattle = () => { // 最初の戦闘まで進めた状態
  const st = { seed: 1, started: "2026-11-23T00:00:00.000Z", moves: [] }, g = replay(st);
  while (!g.run.battle) { const o = options(g).find((x) => /^(b|ok|p|go|leave)/.test(x.key)); o.go(); }
  return g;
};
test("テキスト版：オオカミが3体目を倒すと戦闘が止まって聞かれ、答えると続きが進む", () => {
  for (const yes of [false, true]) {
    const g = toBattle(), s = g.run.battle, B = BL.battle, put = (side, i, id) => (side[i] = B.newUnit(s, id, side === s.pf ? "p" : "e"));
    s.pf = [null, null, null, null, null]; s.ef = [null, null, null, null, null]; s.plan = {}; s.wait = [[], [], [], [], []];
    const sp = { id: "B08", atk: 0, hp: 0, cost: 0, fx: [] }, w = B.newUnit(s, "B08", "p", sp); s.pf[0] = w; w.kills = 2;
    put(s.ef, 0, "B05"); const foe = put(s.ef, 1, "B23"); put(s.pf, 1, "B05");
    options(g).find((x) => x.key.startsWith("end")).go();
    assert.equal(s.phase, "ask"); assert.match(scene(g), /特殊適応/);
    assert.deepEqual(options(g).map((x) => x.label), ["適応する", "適応しない"]);
    options(g)[yes ? 0 : 1].go();
    assert.notEqual(s.phase, "ask"); assert.ok(foe.dmg > 0); assert.equal(sp.id, yes ? "B26" : "B08");
  }
});
test("テキスト版：持ち物がいっぱいの時は、手放す1つを選んで入れ替えられる", () => {
  const g = toBattle(), run = g.run; run.battle = null; run.phase = "item";
  run.items = ["bait", "soup", "net"]; run.ev = { cands: ["scissors", "L:atk", "vialAtk"], got: null, dropped: null };
  options(g).find((x) => x.key === "iscissors").go();
  options(g).find((x) => x.key === "d1").go();
  assert.deepEqual(run.items, ["bait", "scissors", "net"]); assert.equal(run.phase, "map");
});

// テキスト版のチュートリアル（2026-11-24 遼）：案内どおりの手だけで、戦闘→特殊適応と最後まで進み、どちらも勝つ。四つ葉にも変わる
test("テキスト版のチュートリアル：案内どおりに最後まで進める", () => {
  const st = { seed: 1, started: "2026-11-24T00:00:00.000Z", tut: "battle", moves: [] }, g = replay(st);
  const wins = [];
  for (let i = 0; i < 300; i++) {
    const o = options(g); if (!o.length) break;
    assert.ok(o.length <= 2, scene(g)); // 案内のある場面は、選べる手が案内の1つに絞られている
    const s = g.run.battle; if (s.result && !wins.includes(g.tut.kind)) { assert.ok(s.result.win, scene(g)); wins.push(g.tut.kind); }
    g.msg = []; o[0].go(); st.moves.push(o[0].key);
  }
  assert.deepStrictEqual(wins, ["battle", "clover"]);
  assert.ok(g.run.battle.log.some((l) => l.text.includes("四つ葉のクローバー に変わった")), "四つ葉に変わった");
  assert.equal(scene(replay(st)), scene(g));
});

// 実験机のチュートリアル（2026-11-26 遼）：案内どおりの手だけで最後まで進み、貼り直したラベルは前のが消え、ラベル付きの元を選ぶと「引き継げません」が出る
test("テキスト版の実験机のチュートリアル：案内どおりに最後まで進める", () => {
  const st = { seed: 1, started: "2026-11-26T00:00:00.000Z", tut: "desk", moves: [] }, g = replay(st);
  for (let i = 0; i < 100; i++) { const o = options(g); if (!o.length) break; assert.equal(o.length, 1, scene(g)); g.msg = []; o[0].go(); st.moves.push(o[0].key); }
  const run = g.run, wolf = run.deck[0];
  assert.equal(wolf.atk, 1); assert.equal(wolf.label, "ambush"); assert.equal(run.terrs[0].label, "hp"); assert.deepEqual(run.sheet, []); // 「攻撃+1」は消えた
  assert.ok(scene(g).includes("引き継げません") && scene(g).includes("チュートリアル完了"), scene(g));
  assert.equal(scene(replay(st)), scene(g));
});

// ランの終わりに持ち帰ったカード（ボスのドロップ・特殊適応）は、次のランの手持ちに入る（2026-11-24 遼・BCI：BATの008〜010）
test("テキスト版：持ち帰ったカードが次のランの持ち込み候補に出る", () => {
  const fs = require("node:fs"), D = BL.data;
  const alpha = D.cards[Object.keys(D.cards).find((id) => D.cards[id].killEvo)].killEvo, drop = D.balance.bossDrop.id; // オオカミ→アルファ、ボスのドロップ
  const g = replay({ seed: 1, started: "2026-11-24T00:00:00.000Z", moves: [] });
  assert.ok(!g.col[alpha] && !g.col[drop]);
  Object.assign(g.run, { drop, cardLost: [], deck: [{ id: alpha, adapted: true }], lost: [] });
  keep(g);
  const h = replay({ seed: 2, started: "2026-11-24T00:00:00.000Z", moves: [] });
  assert.equal(h.col[alpha], 1); assert.equal(h.col[drop], 1);
  assert.ok(options(h).some((o) => o.key === "b" + alpha));
  fs.unlinkSync(COL); // 次のテストは新しいプレイヤーの手持ちから
});

// ランの途中で手持ちが変わっても続きを開け、終わった時は変わった後の手持ちに足す（2026-11-25 遼）
test("テキスト版：途中で reset しても続きを遊べて、reset は打ち消されない", () => {
  const fs = require("node:fs");
  const st = { seed: 1, started: "2026-11-25T00:00:00.000Z", col: { B26: 1 }, moves: ["bB26"] };
  fs.writeFileSync(COL, JSON.stringify({ B01: 2 }));
  const g = replay(st);
  assert.deepStrictEqual(g.ui.bring, ["B26"]);
  Object.assign(g.run, { drop: "B26", cardLost: [], deck: [], lost: [] });
  keep(g);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(COL, "utf8")), { B01: 2, B26: 1 });
  fs.unlinkSync(COL);
});
