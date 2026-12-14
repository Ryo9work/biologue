# リサーチ・参考：ローグライク・カードバトルの作り方と設計

調べた日：2026-11-09（BCIがサブエージェントに調べさせ、主要な出典はBCIが本文を確認）。きっかけ：遼「Inscryptionは何で作られているか、設計とレベルデザインで何を語っているか」。

確かさの記号は [README](README.md) を参照。「本文確認」はページを読んで確かめたもの、「検索のみ」は検索結果の要約だけのもの。

## 1. まとめ

- InscryptionはUnity製。小屋は本物の3Dだが、雰囲気の中心は「既製の素材＋画面を粗くする仕上げの加工」
- 同じジャンルの代表作の道具はばらばら。Unityが多いが、部品だけの道具（フレームワーク）で作った大ヒットも多い（Slay the Spire 1、Balatro）
- 作者たちが共通して語るのは「ルールは早く作り、遊んでもらって調整に時間をかける」「数字を減らし、一目で分かる形にする」
- Slay the Spireは3つの指標（選ばれる割合・勝ったデッキに入っている割合・敵ごとの被ダメージ）を最初から記録して調整した

## 2. 用語

| 言葉 | 意味 |
|---|---|
| エンジン | 編集画面・3D・物理・スマホ書き出しまでそろった道具一式（Unity、Godot、GameMaker、Unreal） |
| フレームワーク | 絵を出す・音を鳴らすなどの部品だけ。組み立てはコードで書く（libGDX、LÖVE、MonoGame、Phaser）。今のBIOLOGUE（素のHTML/JS）はこちらに近い |
| ポストプロセス | 描いた画面全体に最後にかける加工（粗くする、色の段階を減らす等） |

## 3. 代表作は何で作られているか

| 作品 | 道具 | 種類 | スマホ版 | 出典（確かさ） |
|---|---|---|---|---|
| Inscryption | Unity | エンジン | 公式は見つからず（PC・PS・Switch・Xbox） | 本人インタビュー https://www.gamedeveloper.com/design/how-game-jam-sacrifices-became-inscryption （③本文確認）、https://en.wikipedia.org/wiki/Inscryption （④） |
| Monster Train | Unity | エンジン | iOSのみ（2022-10） | https://en.wikipedia.org/wiki/Monster_Train （④） |
| Wildfrost | Unity。「カードを揺らしたかったので3DとUnityにした」 | エンジン | iOS/Android（2024-04） | https://mcvuk.com/business-news/when-we-made-wildfrost/ （③本文確認） |
| Loop Hero | GameMaker | エンジン（2D向け） | iOS/Android（2024-04） | https://en.wikipedia.org/wiki/Loop_Hero （④） |
| Luck be a Landlord | Godot | エンジン | iOSあり（日付未確認） | Wikipedia・作者ブログ（④検索のみ） |
| Slay the Spire 2 | Godot（当初Unity、料金騒動で移行） | エンジン | なし（PC。2026-03 早期アクセス） | https://en.wikipedia.org/wiki/Slay_the_Spire_II （④） |
| Slay the Spire 1 | libGDX（Java） | フレームワーク | iOS 2020-06、Android 2021-02（移植は別会社） | https://en.wikipedia.org/wiki/Slay_the_Spire （④） |
| Balatro | LÖVE（Lua） | フレームワーク | iOS/Android 2024-09 | https://en.wikipedia.org/wiki/Balatro （④） |
| Dicey Dungeons | HaxeFlixel | フレームワーク | iOS/Android 2022-07 | ④検索のみ |
| Cobalt Core | FNA／MonoGame | フレームワーク | なし | https://en.wikipedia.org/wiki/Cobalt_Core （④） |
| Vampire Survivors | 初期はPhaser（ブラウザ用）、のちに移行 | フレームワーク | iOS/Android 2022-12（無料） | https://phaser.io/news/2024/02/vampire-survivors-space-54 （①Phaser側） |
| Hades（参考） | 自社製 | 自作 | iOS 2024-03（Netflix） | https://en.wikipedia.org/wiki/Hades_(video_game) （④） |
| Peglin | 未確認（Unity→GameMakerの可能性） | 未確認 | iOS/Android 2023-04 | https://en.wikipedia.org/wiki/Peglin （④） |

スマホ版の多くは、後から別会社が移植している（Humble、Playdigious、Netflix等）。

## 4. 作り方の比較（BIOLOGUEの土台選び＝ロードマップD2の材料）

| | Unity | ブラウザ3D（Three.js等） | 今のHTMLにCSS 3Dで傾ける |
|---|---|---|---|
| スマホのストア | 出せる | Capacitor等で包めば出せる | 同左 |
| 費用 | 年の売上と資金が合計20万ドルまで無料（Personal）。Proは1席年2,310ドル（2026-01-12から）。インストール課金は2024-09-12に撤回。出典 https://unity.com/products/pricing-updates （①本文確認、2026-11-09時点） | 道具は無料（未確認） | 無料 |
| Inscryption級の演出 | 実績あり | 原理的には可能（推測）。スマホの重さは要検証 | 傾けて見せる程度（推測） |
| AIの作業しやすさ | 編集画面の操作が多い（推測） | コードだけで済む（推測） | コードだけで済む |
| 今のコード | ほぼ作り直し | ルール部分は使える見込み（推測） | すべて使える |

## 5. Inscryptionの見せ方と設計（作者 Daniel Mullins）

### 見せ方
GDC 2022講演の日本語レポート https://www.4gamer.net/games/593/G059334/20220325056/ （③本文確認）、https://www.famitsu.com/news/202204/05256459.html （③）
- 3Dの物は自作せず、既製の素材（無料〜約10ドル）を使い、シェーダーとポストプロセスで1つの絵柄にそろえた。大事な物だけ有償で作ってもらった
- 画面を約960×540に縮め、粗や隙間を目立たなくした
- 色の段階を減らし（ポスタライズ）、明暗をくっきりさせた
- 動く影は光の計算ではなく、黒いぼかしの四角を貼った
- 一人称では遠くの文字が読めないので長文をやめ、記号（シジル）や物で状況を示した。数字や矢印が増えると遊ぶ人が混乱した

### 設計でこだわったこと
- 発端はLudum Dare 43（2018、48時間、お題「Sacrifices Must Be Made」）。Magicを遊んでいて「カードだけでなく体の一部も生け贄にするのは面白い」と思った（本人のitch.io https://dmullinsgames.itch.io/sacrifices-must-be-made/devlog/305567/inscryption-released ①本文確認）
- 「中心のルールは48時間で手早く作った」。引き込む力の多くはルールの外（謎の敵、小屋の小物）にある。小屋の謎解きは、ローグライクの永続進行を支える仕掛け（Game Developer ③本文確認）
- 画面の表示（UI）は最小にし、状態を小屋の物で見せた
- カードの種類ごとに払うものを変える：血（生け贄）、骨（倒れたカードから）、宝石、エネルギー（Famitsu ③）
- 影響を受けた作品：Magic、ポケモンカードGB、Slay the Spire、Monster Train、Hearthstone（https://digitallydownloaded.net/?p=40796 ③）
- 前作（Pony Island、The Hex）から続く型：信用できない語り手、わざとのグリッチ、ゲームの外にまで及ぶ謎（ARG）（同上 ③、GDC講演概要 https://gdcvault.com/play/1027609/Independent-Games-Summit-Sacrifices-Were ①）

### レベルデザイン
- 小屋の謎解きは、難しすぎると探索をやめ、易しすぎると「なるほど」が起きない。結局は易しめに寄せた（講演レポート ③）
- Steamの試遊の仕組みで、約7か月・約7,000人。修正のたびに約1,000人規模で確かめた（Famitsu・4Gamer ③）
- 良い案は面白ければ残し、遊んでもらって問題が出たときだけ切る・変える（Famitsu ③）
- 構造（本人の発言ではない）：Act1はランダム生成の地図4枚、最初の3枚の最後にボス、4枚目が最後の相手（Wikipedia ④）
- 未確認：難しさの曲線の意図、1ランの長さ、報酬の選択肢の数についての本人発言

## 6. 他の作者が語るバランスとレベルデザイン

### Slay the Spire（Mega Crit）
出典：GDC 2019講演「Metrics Driven Design and Balance」 https://www.gdcvault.com/browse/gdc-19/play/1025731 （①）、解説記事 https://www.gamedeveloper.com/design/how-i-slay-the-spire-i-s-devs-use-data-to-balance-their-roguelike-deck-builder （③本文確認）
- 試作の段階から、遊ぶ人の選択をすべて記録するサーバーを作った
- 測ったもの：①カードが選ばれる割合（何と比べて選ばれたか）②勝ったデッキに入っている割合 ③そのカードを使う人が敵ごとに受けた平均ダメージ
- 選ばれる割合が低すぎるカードは「実質ゲームに無い」、勝ったデッキに多すぎれば強すぎ
- グラフは最初3つ、のちに90以上
- 例：Dual Wield は選ばれないので強化 → 無限コンボができて強すぎ → 対象をスキルカードに限定。最終ボス Awakened One はパワーを多く使うデッキが苦戦 → 強化の伸びを下げ、全体の攻撃を上げた → 倒せる人が増えた
- 「数字はとても役立つが、手触りは教えてくれない」。Discordの感想はタグで分けて社内へ
- 早期アクセス中は毎週更新
- 構造（Wikipedia ④）：戦闘後の報酬はゴールドと「3枚から1枚」。分岐の地図はFTLが着想元。敵の次の行動（Intent）は最初は隠していたが、数字で見せる形に変えた

### Balatro（LocalThunk）
出典：https://rogueliker.com/balatro-interview/ （③本文確認）ほか
- 「調整のほとんどは数字を1つ変えるだけ（コスト、レア度、点数、倍率）」。感覚で調整した。すべてのジョーカーが何らかの調整を受けた
- 説明文は4行・20語まで。一読で分かるものだけにした
- 強すぎる戦略は、ほかの楽しみ方を奪うので問題
- ベータ・体験版の期間は約7か月

### Wildfrost（Deadpan Games）
出典：https://mcvuk.com/business-news/when-we-made-wildfrost/ （③本文確認）
- 「1ランは30分から1時間」。短くしたのは、負けても痛くないため
- 「もう一度作るなら、難しさの曲線をなだらかにし、序盤のミスに寛容にする」
- シンプルさと一貫性が二大原則

### Monster Train（Shiny Shoe）
- 「多くの仕組みが重なって手触りが決まるので、バランスは難しい。遊んでもらう試験と分析に力を入れた」（PC Gamer ③検索のみ）

## 7. BIOLOGUEへの示唆（BCIの推測。仕様ではない）

1. プレイログに、Slay the Spireの3指標（選ばれる割合・勝ったデッキに入っている割合・敵ごとの被ダメージ）を足す。αの試遊で、選ばれないカードと強すぎるカードがすぐ分かる
2. 調整は「数字を1つ変えるだけ」で済む形を保つ（今のカードのデータ化と同じ方向）
3. 1ランは短く、序盤は寛容に（2026-11-09 遼の「1ラン30分未満」と一致）
4. 効果は記号と短い1文で見せる（今の効果シンボルと同じ方向）
5. ルールは早く作り、遊んでもらって調整する時間を長く取る

## 8. 一次情報源の一覧

| URL | 中身 | 確かさ |
|---|---|---|
| https://www.danielmullinsgames.com/ | Daniel Mullinsの作品一覧・SNSへのリンク（ブログは無し） | ① |
| https://dmullinsgames.itch.io/sacrifices-must-be-made/devlog/305567/inscryption-released | 原型から製品版への経緯（本人） | ① |
| https://gdcvault.com/play/1027609/Independent-Games-Summit-Sacrifices-Were | Inscryption講演の概要（動画を無料で見られるかは未確認） | ① |
| https://www.gdcvault.com/browse/gdc-19/play/1025731 | Slay the Spireのデータ講演（無料表示） | ① |
| https://megacrit.com/news/ | Mega Critのお知らせ・月刊のニュースレター | ① |
| https://blog.trampolinetales.com/ | Luck be a Landlordの作者の開発ログ | ①（検索のみ） |
| https://unity.com/products/pricing-updates | Unityの料金 | ① |

## 9. 未確認の点

- Inscryption講演の動画・スライドそのもの（日本語レポート経由で把握）
- Inscryptionの難しさの曲線・1ランの長さについての本人発言
- Slay the Spireの1アクトの階数・エリートの数の設計意図
- BalatroのLocalThunk本人の投稿、Peglinの今の道具、Inscryptionのスマホ版が「無い」ことの直接の証拠
- 道具の欄の多くはWikipedia（④）由来
