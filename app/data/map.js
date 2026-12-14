(function (BL) {
  BL.data = BL.data || {};
  // ランの地図の材料。ランのたびに、ここから3本の道の地図を作る（作り方は src/rules/run.js の R.genMap、決まりは docs/spec/map.md。2026-11-10 遼承認）
  //   ①first・⑨mid・⑯boss は固定。前半②〜⑧は pre、後半⑩〜⑮は post の袋を、道ごとに別々に並べる（体験の約束を守る並びだけ）。
  //   隣の2本で「そこまでに通った中身」が同じ切れ目にだけ、bridge の確率で橋をかける
  //   マスの書き方：
  //   type: "battle"（戦闘）／"cardget"（カードを1枚もらう）／"midboss"（エリート戦）／"boss"（ボス戦。勝てば完走）
  //         "itemget"（アイテム取得：戦闘用アイテムか小瓶を3つから1つ。前半に1つ置き、どの道でも1回通る。前半はカード獲得3つも残して16マス。2026-11-13 遼）
  //         "selection"（選択圧）／"survival"（生存圧）／"inherit"（継承）／"cull"（淘汰）
  //   encounter: battle・midboss・boss に必要。data/enemies.js の出現表のID
  //   label: 生存圧では必須。data/events.js の survival のどの候補から引くかを決める（「天候」「生き物」）
  BL.data.map = {
    lanes: 3,            // 道の数
    bridge: 0.5,         // 切れ目ごと・隣り合う道の組ごとに橋がかかる確率（仮置き）
    bonusInherit: 0.33,  // 前半の道1本だけ選択圧が継承に変わる地図の割合（並びが約束を破るときは変えない。仮置き）
    start: { type: "pick" }, // ①ピック（コインでカードを買う。2026-11-23 遼）。これで17マス
    first: { type: "battle", encounter: "act1_1" },
    mid: { type: "midboss", encounter: "act1_mid" },
    boss: { type: "boss", encounter: "act1_boss" },
    pre: [{ type: "battle", encounter: "act1_2" }, { type: "cardget" }, { type: "cardget" }, { type: "cardget" }, { type: "itemget" }, { type: "selection" }, { type: "survival", label: "天候" }],
    post: [{ type: "inherit" }, { type: "shop" }, { type: "battle", encounter: "A_late" }, { type: "selection" }, { type: "survival", label: "生き物" }, { type: "cull" }],
    // 一本道（検証用。2026-11-10 遼）：毎回この並びの1本道。0.3.49 までの Act1 の並び（docs/spec/alpha.md §4）
    line: [{ type: "pick" }, { type: "battle", encounter: "act1_1" }, { type: "cardget" }, { type: "selection" }, { type: "battle", encounter: "act1_2" }, { type: "cardget" },
      { type: "survival", label: "天候" }, { type: "cardget" }, { type: "midboss", encounter: "act1_mid" }, { type: "inherit" }, { type: "shop" },
      { type: "battle", encounter: "A_late" }, { type: "selection" }, { type: "survival", label: "生き物" }, { type: "cull" }, { type: "boss", encounter: "act1_boss" }]
  };
})(globalThis.BL = globalThis.BL || {});
