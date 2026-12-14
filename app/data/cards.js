(function (BL) {
  BL.data = BL.data || {};

  BL.data.tribes = {昆虫:"昆虫族",獣:"獣族",爬虫:"爬虫類族",魚:"魚族",鳥:"鳥族",草:"草族",菌:"菌・分解族"};

  BL.data.effects = {
    ambush:   {jp:"奇襲",   timing:"登場時",   desc:"場に出た時、ランダムな敵1体に1ダメージ"},
    swarm:    {jp:"群れ",   timing:"永続",     desc:"自陣の同名カード1体につき攻撃力+1"},
    metamorph:{jp:"変態",   timing:"条件反応", desc:"自ターン開始時に成長。1回で成体カードへ変化"},
    flying:   {jp:"飛翔",   timing:"攻撃時",   desc:"正面が飛翔/対空でなければ無視して本体へ"},
    hunt:     {jp:"狩り",   timing:"撃破時",   desc:"敵を倒すごとに攻撃力+1（戦闘中）"},
    leap:     {jp:"跳躍",   timing:"攻撃後",   desc:"攻撃後、ランダムな空き隣マスへ移動"},
    hidden:   {jp:"潜伏",   timing:"攻撃後",   desc:"攻撃後、このカードは潜伏する（攻撃対象にならない）"},
    taunt:    {jp:"挑発",   timing:"標的時",   desc:"別レーンの地上直接攻撃を引き受ける"},
    alert:    {jp:"危険察知",timing:"標的時",  desc:"初めて狙われた時、隣の空きへ回避"},
    reach:    {jp:"対空",   timing:"標的時",   desc:"飛翔の直接攻撃を通常戦闘にする"},
    blessing: {jp:"自然の恵み",timing:"死亡時", desc:"生け贄/撃破時、関係したカードの体力+1"},
    humusgift:{jp:"腐土の贈り物",timing:"死亡時",desc:"死亡時、味方1体の体力をランダムで+1"},
    immutable:{jp:"不変",   timing:"永続",     desc:"印字以外のシンボルを得ない"},
    division: {jp:"株分け", timing:"永続",     desc:"生け贄にすると2体分として数える"}, // 2026-11-11 遼
    poison:   {jp:"毒",     timing:"戦闘時",   desc:"攻撃した・された相手に毒を1つ付ける。毒は付いたカードの次の自分のターンの終わりに、溜まった数だけダメージ"}, // 2026-11-12 遼（Card Master E_A01_003）
    symbiosis:{jp:"共生",   timing:"永続",     desc:"隣に植物がいると自分と隣の植物の体力+1"},
    lead:     {jp:"統率",   timing:"永続",     desc:"両隣の獣族の攻撃力+1"}, // 2026-11-13 BCI。獣族だけに（2026-11-13 遼：草まで上がると強すぎる）
    grow:     {jp:"成長",   timing:"条件反応", desc:"2ターン経つとヒグマに変わる"}, // 2026-11-13 BCI
    wrath:    {jp:"母の怒り",timing:"死亡時",  desc:"倒されると、場のクマの仲間の攻撃力+2（その戦闘の間）"} // 2026-11-13 BCI
  };

  // n=名前 t=種族 cost=生け贄数 atk/hp=攻撃/体力 fx=シンボル evo=変態・成長後のカード
  // kin=数える時に同じ種類として扱うカード（群れ・母の怒り）。killEvo/poisonEvo=特殊適応で変わる先（倒した数3／毒を得た時）
  // 数値はカード絵の印字が正（元の表との差は各行コメント）
  BL.data.cards = {
   B01:{n:"働きアリ",e:"Worker Ant",t:"昆虫",role:"Consumer",cost:1,atk:1,hp:1,fx:["swarm"],rar:"U"},
   B02:{n:"イモムシ",e:"Caterpillar",t:"昆虫",role:"Consumer",cost:1,atk:0,hp:2,fx:["metamorph"],rar:"C",evo:"B03",poisonEvo:"B27"}, // poisonEvo：継承・遺伝子注射で毒を得るとドクガに（2026-11-13 BCI）
   B03:{n:"チョウ",e:"Butterfly",t:"昆虫",role:"Consumer",cost:2,atk:2,hp:1,fx:["flying"],rar:"C"},
   B04:{n:"バッタ",e:"Grasshopper",t:"昆虫",role:"Consumer",cost:1,atk:1,hp:1,fx:["leap"],rar:"C"},
   B05:{n:"ネズミ",e:"Mouse",t:"獣",role:"Consumer",cost:1,atk:1,hp:1,fx:[],rar:"C"},
   B06:{n:"アナウサギ",e:"Rabbit",t:"獣",role:"Consumer",cost:1,atk:0,hp:2,fx:["alert"],rar:"C"},
   B07:{n:"ノネコ",e:"Feral cat",t:"獣",role:"Predator",cost:2,atk:1,hp:2,fx:["ambush"],rar:"U"}, // 2026-11-10 遼：コスト3→2・攻撃2→1（オオカミと同格は高すぎ、BAT指摘）
   B08:{n:"オオカミ",e:"Wolf",t:"獣",role:"Predator",cost:3,atk:2,hp:3,fx:["hunt"],rar:"R",killEvo:"B26"},   // killEvo：1回の戦闘で3体倒すとアルファに（2026-11-13 BCI）。art 2/3 (sheet 3/4)
   B09:{n:"ヒグマ",e:"Bear",t:"獣",role:"Predator",cost:4,atk:3,hp:4,fx:[],rar:"U"}, // 2026-11-13 遼：アンコモンに戻してパックから出す（ドロップはこぐまに）           // 3/4 (2026-11-10 遼, B9). art still prints 4/4 until BGA redraws
   B10:{n:"オタマジャクシ",e:"Tadpole",t:"爬虫",role:"Consumer",cost:1,atk:0,hp:2,fx:["metamorph"],rar:"U",evo:"B11"},
   B11:{n:"アマガエル",e:"Tree frog",t:"爬虫",role:"Consumer",cost:2,atk:2,hp:2,fx:["reach"],rar:"U"},
   B12:{n:"トカゲ",e:"Lizard",t:"爬虫",role:"Consumer",cost:2,atk:1,hp:2,fx:["hidden"],rar:"C"}, // art cost2 (sheet 1)
   B13:{n:"メダカ",e:"Killifish",t:"魚",role:"Consumer",cost:1,atk:1,hp:1,fx:[],rar:"C"},
   B14:{n:"フナ",e:"Crucian carp",t:"魚",role:"Consumer",cost:2,atk:2,hp:2,fx:["hidden"],rar:"U"}, // art shows 潜伏
   B15:{n:"カタツムリ",e:"Snail",t:"魚",role:"Consumer",cost:2,atk:0,hp:3,fx:["taunt"],rar:"C"},
   B16:{n:"スズメ",e:"Sparrow",t:"鳥",role:"Consumer",cost:1,atk:1,hp:1,fx:["flying"],rar:"C"},
   B17:{n:"ハヤブサ",e:"Falcon",t:"鳥",role:"Predator",cost:3,atk:2,hp:2,fx:["flying","ambush"],rar:"R"},
   B18:{n:"雑草",e:"Thale cress",t:"草",role:"Producer",cost:0,atk:0,hp:1,fx:[],rar:"C"},
   B19:{n:"クローバー",e:"Clover",t:"草",role:"Producer",cost:0,atk:0,hp:1,fx:[],rar:"U",sacEvo:"B25"}, // 2026-11-13 遼：レア→アンコモン（四つ葉はレアのまま）。2026-11-12 遼：株分けは四つ葉だけ。sacEvo：普通のクローバー2体を同時に生け贄にする、またはランの1枚を合計3回生け贄にすると変わる先（2026-11-13 遼）
   B20:{n:"木苺",e:"Wild berry",t:"草",role:"Producer",cost:0,atk:0,hp:1,fx:["blessing"],rar:"R"},
   B21:{n:"ヒラタケ",e:"Mushroom",t:"菌",role:"Decomposer",cost:0,atk:0,hp:1,fx:["symbiosis"],rar:"C"},
   B22:{n:"ミミズ",e:"Earthworm",t:"菌",role:"Decomposer",cost:0,atk:0,hp:1,fx:["humusgift"],rar:"U"}, // art cost0
   B23:{n:"オーク",e:"Oak Tree",t:"草",role:"Producer",cost:2,atk:0,hp:3,fx:["taunt","immutable"],rar:"U"}, // art cost2
   B24:{n:"ベニテングタケ",e:"Fly Agaric",t:"菌",role:"Decomposer",cost:1,atk:0,hp:2,fx:["poison"],rar:"U"}, // 2026-11-12 遼。絵は簡易版（BGAの正式版待ち）
   B25:{n:"四つ葉のクローバー",e:"Four-leaf Clover",t:"草",role:"Producer",cost:0,atk:0,hp:1,fx:["division"],rar:"R",noDraw:true}, // 2026-11-12 遼：パック・報酬には出ず、クローバーが変わって手に入る。Rは仮置き
   B26:{n:"アルファ",e:"Alpha",t:"獣",role:"Predator",cost:4,atk:3,hp:3,fx:["hunt","lead"],rar:"R",noDraw:true,kin:"B08"}, // 2026-11-13 BCI：オオカミが変わって手に入る。敵は最初からアルファ
   B27:{n:"ドクガ",e:"Tussock Moth",t:"昆虫",role:"Consumer",cost:2,atk:1,hp:3,fx:["poison"],rar:"R",noDraw:true}, // 2026-11-13 BCI：イモムシが毒を得て変わる。Rは遼
   B28:{n:"こぐま",e:"Bear Cub",t:"獣",role:"Predator",cost:2,atk:1,hp:2,fx:["grow","wrath"],rar:"R",noDraw:true,evo:"B09",kin:"B09"} // 2026-11-13 BCI。2026-11-13 遼：レア。パックには出ず、ヒグマかこぐまを倒した時のドロップ（balance.bossDrop）だけ
  };
})(globalThis.BL = globalThis.BL || {});
