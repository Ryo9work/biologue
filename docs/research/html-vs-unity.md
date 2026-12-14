# リサーチ・参考：本番の土台選び（HTML か Unity か）

調べた日：2026-11-09（BCIがサブエージェント2体に調べさせ、主要な出典はBCIが本文を確認）。きっかけ：遼「HTMLでどこまでやれるか。AIとの相性、3Dらしい演出、重さ、解析されにくさを調べたい。3GBを超えるゲームにはしたくない（ユーザーとしての感覚）」。ロードマップD2「本番の土台選び」の材料。

確かさの記号は [README](README.md) を参照。「本文確認」はページを読んで確かめたもの、「検索のみ」は検索結果の要約だけのもの。

## 1. まとめ

| 観点 | 分かったこと | 確かさ |
|---|---|---|
| AIとの相性 | AIはUnityのコード（C#）は書ける。苦手なのは編集画面の中の値・実行中のエラー・見た目の確認。Unityは2026年にAI向けの道具（無料のCLI・MCP・Claude Code用プラグイン）を整えたが、仕組みが入れ替わっている最中。HTMLは全部が文字で、AIが自分で動かして確かめやすい | Unity側は①本文確認、HTML側の有利は推測 |
| 3Dらしい演出 | 今のHTMLに、CSSで卓上を傾ける→背景だけ3D→戦闘画面だけ3D、と段階的に足せる見込み。Inscryption風のブラウザの実例は見つからず、スマホでの滑らかさは実機で測るしかない | 推測＋④ |
| 重さ（容量） | 同じジャンルは約100MB〜1GB。Inscryptionは3GB（同ジャンルでは最大級）。3GB以内はどちらの道具でも十分できる | ②本文確認 |
| 古いスマホ | どちらでも「重い仕上げの加工を切れる」作りにしておくのが安全 | 推測 |
| 解析されにくさ | コードはUnityの方がやや読まれにくい。画像・音声はどちらも抜かれる前提。決め手にはならない | ①④検索のみ＋推測 |
| 守るべきもの | 一人用なら、課金の確認（サーバー側）だけはきちんと。他は軽くでよい | ④＋推測 |
| ストア審査 | Appleは「Webサイトを包んだだけ」を落とす（4.2）。ゲームとして中身があれば通る余地は大きいが、審査員次第 | ①本文確認 |

## 2. AIとの相性

### Unityの今のAI向けの道具（unity.com、docs.unity.com ①本文確認、2026-11-09時点）
出典：https://unity.com/features/ai 、https://docs.unity.com/en-us/unity-cli/replace-mcp-server-unity-cli 、https://docs.unity.com/en-us/ai/unity-plugin/claude-code

| 名前 | 中身 | 費用 |
|---|---|---|
| In-Editor Assistant | Unityの編集画面の中のAI | 有料（クレジット。Personalは試用後 月10ドル） |
| Unity CLI | 文字の命令でUnityを動かす道具。MCPモード内蔵 | 無料 |
| MCP Server（CLI経由） | Claude Code等の外のAIがUnityを操作する口 | 無料（Unity 6以降） |
| 公式プラグイン | Claude Code・Codex等にUnityのスキルとCLIを入れる | 無料（Unity 6.0以降） |
| AI Gateway | 契約済みの外部AIをつなぐ | 無料 |
| Muse | Unity独自のAI | 廃止 |

- 仕組みの入れ替わり：編集画面のパッケージに入っていたMCPは非推奨になり、Unity CLIの `unity mcp` へ移行中。CLIのMCPモードと `unity` コマンドは引き続き完全サポート。編集画面を動かすにはUnity 6.0 LTS以降
- AIで詰まりやすい点（MCPを売る会社のブログ、2026-10-21 ④本文確認 https://www.strayspark.studio/blog/claude-code-unity-what-works-2026 ）：
  - できる：C#の生成・整理、物の一括生成、参照のつなぎ込み、名前変更・親子付け替え
  - 詰まる：Prefab（部品の型）の値が上書きで戻る、実行中のエラーが見えない、位置・向き・アニメ・手触りは弱い、接続が切れる
  - 対策：シーンとPrefabを文字形式（Force Text）で保存すると、AIが読み書きしやすい（壊れずに済むかは未確認）

### コンピューター操作（AIが画面を見てマウスを動かす）
出典：Anthropic https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool （①本文確認、約8割）
- 確かめずに「できた」とふるまうことがある → 1手ごとに画面写真で確認させる必要
- 選択メニューやスクロールバーは苦手 → キーボード操作を使わせる
- 画面上の文字の指示に従ってしまう危険（プロンプトインジェクション）
- 画面写真1枚ごとに読み込み量が増え、長い作業ほど重くなる
- 推測：Unityの主な操作手段ではなく、CLIで届かない所の補助が現実的

### AIの強さ（弱い材料）
- ゲーム開発専用のAIの比べ方は無い（④）。Claude Code、Codex、Gemini CLIのどれも実用範囲というのが第三者記事の一致点（③④）
- Anthropic自身の発表：Claude Opus 4.8（2026-05-28）は長く動き、出力を自分で確かめてから報告する、とある（①本文確認 https://www.anthropic.com/news/claude-opus-4-8 。ベンダー自身の主張）。2026-11-09時点の最新はClaude 5系（BCI自身がOpus 5.5で動いている）
- OpenAI・Googleのベンダー自身の発表は未確認

### AIで作り続けられた実例（④自己申告中心、検索のみ）
- Keypress Express（Rust、Steam公開）：973回の保存を経て公開。テスト・経済バランスの試算・Steam課金・公開作業までClaudeが担当と記載
- Codex Mortis（TypeScript＋PixiJS＝ブラウザ系の部品）：ほぼ全部AI支援。開発者「難しいのはコードより進行管理」（PC Gamer ③ https://www.pcgamer.com/games/roguelike/this-roguelite-claims-to-have-the-dubious-honor-of-being-the-worlds-first-fully-playable-game-created-100-percent-through-ai-in-a-milestone-for-slop-everywhere/ ）
- Godotの花札ゲームを2日で公開、など一発で作る寄りの例も多い。Unityで作り続けた中身のある記録は未確認

### AI社員が主に作る前提での比較（推測を含む）

| | AIがコードを書く | AIが見た目・配置を作る | AIが自分で動作確認 | 詰まりやすい点 |
|---|---|---|---|---|
| HTML系（Three.js・PixiJS含む） | 得意 | CSS・コードで直接書ける | ブラウザの自動操作（Playwright。BIOLOGUEで使用中）で回せる | 3D・大規模化での設計と性能、手触りの判断 |
| Unity | C#は得意 | 編集画面の操作（CLI/MCP）か文字形式の直接編集。値の戻り・壊れが出やすい | CLI/MCPの接続次第 | 仕組みの入れ替わり、Prefab、準備の重さ |

## 3. HTMLで3Dらしい演出はどこまでできるか

- Inscryption風をThree.js等で作ったブラウザの実例・デモ：見つからなかった
- Three.jsには画面を粗くする部品（RenderPixelatedPass）がある（検索のみ）。スマホでは、仕上げの加工中はなめらか処理を切る・画素の倍率を1.5程度に抑える・霧は重い（④ https://tympanus.net/codrops/2025/02/11/building-efficient-three-js-scenes-optimize-performance-while-maintaining-quality/ ）
- CSSだけで卓上を傾けるのは標準機能（perspective と rotateX）。軽いが、入れ子を深くすると重くなる。iPhoneのSafariは過去に不具合があり実機確認が要る（④）
- PixiJS（2D描画）の加工（ブラウン管風・ドット化）は画面の全画素に処理を足すので、スマホでは重くなり得る。低い解像度で描く・狭い範囲だけにかけるのが対処（PixiJS ① https://pixijs.com/8.x/guides/production/performance-tips 検索のみ）
- 足し方の目安（推測）：①CSSで卓上を傾ける → ②背景だけ3D → ③戦闘画面だけ3D。カードや手札まで3Dの中に移すときだけ、画面の描き方の作り直しになる

## 4. 重さ

### 容量の実数（2026-11-09時点）

| 作品 | 機種 | 容量 | 出典 |
|---|---|---|---|
| Inscryption | Steam（Win/Mac/Linux） | 空き3GB（最小・推奨とも） | ②本文確認 https://store.steampowered.com/app/1092790/Inscryption/ |
| Wildfrost | Steam | 空き2GB | ②本文 https://store.steampowered.com/app/1811990/Wildfrost/ |
| Wildfrost | iOS | 758.9MB（iOS 15.6以上） | ②本文 https://apps.apple.com/app/id6462882621 |
| Slay the Spire | Steam | 空き1GB | ②検索のみ |
| Slay the Spire | iOS | 約889〜933MB | ③④検索のみ |
| Loop Hero | Steam | 300MB | ②本文 https://store.steampowered.com/app/1282730/Loop_Hero/ |
| Balatro | Steam | 150MB | ②本文 https://store.steampowered.com/app/2379780/Balatro/ |
| Balatro | iOS | 約141MB | ③検索のみ |
| Monster Train | Steam | 95MB（表記が古い可能性） | ②本文 https://store.steampowered.com/app/1390560/Monster_Train/ |
| Unityの空の作品 | iOS | 約20MB（最適化なし） | ①検索のみ |
| Unityの空の作品 | Android | 約6〜18MB（古い投稿中心） | ④ |
| Capacitorで包んだ空のアプリ | Android | 約3〜22MB（公式の数字なし） | ④ |

Steamの数字は「必要な空き容量」で、実際の大きさとは限らない。

### 重くするもの（一般論、推測を含む）
- 容量：画像の解像度と枚数が一番大きい。次に音（圧縮しないと大きい）。3Dでは形より表面の画像（テクスチャ）が重い。道具そのもの（Unity）は空で約20MB
- 動き：仕上げの加工（粗くする・光らせる）は容量ではなく、スマホの描画の負担に効く

### ストアの容量の上限（①本文確認）
- Google Play：最初に入る本体500MB、追加の素材のまとまりは1台1.5GB、入れる時点の合計4GB https://support.google.com/googleplay/android-developer/answer/9859372
- App Store：アプリの上限4GB（圧縮前）、実行ファイル500MB https://developer.apple.com/help/app-store-connect/reference/app-uploads/maximum-build-file-sizes/
- 携帯回線でのダウンロード上限：2019年に200MBへ（③検索のみ、今のルールは未確認）

### 古いスマホ
- Unity 6が動く最低ライン：Android 6.0以上・メモリ1GB以上、iOS 13以上（① https://docs.unity.com/en-us/engine/6000.0/manual/get-started/install-and-upgrade/getting-started-installing-unity/system-requirements 検索のみ）
- ブラウザで3Dを描く仕組み（WebGL2）：iPhoneはSafari 15（2021-09）以降（caniuse 検索のみ）
- Unityをブラウザ向けに出すと、iPhoneのSafariのメモリ上限で落ちる報告が多い（④）。Unityでスマホに出すならアプリとして出す

## 5. 解析されにくさと守り

- HTMLを包んだアプリ：中のJSはそのまま入っている。読みにくくする加工（難読化）は気休め程度（Ionic ① https://ionic.io/docs/tutorials/mobile-security/javascript-obfuscation 検索のみ）
- Unity：IL2CPPという方式で書き出しても、専用の道具でコードの構造を戻し、画像・音を抜く手順が広く公開されている（① https://github.com/perfare/il2cppdumper 検索のみ）
- 比較（推測）：コードはUnityの方がやや読まれにくい。画像・音はどちらも抜かれる前提
- 一人用で守るべきもの（④中心＋推測）：
  - 課金：購入の確認はサーバー側で行う。ここだけは手間とお金をかける
  - セーブの改ざん：一人用なら放置か軽い確認で十分。ほかの人に影響しない作りにしておく
  - 素材の抜き取り：防げない前提。透かしなど

## 6. ストアの審査（HTMLを包んで出す場合）

App Store Review Guidelines（Apple ①本文確認、2026-11-09取得 https://developer.apple.com/app-store/review/guidelines/ ）
- 4.2「Webサイトの焼き直しを超える機能・中身・画面を持つこと。…持続的な娯楽価値か十分な実用性がなければ受理されないことがある」
- 2.5.2「アプリは中身を自分の中に持ち、機能を変えるコードをダウンロード・実行してはならない」→ ゲームの中身はアプリに同梱する
- 通りやすくする工夫（④）：ネットなしで動く、端末に保存する、通知などアプリらしい要素。ゲームは「持続的な娯楽価値」に当たりやすいが、審査員の判断次第
- Vampire Survivorsは、最初はブラウザ版（Phaser）で出し、2022-12にスマホ版を無料で出した（③検索のみ）。スマホ版がHTMLを包んだものかは未確認

## 7. BIOLOGUEへの示唆（BCIの推測。仕様ではない）

1. AI社員が主に作り、2Dのカードゲームで、演出は「卓上を傾ける・画面を粗くする」程度なら、HTML系のまま進めるのが有利。Unityが要るのは、本物の3Dの部屋をカメラで歩き回るような演出を本気でやるとき
2. 決める前に、同じ小さな試作（卓上を斜めから見た戦闘画面1つ）をHTMLで作り、遼のスマホと古めのスマホで滑らかさを測るのが確実。必要ならUnityでも同じものを作り、AIが詰まった回数を比べる
3. 容量の目標は、スマホ向けに「数百MB〜1GB未満」が同じジャンルの実数に合う。カードの絵の解像度と枚数の管理が一番効く
4. 仕上げの加工（粗くする・光る文字）は、古いスマホでは切れる作りにしておく

## 8. 未確認の点

- Inscryption風のブラウザ3Dの実例と、スマホでの滑らかさの実測（自分たちで測るしかない）
- OpenAI・Googleのベンダー自身の発表、ベンチマークの一次確認
- Unityで作り続けた中身のある記録
- Unity 6.1以降の最低OS、今の版の空の作品の実測サイズ、Capacitorの空アプリの実測
- App Storeの携帯回線ダウンロード上限の今のルール
- Vampire Survivorsのスマホ版の作り方、Capacitorで出た有名なゲームの実例
