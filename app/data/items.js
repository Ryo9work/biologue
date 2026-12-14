(function (BL) {
  BL.data = BL.data || {};
  // 戦闘用アイテム（docs/spec/items.md §1）。押す→対象を選ぶ→使うと消える。数値は仮置き。
  // 絵は assets/items/{キー}.png に置けば四角の中に出る（無いあいだは名前だけ）
  // target：own＝自分の盤／any＝敵味方どちらの盤でも／move＝動かす1体と行き先／grave＝相手の墓地の1枚／bug＝相手の盤の昆虫族1体／self＝押すだけで使う
  BL.data.items = {
    tweezers: { n: "ピンセット", desc: "敵か味方の1体を同じ列の好きなマスへ動かす（いる所なら入れ替え）。敵は盤と予告列、味方は盤の中だけ", target: "move" },
    jar: { n: "標本瓶", desc: "相手の墓地の1枚を瓶に入れる。瓶を押すと割れて手札に加わる（この試合の間だけ）", target: "grave" },
    scissors: { n: "ハサミ", desc: "場のカード1枚をすぐ破壊する", target: "any" },
    net: { n: "虫取り網", desc: "相手の盤にいる虫（昆虫族）1体を捕まえて、自分の手札に加える", target: "bug" },
    bait: { n: "餌", desc: "味方1体の攻撃力と体力を+2（この戦闘の間だけ）", target: "own" },
    shovel: { n: "シャベル", desc: "自分の墓地からランダムに2枚を手札に加える", target: "self" },
    // hidden：報酬・商店には出ない（獣族がアナウサギを生け贄にした時だけ手に入る裏のアイテム。2026-11-13 遼）
    meat: { n: "ウサギ肉", desc: "味方1体の体力か、自分の生命を1回復する（体力は上限まで、生命は真ん中まで）", target: "own", hidden: true },
    soup: { n: "生命のスープ", desc: "自分の生命を3回復する（戦闘開始時の真ん中まで）", target: "self" },
  };

  // テラリウムに貼るラベル（docs/spec/items.md §2）。キー＝効果キー（atk・hp はステータス+1）。絵は assets/labels/{キー}.png
  // tier：T1よく出る〜T3まれ。値段と出る率は balance.shop・balance.mysteryLabel（仮置き）
  BL.data.labels = { ambush: 3, hunt: 3, flying: 3, atk: 3, hidden: 2, swarm: 2, symbiosis: 2, blessing: 2, hp: 2,
    alert: 1, reach: 1, humusgift: 1, taunt: 1, lead: 3 }; // 不変（immutable）は外した。貼っても得にならないため（2026-11-24 遼）
  // 商店にだけ並ぶラベル（「？」のステッカーには出ない。2026-11-13 遼）
  BL.data.shopOnlyLabels = ["lead"];

  // テラリウム：種族ごとの瓶。絵は assets/terrariums/terrarium_{キー}.png（§2）
  BL.data.terrariums = { 草: "plant", 菌: "decomposer", 獣: "beast", 鳥: "bird", 爬虫: "herptile", 魚: "fish", 昆虫: "bug" };

  // 実験用アイテム（§3）：実験机でデッキの1枚に使い、ランの間ずっと効く。アンプルは中身が未決のため、まだ作らない
  BL.data.vials = {
    vialAtk: { n: "攻撃力の小瓶", desc: "カード1枚の攻撃力+1（ランの間ずっと）", stat: "atk", color: "#c8402e" },
    vialHp: { n: "体力の小瓶", desc: "カード1枚の体力+1（ランの間ずっと）", stat: "hp", color: "#3f9a4a" },
    // 培養液：戦闘外で使う（2026-11-13 遼。戦闘用から移した）。stat の代わりに copy：デッキの1枚を強化ごと複製
    // 遺伝子注射：戦闘外の継承（2026-11-13 遼。2026-11-11 の「遺伝子インジェクション（仮称）」）。継承マスと同じ決まり（R.canInherit）で、元のカードは消える
    gene: { n: "遺伝子注射", desc: "デッキの1枚のシンボルを全部、別の1枚に受け継がせる（重なるものは増えない）。元のカードは消える（ランの間ずっと）", inherit: true, color: "#9b7fc8" },
    culture: { n: "培養液", desc: "デッキのカード1枚を複製する（強化も写す。ランの間ずっと）", copy: true, color: "#7fc8c0" },
  };
})(globalThis.BL = globalThis.BL || {});
