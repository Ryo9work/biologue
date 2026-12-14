# AIバズ動画の作り方とアカウント調査

> 最終更新：2026-12-02（深掘り 5/5 周目・最終版）
> 調査担当：SAO（SNS運用）
> 調査手段の注記：夜間無人実行かつヘッドレス環境のため、ブラウザ操作（MCP）および外部CLI（`~/Developer/_AI_ORG/bin/gemini --video`）は使用せず、Web検索（note、英語圏記事・Reddit・公式開発者ドキュメント・英語YouTubeの公開タイトル/概要/手順要約）で調査した。事実には出典URLと確認日（2026-12-02）を付記し、推測は「推測」と明記している。なお2本の英語YouTube動画（`PG8vbohK9Vg`, `R_0RRe57ugI`）は直前セッションで正規URL・タイトルを確認済みだが、映像フレームの直接目視確認はいずれも未実施である。

## 3行要約
1. 2025〜2026年のSNS（Instagramリール・TikTok・YouTubeショート・X）では、「AIかわいい動物（指乗せ極小ペット・猫シェフ・マイクロPOV）」「動物が食べる／変な行動（ASMRモッパン・防犯カメラ風うさぎ）」「人間模倣・仮想Vlog（Veo 3のビッグフットVlog・毒舌AIおばあちゃん）」が億単位の再生を生んでいる。
2. API自動化の実戦主軸は **Kling（v3含む）・Hailuo（MiniMax）・Runway Gen-4 Turbo・Google Veo 3.1・Seedance**（OpenAI Sora 2系APIは提供終了済み）。Creatomate（月$41〜$45）を使わず **FFmpeg自前合成（$0）**＋**IG Resumable Upload** にすれば、月30本（1日1本・リロール1.5倍込み）のAPI実費は **約$26〜$38/月（約3,900〜5,700円＋VPS月$5程度）** に収まる（無料枠は軒並み商用不可）。
3. 規約上、Instagramの「AI info」ラベルやXの「Automated」ラベル自体はアルゴリズム直接減点の対象外だが、無申告やブロック増加は強い制限を招く。さらに**「動物アカウントを後からBIOLOGUE宣伝へ急転換すると、既存フォロワーの属性ズレでリーチが急落する」**リスクがあるため、最初から移行方式・VLM自動検品・公式APIによる数値回収ループ（IG `reels_skip_rate` / `shares` / `ig_reels_avg_watch_time`、X Owned Read）まで見据えた3段階自動化を推奨する。

## 遼が決めること（SAO推奨のデフォルト案付き）

### まず今日決めてほしいこと（必須4点）
- [ ] **① 最初に検証するジャンル（1〜2案）**：
  - *SAO推奨*：**案A「指乗せ極小動物／ミニチュア動物の癒やし日常（7〜12秒・1〜2カット）」＋案B「かわいい動物×穏やかな食事ASMR」**の2軸検証（テスト枠C「マイクロカメラPOV」も可）
- [ ] **② BIOLOGUE宣伝への移行方式（重要・5-3参照）**：
  - 案1：**ソフトピボット前提**（最初からBIOLOGUEと親和性のある動物・自然テーマに寄せ、移行期に4〜6週間かけてブリッジ投稿で切り替える）
  - 案2：**姉妹アカウント併走**（動物アカウントは看板として完全自動で伸ばし続け、BIOLOGUE公式アカウントを別途立てて送客する）
  - *SAO推奨*：BIOLOGUEの商材と動物の距離が遠いなら**案2（姉妹アカウント併走）**がアルゴリズム的に安全（推測）
- [ ] **③ AI表示・自動化ラベルと自動化の段階**：
  - *SAO推奨*：規約どおり正攻法（InstagramはGraph APIで `is_ai_generated=true` 付与、Xは完全自動なら「Automated」ラベル＋管理者アカウント紐付け）で、**Phase 1（生成自動＋1分検品後に公式API投稿）→ Phase 2（VLM自動検品＋リロール）→ Phase 3（数値自動回収＆改善ループ）** の3段階で進める
- [ ] **④ 初期の月額予算の上限（検算表は2-3②参照）**：
  - ミニマムAPI案（月30本・FFmpeg自前合成）：**約4,500〜6,500円/月**（Hailuo / Kling / Runway Gen-4 Turbo＋VPS＋X API従量）
  - Veo 3.1 Fast高品質案（月30〜90本・FFmpeg自前合成）：**約6,500〜20,000円/月**（VPS込み）
  - *SAO推奨*：Phase 1（最初の1ヶ月）は**月1万円上限**で、案1（I2V型）と案2（Veo 3.1 Fast音声同時型）を半分ずつ比較テスト

### アカウント共有後に決めること（2点）
- [ ] **⑤ ターゲット言語圏とキャラ構成**：映像は無言語で世界共通にしつつ、Xのみ自然な短い日本語（日本Xでブロック対象になりやすいポエム調は禁止）で出すか／最初は多動物バラエティで当たりを探し、Phase 2で準固定キャラ化するか
- [ ] **⑥ 英語YouTube解説動画の直接映像確認**：今回未実施の映像フレーム目視確認について、`bin/gemini --video`（承認付き）またはブラウザで確認する対象（例：Veo 3＋n8nの `PG8vbohK9Vg` 等）を絞るか

---

## 1. SNS（Instagramリール・TikTok・YouTubeショート・X）で流行しているAI動画の類型

確認日：2026-12-02

2025〜2026年にかけて動画生成AI（Google Veo 3/3.1、Kling 2.x〜3.0、Hailuo AI、Runway Gen-4/Gen-4.5、Seedance、Wan2.1、XのGrok Imagine等）の物理表現・音声同時生成能力が向上し、単なる「AIっぽくて珍しい」から**アルゴリズム（最初の1〜3秒の離脱防止・完視聴率・ループ再生・シェア/リプライ誘発）に最適化した定型フォーマット**へ移行した。

### 1-1. AIで作ったかわいい動物動画
| サブジャンル | 内容・特徴 | バズる構造（事実＋分析） | 主な拡散先 |
| :--- | :--- | :--- | :--- |
| **指乗せ極小動物（手のひらミニペット）** | 人間の指先や手のひらに乗る極小サイズの子猫・ホワイトタイガー・パンダ・アザラシ等が、フォトリアルにまばたきしたり首を傾げたりする短尺映像（7〜15秒） | 言語の壁がゼロで海外へ拡散。細部を見ようと自然にループ再生され完視聴率とDMシェアが伸びる | Instagram Reels / TikTok |
| **猫シェフ・田舎暮らし／人間風日常** | エプロン姿の猫が料理・伝統工芸をする（例：Meow Ziqi）、スーツで会議・地下鉄通勤・工事現場で働く、アルパカが美容室でパーマをかける等 | 「可愛さ×違和感」と癒やし需要。主役キャラを固定しシリーズ化すると企業案件レベルまで育つ | Douyin / TikTok / Reels / Shorts |
| **マイクロカメラPOV自然動画** | ハリネズミやアリ等に超小型カメラを付けたようなAI一人称視点で巣穴や森を探検する映像 | 実写では撮りにくい構図の新鮮さと「本物？」という好奇心で初速が伸びやすい | Instagram Reels / TikTok / Shorts |
| **AI猫ストーリー（感動物語・メロドラマ）** | 擬人化された猫が貧困からの成り上がり・救助・裏切りなどを15〜60秒で演じる（例：Super Cat League等） | 感情移入や続きが気になる構成でコメント・保存を稼ぐ。ただし「AIスロップ」批判・YouTube削除対象リスクが極めて高い | YouTube Shorts / TikTok |

- 出典（確認日：2026-12-02）：
  - [note.com（指乗せミニ動物・美容室アルパカ等のトレンド解説）](https://note.com/amanosns/n/na8db8b0555df)
  - [The Guardian（AI slopおよびSuper Cat League等の猫メロドラマ動向）](https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQFatFLOGbJKmSJGzmBMkhT_SXJZAIThFSG0kknImyJ05uM009RoaWfBRqJlrZya1EugVUwicfyBlpcP4F92VZ1ER0sGOeOS6nWCm0WnuAlFoX_1cEe9p50o1oBhMxpmeDSOClv8DyZBlI8fxXDAHHuqVvuqL_abgZv_9QI6-pQn7J6AHcv_wOeKHDgVBGVTZh4v4ytOZE4G5j7nUt7zu3Jk8-9bu1amCr31Cx8jdYwz1BQ==)
  - [South China Morning Post（Meow Ziqi報道）](https://www.scmp.com/news/people-culture/china-personalities/article/3373622/ai-generated-cats-showcasing-rural-life-chinese-cuisine-land-major-brand-sponsorships)
  - [Vuela AI（マイクロカメラPOV動物動画の解説）](https://vuela.ai/blog/ai-animal-video-14-million-views-ai-generated)

### 1-2. 動物が食べている・変なことをしている動画
| サブジャンル | 内容・特徴 | バズる構造 | 主な拡散先 |
| :--- | :--- | :--- | :--- |
| **動物モッパン・ASMR咀嚼動画** | 猫・パンダ・カピバラ・ハムスター・犬（例：Pouty Frenchieのクリスタル寿司等）が巨大・発光フードを強調された咀嚼音とともに食べる | 視覚×聴覚（咀嚼音・クランチ音）の感覚刺激で無意識にリピート再生される | TikTok / YouTube Shorts / Reels |
| **防犯カメラ（Ring風）動物ハプニング** | 夜間暗視カメラ風の粗い画質で、うさぎが庭のトランポリンで跳ねる（例：`@rachelthecatlovers`）、アライグマが台所を漁る、犬が街灯の下で会議する等の「偶然撮れた風」映像 | **低画質・暗視風エフェクトがAI特有の破綻を隠す**。「本物？AI？」のコメント論争がアルゴリズムを強力に押し上げる（※ただし無申告で本物と偽ると規約違反） | TikTok / Instagram / X |
| **シュール・変な行動／ペットダンス** | 猫がクラブでDJ、犬が車運転、サルと筋肉質キャラの奇妙な寸劇（例：Bandar Apna Dost）、合成生物ミーム（ブレインロット系） | 1秒目の視覚ショックとツッコミ待ち（Xでの引用リポスト・リプライ誘発に強い） | X / TikTok / Shorts / Reels |

- 出典（確認日：2026-12-02）：
  - [Mashable（`@rachelthecatlovers` トランポリンうさぎ・2億回超再生とVeo 3分析）](https://mashable.com/article/ai-generated-animals-footage-fake)
  - [Mashable（X上のGrok Imagine・Veo等によるAI動物動画トレンド）](https://mashable.com/article/grok-imagine-compared-veo-3-sora-midjourney)

### 1-3. 人間を模した動画・仮想Vlog・非動物ASMR（比較対象）
| サブジャンル | 内容・特徴 | バズる構造 | 主な拡散先 |
| :--- | :--- | :--- | :--- |
| **ビッグフット／イエティPOV Vlog** | サバイバル系YouTuber風にビッグフット（例：`@big_yowie`）が自撮り棒でアウトドア日常や愚痴を語る（Veo 3の音声同時生成が火付け役） | 見慣れたVlog形式×あり得ない主役のギャップでパターン破壊を起こす | TikTok / Reels / YouTube Shorts |
| **AIキャラクター毒舌トーク／しゃべる赤ちゃん・街頭インタビュー** | 70代AIおばあちゃん（例：`@grannyspills`）の辛口アドバイス、赤ちゃんの大人びた毒舌、架空の街頭インタビュー（Veo 3の会話・環境音同時生成を活用） | 短時間での笑いと共感・コメント誘発。ただし言語依存度が動物系より高い | Instagram Reels / TikTok / X |
| **AIバーチャルインフルエンサー** | 実在モデル風のAI人物（`@fit_aitana`、Lil Miquela、3D CGI合成の`@imma.gram`等）がファッションや日常を発信 | キャラクターの一貫性でファンと企業案件を獲得する長期型。制作負荷は高め（なおInstagramは無申告AI人物アカウントにリーチ制限を実施） | Instagram / TikTok |
| **ガラスフルーツASMR（非動物参考）** | 透明なガラス製の果物を包丁で滑らかに切る音と光の屈折を見せる15〜30秒ループ動画 | 物理法則の心地よい裏切り＋言葉不要＋完全ループ構造（AI動物ASMRと設計思想が共通） | TikTok / Reels / YouTube Shorts |

- 出典（確認日：2026-12-02）：
  - [Kolsquare（主要バーチャルインフルエンサーとフォロワー規模）](https://www.kolsquare.com/en/top-influencers/10-ai-influencers-transforming-social-media)
  - [Hailuo AI Blog（Glass Fruit ASMRがアルゴリズムに好まれる3要因）](https://hailuoai.video/pages/blog/ai-asmr-glass-fruit-trend)

---

## 2. ジャンル別の制作手法・使用AIツール・英語YouTube解説・手間と費用

確認日：2026-12-02

### 2-1. ジャンル別の代表的な制作スタックと手順

Reddit（r/n8n, r/generativeAI, r/aitubers）や英語YouTube制作解説、note記事に共通する最大の鉄則は、**「動物・キャラ動画は純粋なText-to-Video（T2V）に頼ると手足の溶解や変身が起きやすいため、静止画を先に固定するImage-to-Video（I2V）を基本とする」**ことである。一方、Veo 3/3.1は音声（環境音・セリフ・咀嚼音）を同時生成できるため、防犯カメラ風やVlog・ASMR単発カットではT2V／Reference-to-Video直接生成も広く使われている。なお、**OpenAIのSora 2系API（`sora-2` / `sora-2-pro`）は終了済み**のため、API自動化パイプラインでは **Kling / Hailuo（MiniMax）/ Runway Gen-4 Turbo / Google Veo 3.1 / Seedance** を主軸に組むのが2026年現在の実務である（出典：[TeamDay / FlatKey](https://www.teamday.ai/ja/blog/ai-api-pricing-comparison-2026)）。

| ジャンル | 主な制作パイプライン（手順） | よく使われるAIツール・ソフト | キャラ一貫性・品質の工夫 |
| :--- | :--- | :--- | :--- |
| **①かわいい極小動物／日常動物** | 1. LLMでシチュエーション＆英語プロンプト生成<br>2. 9:16静止画生成<br>3. I2Vでまばたき・微細な動きを5〜10秒動画化<br>4. 編集ソフトでBGM・環境音を付与 | ・LLM：ChatGPT / Gemini<br>・画像：Midjourney / ImageFX / Flux.2 Pro<br>・動画：Kling AI / Hailuo AI / Runway Gen-4 Turbo / Seedance<br>・編集：CapCut / FFmpeg | 7〜10秒の1カット完結または2カット構成にし、破綻が起きる前にループさせる |
| **②猫シェフ・動物料理／モッパンASMR** | 1. LLMで4〜6工程の絵コンテと各カットのプロンプト作成<br>2. 主人公画像を生成し、参照画像（Subject/Character Reference、重み70〜80%）で全工程の静止画を生成<br>3. 各静止画をI2Vで4〜6秒ずつ動画化（カメラ固定or微パン指定）<br>4. 調理音・咀嚼音（ASMR）とBGMを生成・同期<br>5. 編集でテンポ良くカット繋ぎ（無音・死にフレームを削る） | ・画像：Leonardo AI（Phoenix）/ Midjourney / Flux / Ideogram<br>・動画：Kling AI（3.0 Elements含む）/ Hailuo AI / Wan2.1 / Runway<br>・音：Suno AI（BGM）、MMAudio（映像に合わせた効果音生成）、ElevenLabs、Pixabay<br>・編集：CapCut / Premiere Pro / Creatomate / FFmpeg | ・参照画像ロック（Leonardo / Kling Elements）で別猫化を防ぐ<br>・MMAudio等で包丁音・油音・咀嚼音を映像と厳密に同期させる |
| **③防犯カメラ風動物／ビッグフットVlog／しゃべる人間・赤ちゃん** | 1. LLMで「自撮りVlog風」「夜間防犯カメラ風」のカメラアングル・セリフ・環境音込みプロンプトを作成<br>2. 音声同時生成モデルで8秒前後のクリップを生成（必要に応じて複数本）<br>3. カット繋ぎ・字幕追加・書き出し | ・動画＋音声同時：Google Veo 3 / Veo 3.1（Google Flow / Vertex AI / Fal.ai経由）、Kling 3.0<br>・編集：CapCut / Submagic | ・防犯カメラ風は「夜間暗視・低コントラスト・粗い画質」指定でAI破綻を目立ちにくくする<br>・Vlog系は毎回同じキャラ外見記述をマスタープロンプトで固定 |
| **④n8n等による自動量産パイプライン** | 1. CronまたはGoogle Sheets/Airtableの行追加で起動<br>2. LLMノードが企画・JSON形式の場面プロンプトを出力<br>3. HTTP Requestノードで画像API（Flux等）→動画API（Kling / Hailuo / Veo 3.1）を実行<br>4. Wait＋Loopノードで非同期生成完了をポーリング（429/503リトライ対応）<br>5. 音声生成（ElevenLabs / MMAudio等）＋FFmpegでMP4規格整形（`-movflags +faststart`、H.264、AAC）<br>6. ローカル/クラウド保存 → 公式SNS API（IG Resumable Upload / X v2分割アップロード）で投稿 | ・オーケストレーション：n8n（セルフホスト／Cloud）<br>・APIアグリゲータ：Fal.ai / PiAPI / Kie.ai<br>・動画合成：FFmpeg（無料自前） / Creatomate（月額$41〜）<br>・投稿連携：公式SNS API / Blotato（$29/月） | ・一時URLの失効前にローカル/クラウドへ自動保存<br>・実務では完全無検品ではなくSlack/Telegram経由の人間確認（Human-in-the-Loop）やVLM検品を挟む |

- 出典（確認日：2026-12-02）：
  - [Reddit（r/n8n, r/generativeAI等でのI2V推奨・n8n＋Kling/Hailuo/Veo構成）](https://www.reddit.com/r/generativeAI/comments/1x29qof/where_do_you_generate_funny_ai_animal_videos/)
  - [n8n公式テンプレート群（Veo 3 / Kling / Creatomate自動化ワークフロー）](https://n8n.io/workflows/10358-automate-ai-video-creation-and-multi-platform-publishing-with-gpt-4-veo-31-and-blotato/)

### 2-2. 英語YouTube制作解説動画の調査結果と確認方法

> **確認方法の明記**：今回の夜間調査はヘッドレス環境（ブラウザMCP拒否）かつ外部CLI（`~/Developer/_AI_ORG/bin/gemini --video`）がサンドボックス外権限のため実行不可であった。そのため、①直前セッションのページ遷移で正規URL・タイトルを確認できた2動画（`PG8vbohK9Vg`, `R_0RRe57ugI`）および、②Web検索で公開されている動画タイトル・解説要約・関連n8nテンプレート・チャンネル情報から手順を抽出した。**映像フレームの直接目視確認は未実施**であり、画面内の細かいUI数値や最新メニュー位置は遼の承認後に直接視聴または `bin/gemini --video` で裏取りする必要がある。

| 動画・チャンネル | URL（確認日：2026-12-02） | 解説されている主な手法・構成 | 確認方法 |
| :--- | :--- | :--- | :--- |
| **Mike Futia** — *Veo 3 Is Here & It's Insane! (Veo 3 + n8n Tutorial)* | https://www.youtube.com/watch?v=PG8vbohK9Vg | n8nからAPI経由（Fal.ai等）でGoogle Veo 3を呼び出し、定期トリガー→AIエージェントによるプロンプト生成→動画生成→Airtableでの素材管理までを自動化する手順 | 正規URL・タイトル確認済み＋Web検索による手順要約（映像フレーム直接確認は未実施） |
| **Cat Cooking解説** — *Go Viral FAST! Make AI-Generated Cat Cooking Videos in Minutes! (YouTube Shorts + TikTok)* | https://www.youtube.com/watch?v=R_0RRe57ugI | ChatGPTで料理手順を複数カットに分割→Leonardo AI / Flux等で9:16の猫シェフ静止画をキャラ固定生成→Hailuo AI / Kling等でI2V動画化→Suno AIでBGM、Pixabay/MMAudioで調理効果音→CapCutでテンポ編集してShorts/TikTokへ書き出す手順 | 正規URL・タイトル確認済み＋Web検索による手順要約（映像フレーム直接確認は未実施） |
| **Leon van Zyl** — *How to Automate YouTube with n8n + Google Veo 3.1* | [YouTube検索出典](https://www.youtube.com/watch?v=974XhGsThmU&vl=en) | n8nとGoogle AI Studio / Veo 3.1を接続し、縦型（9:16）プロンプトをLLMチェーンで構造化、音声付き動画を生成してYouTubeへ自動アップロードする構成 | Web検索によるタイトル・手順要約（映像フレーム直接確認は未実施） |
| **Rajeev Daz** — *How to Automate Viral AI Videos With N8N (Step-by-Step Guide)* | [YouTube検索出典](https://www.youtube.com/watch?v=dIuvKKO0dUw&vl=en) | かわいいキャラ／動物ループ系を想定し、テキストプロンプト→画像生成ノード→動画生成モデル→Telegram/Shorts出力までをn8nで組む手順 | Web検索によるタイトル・手順要約（映像フレーム直接確認は未実施） |
| **AI Rush Hour**（`@airushhour`、登録者約4.19万人） | https://www.youtube.com/@airushhour （[検索出典](https://www.youtube.com/@airushhour)） | 「How To Make Dancing Pet Videos」「How To Make Pet Comedy Videos」等、ペット系AIバイラル動画に特化した手順解説を継続発信 | Web検索によるチャンネル・動画タイトル確認（映像フレーム直接確認は未実施） |
| **Jamie Fenn / The AI Grid**（関連チャンネル群） | [YouTube検索出典](https://www.youtube.com/watch?v=eaB4YFJaGag) | Veo 3を使ったビッグフット等の自撮りVlogプロンプト設計や、Kling 3.0のElements機能によるマルチショット一貫性・最大15秒延長の解説 | Web検索によるチャンネル・解説内容要約（映像フレーム直接確認は未実施） |

### 2-3. 1本あたりの手間と費用の目安（検算できる一次単価と月額試算）

#### ① 動画・画像・音声・合成・投稿の一次料金（確認日：2026-12-02）
| カテゴリ | サービス／モデル | API従量単価 | 月額プラン目安 | 備考 |
| :--- | :--- | :--- | :--- | :--- |
| **動画生成** | **Google Veo 3.1**（Vertex AI） | Lite：**$0.05/s** / Fast：**$0.10/s** / Standard：**$0.40/s** | Google AIプラン経由あり | 8秒＝Lite $0.40・Fast $0.80・Standard $3.20（音声同時生成込み） |
| **動画生成** | **Runway API**（Gen-4 Turbo / 4.5） | Gen-4 Turbo：**$0.05/s**（5 cr/s）<br>Gen-4.5：**$0.12/s**（12 cr/s） | クレジット制プランあり | 公式APIレート $0.01/credit。8秒Turbo＝$0.40 |
| **動画生成** | **Kling AI**（Fal.ai / 公式） | 標準：**$0.05〜$0.07/s**<br>v3 Pro / Omni：**$0.075〜$0.14+/s** | Standard：**$8.80〜$10/月**（660 cr）<br>Pro：**$32.56〜$37/月**（3,000 cr） | 有料プランで商用可・透かし除去 |
| **動画生成** | **Hailuo（MiniMax）** | **$0.025〜$0.08/s**（768p約$0.08/s、2K約$0.13/s） | Standard：**$14.99/月**（~1,000 cr≒768p約140秒）<br>Pro：**$54.99/月** | コスパ重視・動きの滑らかさで人気 |
| **動画生成** | **OpenAI Sora 2系 API** | **提供終了（Discontinued）** | — | 自動化APIパイプラインの選択肢から除外 |
| **画像生成** | **Flux Pro / Flux.2 Pro**（Fal.ai等） | **$0.027〜$0.048 / 枚**（dev/Klein等は~$0.02） | 従量課金 | I2Vのベース静止画1〜3枚で $0.03〜$0.15/本 |
| **音声・効果音** | **ElevenLabs** | TTS API：**$0.04〜$0.08 / 1,000文字** | Free（商用不可）<br>Starter：**$6/月**（商用可・3万cr）<br>Creator：**$22/月**（12.1万cr） | 無言語・環境音型なら不要（$0） |
| **動画合成** | **Creatomate** vs **FFmpeg** | Creatomate：クレジット消費（1080pは高め）<br>FFmpeg：**$0**（自前実行） | Creatomate：**$41〜$45/月〜**<br>FFmpeg：**$0**（VPS月$5等に同居可） | **月30本規模でCreatomateを使うと固定費が支配的になるため、FFmpeg自前合成が圧倒的に有利** |
| **自動投稿API** | **Instagram Graph API** / **X API v2** | IG：**$0**（Resumable Upload対応で動画サーバー不要）<br>X：通常投稿 **$0.015/回**、URL付き **$0.200/回**、Owned Read **$0.001/回** | IG：$0<br>X：固定費$0（プリペイド従量） | 月30投稿（URLなし）ならX投稿API代は **約$0.45/月（約70円）** |

#### ② 遼のアカウント想定（8〜10秒ショート動画・無言語/環境音型・FFmpeg自前合成）の月額検算表（推測含む）
※再生成「ガチャ税」（実測25〜50%の破綻率）を**1.5倍係数**として織り込み、1ドル=150円で概算。

| 構成案 | 1本あたり実費（リロール1.5倍＋画像/LLM/X API込み） | 月30本（1日1本） | 月90本（1日3本） | 手間の目安 |
| :--- | :--- | :--- | :--- | :--- |
| **案1：最安API型**（Flux＋Hailuo 768p or Kling標準 10秒＋MMAudio/環境音＋FFmpeg） | **約 $0.85〜$1.15**（約130〜175円）<br>※内訳目安：画像$0.05＋動画$0.75〜$1.05＋LLM/音/X $0.05 | **約 $26〜$35/月**<br>（**約3,900〜5,300円**＋VPS月$5程度） | **約 $77〜$104/月**<br>（**約1.2〜1.6万円**＋VPS） | 構築後は検品1〜2分/本（Phase 2でほぼ0分） |
| **案2：Veo 3.1 Fast音声同時型**（Veo 3.1 Fast 8秒×リロール1.5倍＋FFmpeg） | **約 $1.25**（約190円）<br>※内訳目安：Veo Fast 8秒$0.80×1.5＝$1.20＋LLM/X $0.05 | **約 $38/月**<br>（**約5,700円**＋VPS月$5程度） | **約 $113/月**<br>（**約1.7万円**＋VPS） | 音声・ASMR同期工程が不要で最短 |
| **案3：手動サブスク型**（Kling Standard $10＋画像AI $10〜30＋CapCut） | 按分で数十円〜数百円 | **約 $20〜$40/月**<br>（**約3,000〜6,000円**） | クレジット超過でPro（$37〜）へ増額要 | **30〜60分/本**（自動化不可） |
| **参考：Creatomate＋Blotato外注型** | 上記API費＋固定費$70/月（Creatomate $41+Blotato $29） | **約 $96〜$108/月**<br>（**約1.4〜1.6万円**） | **約 $147〜$183/月**<br>（**約2.2〜2.7万円**） | ノーコード構築は早いが固定費が重い |

- 出典（確認日：2026-12-02）：
  - [CostGoat（Vertex AI / Veo 3.1 秒単価）](https://costgoat.com/pricing/google-veo)
  - [Runway公式（APIクレジット単価）](https://docs.dev.runwayml.com/guides/pricing/) / [Flexprice（Gen-4 Turbo 5 cr/s・Gen-4.5 12 cr/s）](https://flexprice.io/pricing-index/runway)
  - [TeamDay / Unifically / Myuuu（Fal.ai Flux Pro・Kling v3 Pro・Sora 2 API終了確認）](https://www.teamday.ai/ja/blog/ai-api-pricing-comparison-2026) / [Myuuu](https://dot-ai.myuuu.co.jp/times/articles/1780)
  - [Endless / Cartesia（ElevenLabs月額・API従量料金）](https://endless.app/blog/elevenlabs-pricing)
  - [Creatomate公式 / Capterra（Creatomate有料$41〜$45/月・無料480p透かし制限）](https://www.capterra.com/p/268283/Creatomate/pricing/)
  - [Endless / Wireflow（Kling月額・Hailuo API従量単価）](https://endless.app/blog/kling-pricing) / [Wireflow](https://www.wireflow.ai/blog/hailuo-pricing)
  - [Reddit開発者コミュニティ（25〜50%リロール税）](https://www.reddit.com/r/generativeAI/comments/1x7l7l8/i_compared_what_a_10second_clip_costs_across_17/)

---

## 3. バズっているアカウントの具体例と手法根拠

確認日：2026-12-02

各プラットフォームで実在が確認された代表的なAI動画アカウントを、**事実（本人証言・メディア調査・公式プロフィール）**と**推測**を分けて整理する。なおAI量産系アカウントは削除・改名・凍結の入れ替わりが激しく、下記の中にも既にYouTube側で削除・規制対象となった事例（既存IP模倣寄りや極端なメロドラマ量産）と、存続中の事例（オリジナル無言動物等）の双方が含まれる。またInstagram・Xの匿名系AI動物アカウントは頻繁にハンドル改名・入れ替わりが起きるため、Web検索単体で具体的なハンドルや報道が確認できた事例を中心に掲載している（実地でのInstagram/X内アカウント探索はアカウント共有後に実施予定）。

### 3-1. AI動物（かわいい・食べる・変な行動・物語）の具体例

| アカウント名 / ハンドル | 主な媒体・URL | ジャンル・内容 | フォロワー / 再生数・存続状況 | 使われている手法・ソフトと根拠 |
| :--- | :--- | :--- | :--- | :--- |
| **`@rachelthecatlovers`** | TikTok<br>https://www.tiktok.com/@rachelthecatlovers | 防犯カメラ（Ring風）で撮れた体裁の「トランポリンで跳ねるうさぎ」 | 単発動画で**1.8億〜2億回超再生**（2025年7月投稿で世界的バズ） | **【事実】Google Veo 3**。制作者（22歳のマーケティング担当Andy氏）がWashington Postの取材で「Veo 3での初実験作であり、アルゴリズムを狙って架空の人物『Rachel』と防犯カメラ風演出を設計した」と証言。Mashable / 404 Mediaも暗視風画質と環境音（虫の声・スプリング音）の同時生成、跳躍中のうさぎの合体・消失アーティファクトを指摘 |
| **Meow Ziqi**（喵子柒系） | Douyin中心（TikTok・Instagramへ波及）<br>出典：[SCMP報道](https://www.scmp.com/news/people-culture/china-personalities/article/3373622/ai-generated-cats-showcasing-rural-life-chinese-cuisine-land-major-brand-sponsorships) | 3匹のリアルAI猫（White/Orange/Hat Ziqi）が田舎で料理・伝統工芸をする癒やし動画（李子柒の猫オマージュ） | **フォロワー176万人超・累計5億回超再生**（Prada、Volkswagen、Estée Lauder等が協賛） | **【事実】** 29歳の元不動産コピーライターが自身の飼い猫をモデルにAI生成で制作し、サーバー・GPU計算費に**月約1万元（約$1,500）**を投じているとSCMPが報道。<br>**【推測】** 猫の毛並み・調理動作の一貫性から、高精度な画像固定（参照画像）＋I2V動画生成（Kling / Hailuo系等）＋手動編集を組み合わせているとみられる（単一ソフト名は報道上未特定） |
| **`@cutepawframe`**（Instagram AIペット系事例） | Instagram Reels<br>https://www.instagram.com/cutepawframe/ （出典：[Viralspot分析](https://viralspot.ai/profile_audit/cutepawframe)） | AIペット・クラウド撫で（Cloud Petting）系リールおよび制作ノウハウ発信 | 単発リールで**数百万回再生**規模（同ジャンルの成功AIペットアカウントは数ヶ月で**10万〜50万フォロワー帯**へ到達する傾向が報告されている） | **【事実】** Viralspot・36kr等の分析で、LLM脚本＋Midjourney/Kling/Runway/CapCutによる「ペット非保有の顔出しなしAI動物リール」代表事例として言及。<br>**【推測】** 9:16高精細画像→Kling等I2V→短尺ループ構成 |
| **Pouty Frenchie**（Poppy & Pizza） | YouTube Shorts<br>出典：[Kapwing調査](https://www.kapwing.com/blog/ai-slop-report-the-global-rise-of-low-quality-ai-videos/) / [VidAnalyze](https://vidanalyze.com/channel/poutyfrenchie/about) | フレンチブルドッグがお菓子の森をドライブしたり「クリスタル寿司」を食べたりする子ども向け超現実ショート | **登録者約134万人+・累計24億〜25億回超再生**（Kapwing推定年収約$400万／**2026年時点も存続確認**） | **【事実】** Kapwingの調査レポートおよびThe Guardianが特定。Text-to-Video系自動化パイプラインとTubeBuddy等の最適化ツール活用が報じられている。<br>**【推測】** 既存IPを侵害しないオリジナル犬キャラ＋無言語・子どもの笑い声SE＋高彩度ループ映像で存続しているとみられる |
| **Bandar Apna Dost** | YouTube Shorts<br>出典：[Times of India](https://timesofindia.indiatimes.com/technology/social/meet-bandar-apna-dost-the-india-based-ai-youtube-channel-making-rs-38-crore-and-sparking-the-ai-slop-debate/articleshow/126266743.cms) | 擬人化されたアカゲザルと筋肉質キャラのシュールで無言の連続コメディ | **登録者約276万人+・累計20.7億〜24億回超再生**（Kapwing推定年収約$425万／**2026年時点も存続確認**） | **【事実】** Kapwing・The Guardian・Times of India等がAI生成動画の最高収益クラス事例として報道。セリフなしの3D風テキスト動画生成パイプラインで言語の壁を排除。<br>**【推測】** 同一キャラの反復プロンプト＋ショート尺量産型 |
| **Super Cat League** | YouTube Shorts<br>（バングラデシュ拠点・※後にYouTube規制で削除対象） | 擬人化された猫が恐竜を育てたり鷲と戦ったりするメロドラマ・猫ソープオペラ | ピーク時**登録者390万〜421万人**（※その後YouTubeのAIスロップ規制で削除/処分対象） | **【事実】** Kapwing調査およびThe Guardian・GIGAZINE等で大規模AI猫ストーリーチャンネルとして報道され、その後のYouTube規制で一斉処分の対象になったことが確認されている。<br>**【推測】** ChatGPT脚本＋Midjourney/Leonardo系画像＋Kling/Hailuo系I2Vによる定番AI猫ドラマ手法 |
| **Cuentos Facinantes**（※参考：規制事例） | YouTube Shorts<br>（米国・スペイン語圏・※削除済み） | AI生成アニメ風ショート（ドラゴンボール風の量産動画など） | ピーク時**登録者約595万人**（※YouTubeにより削除） | **【事実】** Kapwing調査で世界最大級のAIスロップ登録者数を記録したが、報道後にYouTubeのスパム・非真正コンテンツ取り締まりでチャンネル削除された |

※なお、猫料理系で登録者1,050万人超の **`Chef Cat ChangAn`**（`@ChefCatChangAn666`）や **`@thatlittlepuff`** は、調査の結果**2019年頃から実在の飼い猫を撮影・編集して作られている実写系チャンネル**であり（SCMP報道・IOL報道で確認）、AI生成アカウントではない。ただしAI猫シェフ動画の「構成の手本」になっているため区別して押さえておく必要がある。

### 3-2. 人間を模した動画・仮想Vlog・Xキュレーターの具体例

| アカウント名 / ハンドル | 主な媒体・URL | ジャンル・内容 | フォロワー / 再生数の目安 | 使われている手法・ソフトと根拠 |
| :--- | :--- | :--- | :--- | :--- |
| **`@big_yowie`**（Big Yowie） | Instagram / TikTok / YouTube<br>https://www.instagram.com/big_yowie/<br>https://www.tiktok.com/@big_yowie | オーストラリア訛りのビッグフット（ヨウィ）がアウトバックで自撮りVlogを撮るコメディ | 複数SNS合計**43万人超**（IG約27.8万人・TikTok約15.1万人）、初期バズで**3,500万〜5,000万回超再生** | **【事実】Google Veo 3 ＋ Kapwing等**。制作者Seiji氏がKapwingとのインタビューや自身のサイト・YouTubeで「Veo 3による自撮り棒Vlog風プロンプト生成→数十パターンの試行から厳選→Kapwing等で編集」という制作手順を公式公開している |
| **`@grannyspills`**（Granny Spills） | Instagram / TikTok<br>https://www.instagram.com/grannyspills/ | ピンク服の70代AIおばあちゃんが恋愛・お金・人生の毒舌アドバイスを語る | Instagram開設**22日で100万人突破**、その後**約220万人規模**へ急伸 | **【事実】Google Veo 3**を活用して制作されていることが複数の分析記事で報じられている（Kolsquare・StartupSpells・Medium）。<br>**【推測】** キャラ外見・衣装（ピンク系）を厳密固定し、Veo 3の自然な口元・音声同時生成で短尺トークを量産 |
| **`@fit_aitana`**（Aitana López） | Instagram<br>https://www.instagram.com/fit_aitana/ | スペイン発のAIフィットネス＆ファッションモデル（制作：広告代理店The Clueless） | Instagram**約40万人**（Kolsquare / VirtualHumans） | **【事実】** 制作会社The Cluelessが取材で「人間のモデルのキャンセルや高額報酬を避けるため、生成AIと画像編集ソフトで制作」と公言。ブランド案件やFanvueで月数千ユーロ収益化 |
| **`@imma.gram`**（imma ※比較用） | Instagram / TikTok / X<br>https://www.instagram.com/imma.gram/ | 日本発のバーチャルモデル（ピンクボブヘア、SK-IIや大阪万博等にも起用） | Instagram**約37.7万人**（Kolsquare） | **【事実】フル生成AIではなく3D CGI合成**。Aww Inc.プロデュース、実写の人間の体・背景に3D CGの頭部を合成する制作手法であることがWikipedia・TOKION・ITmediaで明記されている（生成AI単体との違いを知る比較基準） |
| **`@NickStPierre`** / **`@rowancheung`**（X上のAI動画拡散ハブ） | X（旧Twitter）<br>https://x.com/NickStPierre<br>https://x.com/rowancheung | Kling・Veo 3・Runway・Grok Imagine等の最新AI動画（シュールな動物・検証クリップ含む）を紹介・発信 | XのAI動画・AIニュース領域でトップクラスの拡散力を持つ主要発信者（最新フォロワー数はAPI未取得のため未確定） | **【事実】** Xでは1〜5万人規模の匿名AI動物アカウントでも単発100万〜500万再生が出る非対称構造がある一方、最新モデルを使った「1秒で笑える・驚ける検証クリップ」が引用リポストで連鎖拡散する構造が強い（Mashable・A-Z Animals・GrowthMatrix解説） |

- 主な出典（確認日：2026-12-02）：
  - [Kapwing AI Slop Report](https://www.kapwing.com/blog/ai-slop-report-the-global-rise-of-low-quality-ai-videos/)
  - [The Guardian（AIスロップ・Super Cat League・Pouty Frenchie・削除動向）](https://www.theguardian.com/technology/2025/dec/27/more-than-20-of-videos-shown-to-new-youtube-users-are-ai-slop-study-finds)
  - [Washington Post（`@rachelthecatlovers` 制作者Andy氏のVeo 3証言）](https://www.washingtonpost.com/technology/2025/08/08/bunnies-trampoline-video-ai-fake-tiktok/)
  - [Kapwing（`@big_yowie` 制作者Seiji氏のVeo 3制作ワークフロー解説）](https://www.kapwing.com/resources/what-it-takes-to-make-viral-ai-video-content-we-asked-bigfoot/)
  - [South China Morning Post（実写のChef Cat ChangAn報道）](https://www.scmp.com/video/china/3105449/cooking-cat-becomes-internet-star-china)
  - [StartupSpells（`@grannyspills` のVeo 3活用）](https://startupspells.com/p/grannyspills-ai-influencer-1m-instagram-followers)

---

## 4. 各SNSのAI生成コンテンツ規約・自動投稿API・生成ツールの商用規約

確認日：2026-12-02

「バレずにAI動画を自動投稿すればよい」という前提は2026年現在、**技術的（C2PA・SynthID自動検出）にも規約的（AIラベル義務・非真正コンテンツ規制・公式API要件）にも通用しない**。何が許され、何が義務かを媒体別に整理する。

### 4-1. 各SNSのAI表示義務・リーチ影響・公式自動投稿APIの比較

| SNS | AI生成コンテンツの開示・ラベル要件 | ラベル付与とリーチ影響／違反時の扱い | 収益化・アルゴリズム上の注意点 | 公式自動投稿APIの仕様と実装上の罠 |
| :--- | :--- | :--- | :--- | :--- |
| **Instagram（Meta）** | ・**リアルな合成映像・音声**に「AI info」ラベル付与が必要（色調補正やAI文章キャプションは対象外）<br>・投稿画面の「Add AI label」またはAPIパラメータで申告<br>・**実在人物風のAIペルソナ**は「AI-generated Profile」ラベルが必須 | ・**「AI info」ラベル自体は公式にアルゴリズム直接減点なし**（ただし視聴者心理でシェアが減る可能性は指摘されている）<br>・**無申告のAI人物プロフィールはReels/Exploreのリーチを積極制限**<br>・C2PA・IPTCを自動スキャンし未申告でも自動付与 | ・未申告の誤認誘発コンテンツは違反対象<br>・他媒体の透かし付き転載・非オリジナル動画はレコメンドから除外・抑制 | ・**Instagram Graph API**（プロアカウント＋**Facebookページ連携必須**）。**自アカウント運用のみならDevelopment ModeでMeta App Review不要**<br>・`POST /<IG_ID>/media` で **`is_ai_generated=true`** を指定可<br>・**Resumable Upload**（`rupload.facebook.com`）対応で外部動画サーバー不要。MP4は **Moov Atom先頭（`-movflags +faststart`）・H.264/HEVC（4:2:0・23〜60fps）・AAC（最大48kHz）** 厳守<br>・**60日トークン失効**：長期トークンは発行24時間後〜60日未満の間に定期リフレッシュ（30〜50日周期Cron）必須<br>・**Insights API**：`reach`, `views`, `shares`（＝Sends）, `saved`, `reels_skip_rate`（冒頭3秒スキップ率）, `ig_reels_avg_watch_time`（**ミリ秒返し**）, `ig_reels_video_view_total_time` を自動取得可能<br>・24時間上限：コンテナ400件、公開50〜100件/24h。Audio APIは流行商業曲の多くが対象外 |
| **X（旧Twitter）** | ・Authenticity Policy配下の**合成・操作メディア規約**：公的問題での混乱・安全被害・誤認を狙う虚偽合成メディアを禁止<br>・無害なAIアートやオリジナルキャラ、明示された加工は原則許容<br>・メディア付き投稿の「Made with AI」開示トグル＋C2PA自動検出の2層あり（主要APIラッパーでは `isAIGenerated` 等の自己申告パラメータ統合が進行中） | ・**規約順守の「Automated」ラベル自体による直接リーチ減点はなし**<br>・人の直接操作なしで動くアカウントには公式**「Automated」アカウントラベル**（管理者アカウント紐付け）が必要<br>・スパム挙動・高ブロック/通報率（通報は強烈な負の重み）は**Visibility Filtering（シャドウバン）**を発動 | ・スパム的な高頻度投稿・自動リプライ連鎖は凍結対象<br>・外部URLリンク付き投稿はリーチが強く抑制され、**ネイティブ動画アップロード**が優遇される | ・旧v1.1メディアアップロード廃止→**API v2分割アップロード**（`POST /2/media/upload/initialize` → `append`［5MB以下チャンク］→ `finalize` → `POST /2/tweets`）へ完全移行<br>・**自動返信の厳格制限**：`POST /2/tweets` からの任意アカウントへの自動リプライは、元投稿者から@メンション/引用されている場合（または自分の投稿）を除きAPI側で制限・拒否される<br>・**従量課金制（Pay-Per-Use）標準**（固定月額なし）：通常投稿 **$0.015/回**、**URL付き投稿 $0.200/回**（約13倍のリンク税）、Read $0.005/件、Owned Read $0.001/件<br>・動画尺・容量上限は投稿アカウントのX Premium有無に連動 |
| **TikTok** | ・実在と誤認しうる**リアルなAI映像・音声**に「AI-generated content（AIGC）」トグルでの明示が必須<br>・アニメ調の明らかな創作・軽微な色補正・AI台本は対象外 | ・**正直にAIGCラベルを付けても、それ自体でおすすめ配信は罰せられない**<br>・C2PA自動読取あり。未申告違反時は①警告・強制ラベル、②リーチ制限、③動画削除、④アカウント停止 | ・無申告・欺瞞および低品質大量スパムが収益化・配信の制限対象 | ・**Content Posting API**は公開投稿に**公式API審査（Audit）合格が必須**<br>・未審査アプリは強制的に**非公開（`SELF_ONLY`）**かつ24時間5ユーザー上限<br>・審査通過後も1アカウントあたり**1日約15投稿上限**（手動含む合算） |
| **YouTube（Shorts含む）** | ・現実と誤認しうる**改変・合成コンテンツ**はYouTube StudioまたはAPIで開示義務（明らかなファンタジー・アニメ・色補正・AI台本は除外）<br>・通常は概要欄、機微分野はプレイヤー上に大きく表示 | ・未開示の繰り返しはYouTube側による強制ラベル、動画削除、パートナープログラム（YPP）停止の対象 | ・**2025年7月15日YPP改定**：「繰り返しの多いコンテンツ」を**「非真正コンテンツ（inauthentic content）」**へ改称<br>・AI利用自体は禁止ではないが、人間の創作的付加価値がないテンプレ量産（AIスロップ）は**収益化対象外**。極端な量産チャンネル（Super Cat League・Cuentos Facinantes等）は削除事例あり | ・**YouTube Data API v3**の `videos.insert` / `videos.update` で **`status.containsSyntheticMedia=true`** をプログラム指定可能<br>・APIクォータ制限あり |

### 4-2. 生成AIサービス側の商用利用・透かし規約（見落としやすい落とし穴）

SNS側だけでなく、素材を作る生成AI側の規約確認も必須である（確認日：2026-12-02）。

1. **無料プランの商用利用は軒並み禁止**：**Kling AI**・**Hailuo AI（MiniMax）**・**ElevenLabs**・**Suno**はいずれも無料枠が個人・非商用限定であり、ビジネス用途（将来のBIOLOGUE宣伝アカウント含む）では**有料プラン契約が必須**。特に**Suno**は「有料プラン契約中に月間上限内（例：Pro月20曲・Premier月60曲）でダウンロードした曲のみ商用権付与」で、**無料枠時代に作った曲を後から有料化しても商用権は遡及しない**。
2. **Google Veo 3/3.1は商用経路とSynthIDに注意**：商用利用は**Vertex AI / Gemini Enterprise等の公式商用チャネル**経由が基本。Googleは映像・音声のピクセル/波形に不可視の電子透かし**SynthID**を埋め込んでいる。
3. **透かし・メタデータの意図的除去は規約違反**：Hailuo AI・Suno・Google等はいずれも、権限なくウォーターマークや電子透かし・識別メタデータを改ざん・除去する行為を禁止している。
4. **「有料プラン＝著作権独占」ではない**：有料プランはサービス側の権利許諾・譲渡を行うが、日米欧の著作権法上、人間の創作的寄与が少ない純AI生成物は著作権保護が認められない可能性が高く、「真似されても法的に止めにくい」前提でブランド・キャラ運用を設計する必要がある。

- 主な出典（確認日：2026-12-02）：
  - [Meta Graph API（Development Mode・Resumable Upload・MP4規格・60日トークン更新・Reels Insights `shares`/`reels_skip_rate`/`ig_reels_avg_watch_time`・Audio API公式）](https://developers.facebook.com/documentation/instagram-platform/app-review.md) / [MP4規格公式](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media) / [60日トークン更新公式](https://developers.facebook.com/documentation/instagram-platform/reference/refresh_access_token) / [Reels `reels_skip_rate`公式](https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media/insights) / [Phyllo（ミリ秒仕様）](https://www.getphyllo.com/post/real-time-reels-analytics-using-instagram-reels-api-iv)
  - [Search Engine Watch / AILabelFix（Instagram AI infoラベル非減点・無申告AI人物プロフィール制限）](https://searchenginewatch.com/instagram-ai-influencers-reach/) / [AILabelFix](https://ailabelfix.com/does-ai-info-hurt-instagram-reach/)
  - [PostProxy（Facebookページ必須要件）](https://postproxy.dev/blog/post-to-instagram-via-api/)
  - [C2PA公式](https://spec.c2pa.org/post/meta_pr/)
  - [TikTok Developers（Content Posting API審査・`SELF_ONLY`・1日15件上限）](https://developers.tiktok.com/doc/content-sharing-guidelines)
  - [YouTube公式ブログ（改変/合成コンテンツ開示）](https://blog.youtube/news-and-events/disclosing-ai-generated-content/) / [YouTube Data API v3（`containsSyntheticMedia`）](https://developers.google.com/youtube/data/revision_history?hl=ja)
  - [Upload-Post / Ledge.ai / Publora / FrameOS（X API v2 従量課金・自動返信制限・Made with AIラベル・Visibility Filtering）](https://www.upload-post.com/x-api-pricing/) / [Ledge.ai（自動返信制限）](https://ledge.ai/articles/x_api_reply_restriction_ai_spam_countermeasure) / [Publora（Made with AI）](https://docs.publora.com/endpoints/create-post)
  - [Google DeepMind（SynthID公式）](https://deepmind.google/models/synthid/)
  - [Suno公式利用規約](https://suno.com/terms)

---

## 5. 遼のアカウント向け提案と「完全自動化」の現実的な壁

確認日：2026-12-02

遼のアカウントの前提は **「X・InstagramでAIのかわいい動物動画を投稿し、将来のBIOLOGUE宣伝アカウントの前身として視聴数・フォロワーを完全自動で伸ばす」** ことである。この条件に照らして、狙うべきジャンル・手法・BIOLOGUE移行時の落とし穴と、完全自動化で実際に詰まるポイントを整理する。

### 5-1. 遼のアカウントに近いジャンル・手法の比較評価

（※BIOLOGUEの具体的な事業・商品詳細は未共有のため、「名称および動物アカウントを前身とする方針から、クリーンで信頼感を損ねないブランド移行が必要である」という前提は**推測**として扱う）

| 候補ジャンル | 適合度 | 推奨手法（ツール） | 強い点（X・IG適性） | 懸念点・リスク |
| :--- | :---: | :--- | :--- | :--- |
| **A. 指乗せ極小動物／ミニチュア動物の癒やし日常（7〜12秒・1〜2カット完結）** | **◎ 最有力** | 画像固定（Flux.2 Pro / Midjourney）→ I2V（Kling / Hailuo / Runway Gen-4 Turbo）または Veo 3.1 Fast（環境音込み）→ FFmpeg仕上げ | ・言語不要でグローバルに伸びる<br>・1〜2カット完結のため**物理破綻・キャラ崩れが最小**で自動化適性が最も高い<br>・IGの最重要指標「完視聴＋DMシェア（Sends Per Reach）」と高相性<br>・清潔感が高く、将来のBIOLOGUE宣伝への移行を阻害しない（推測） | ・Xでは「可愛い無言動画だけ」だと初速が弱くなりやすく、逆に日本Xでポエム調キャプションを付けると「AI猫ボット」としてブロックされるリスクがある |
| **B. かわいい動物×穏やかな料理・食事ASMR（10〜20秒・2〜4カット）** | **○ 有力** | キャラ参照画像固定（Leonardo / Kling Elements）→ Kling / Hailuo I2V ＋ MMAudio（ASMR効果音）または Veo 3.1 Fast | ・視覚＋咀嚼/調理音の聴覚フックでループ率が高い<br>・Instagram Audio APIの「流行曲制限」に依存せず**MP4焼き込み音で完結**できる<br>・シリーズ化でフォロワー定着（ファン化）が狙える | ・カット数が増えるほどキャラ一貫性維持と「再生成税（25〜50%）」が跳ね上がる<br>・不自然な食べ方（手足や器の溶解）を弾く検品が不可欠 |
| **C. マイクロカメラPOVの小さな生き物（ハリネズミ・小鳥・子猫等の自然目線）** | **○ テスト枠** | Veo 3.1 Fast または Kling I2V（自然環境音込み） | ・「見たことがない視点」で最初の1秒の離脱率が低い<br>・生き物・自然モチーフのためBIOLOGUEとの親和性が高い可能性（推測） | ・単調になりやすいため、季節・場所・生き物のバリエーション設計が必要 |
| **D. 防犯カメラ風・シュール行動（うさぎトランポリン系）** | **△ 条件付き** | Google Veo 3.1 Fast（夜間・環境音同時生成） | ・Xでの引用リポスト・リプライ誘発力は非常に強い | ・「本物の防犯カメラ映像」と誤認させる演出は規約違反・炎上リスクが高く、将来の企業/サービス宣伝アカウントには不向き。やるならAI明示のコメディ枠に限定すべき |
| **E. AI猫メロドラマ（Super Cat League型）／人間模倣（毒舌おばあちゃん・街頭インタビュー）** | **× 非推奨** | 多段カットI2V / Veo 3トーク | ・一時的な再生爆発事例はある | ・猫メロドラマは「AIスロップ」として規制・削除・ブランド毀損リスクが高い<br>・人間模倣は言語依存・動物アカウントの主旨とのズレ・Instagramの無申告AI人物制限対象 |

### 5-2. ターゲット言語圏とキャラ構成の比較（遼の判断材料）

| 設計軸 | パターン1 | パターン2 | SAOの見解（推測） |
| :--- | :--- | :--- | :--- |
| **言語圏** | **無言語・英語短文（グローバル狙い）**<br>・再生母数が圧倒的に大きい<br>・Instagram Reelsで特に伸びやすい | **日本語圏特化**<br>・将来のBIOLOGUEが日本向け商材なら見込み客の純度が高い<br>・ただし2026年の日本Xでは「AI猫＋ポエム調」がブロック対象になりやすい（Hashout報道） | BIOLOGUEの商圏が日本中心なら、**映像は無言語で世界共通の可愛さにしつつ、Xのみ自然な短い日本語（ポエム禁止・AI明示）で発信**するのが最もバランスが良い |
| **キャラ構成** | **1キャラ固定型**（例：特定のミニ動物キャラ）<br>・フォロワー定着とブランド資産化に強い<br>・参照画像ロックが必須で自動化難易度は中〜高 | **多動物バラエティ型**（毎回異なる動物）<br>・企画が枯れにくく完全自動の実装が容易<br>・1本ごとの当たり外れが大きくファン定着は弱め | Phase 1は**多動物バラエティ型で当たり動物を探索**し、最も反応が良かった動物をPhase 2以降で**準固定キャラ化**する段階設計が合理的 |

### 5-3. 「動物アカウント → BIOLOGUE宣伝アカウント」移行時の落とし穴（先に知っておくべき前提）

確認日：2026-12-02

動物テーマページで数万人規模のフォロワーを集めた後、ある日突然「BIOLOGUEの宣伝アカウント」へ切り替えると、**受動エンタメ層（かわいい動物目当て）が宣伝投稿をスルーし、初動反応の急落によってアルゴリズムから「反応の悪いアカウント」と判定されてリーチが壊滅しやすい**ことがSNS運用実務で広く指摘されている（出典：[Sigur Solutions](https://sigursolutions.com/why-your-instagram-reach-dropped/) / [Virallized](https://www.virallized.com/blog/why-instagram-reach-dropped-how-to-fix-it) / [Beautiful Foodie](https://beautifulfoodie.com/journal/change-niche-on-instagram/)）。これを防ぐ選択肢は以下の2通りである。

| 移行方式 | やり方・ルール | メリット | リスク・注意点 |
| :--- | :--- | :--- | :--- |
| **案1：ソフトピボット（同一アカウントを4〜6週間かけて移行）** | ・最初からBIOLOGUEと接点のある動物・自然テーマに少し寄せておく<br>・移行時は**過去のバズ動画を一斉削除しない**（アカウント履歴・検索流入が壊れるため、必要なら一部アーカイブのみ）<br>・4〜6週間かけて「動物フック×ブランド要素」のブリッジ投稿を混ぜ、既存フォロワーの自然な離脱と新規層の入れ替えを待つ | 1アカウントに運用コストとフォロワー数（社会的証明）を集約できる | 移行初期の一時的なリーチ低下は避けられない。BIOLOGUEと動物動画の親和性が低い場合は「属性ズレ」が残る |
| **案2：姉妹アカウント併走（動物アカウントは看板のまま残す）** | ・AI動物アカウントは動物エンタメのまま完全自動で伸ばし続ける<br>・BIOLOGUE公式アカウントを別途立ち上げ、プロフィール欄・固定投稿・ストーリーズから興味層だけを送客する | 動物アカウントのアルゴリズム評価を壊さず、BIOLOGUE公式側は濃い見込み客だけで綺麗なアルゴリズムを育てられる | 2アカウント管理になる（ただし動物側を完全自動化すれば運用負荷は最小化できる：推測） |

### 5-4. XとInstagramのアルゴリズム差・実測ベンチマーク（2026年最新仕様）

確認日：2026-12-02

| 項目 | Instagram Reels | X（旧Twitter）ネイティブ動画 |
| :--- | :--- | :--- |
| **推薦エンジン** | 面別モデル（Reelsタブ／フィード）。**Watch Time（完視聴・ループ）**、**Sends Per Reach（DMシェア率：非フォロワー拡散で最重要）**、**Likes Per Reach**で小規模テストから拡大 | 2025年末〜2026年に旧Heavy Ranker（2023年公開のScala実装・いわゆる「150倍」等の固定倍率）から、xAI/Grok系のTransformer推薦基盤 **「Phoenix」**（`xai-org/x-algorithm`、Rust/Python）へ刷新。多行動の確率を動的予測 |
| **冒頭離脱ベンチマーク** | **最初の3秒で60〜65%が離脱**（Socialinsider / PC Media House）。APIでも `reels_skip_rate` として直接計測可能 | 自動再生タイムラインで**デフォルト無音閲覧が多い**。音声頼みではなく冒頭5秒以内の視覚的驚き＋投稿テキストの一言が必須 |
| **尺のベンチマークとAI動画の最適解** | 一般Reels全体は30〜60秒が中央値リーチ最強（3分超はリーチ約49%減）。ただしAI動画は長尺ほど物理破綻とAPI費が増えるため、**7〜15秒の高密度ループ（完視聴100%超狙い）**から検証するのが現実的（推測） | インフィード最適尺は**15〜45秒**（短尺7〜15秒のループ動画もタイムライン消化率が高い） |
| **投稿頻度目安** | 一般ベンチマークは**週3〜5本**（AI検証期は初期ウォームアップで週3〜4本→安定後に1日1本へ引き上げ：推測） | 全体で1日3〜4投稿、動画は週2〜3本〜1日1本（新規アカウントへの急激な自動連投はスパム判定リスク） |
| **マイナス評価の罠** | 他媒体の透かし付き転載・低オリジナル動画のレコメンド除外 | **ブロック・ミュート・通報・「興味なし」に極めて強い負の重み**（通報は数百いいね分を吹き飛ばす水準）。2026年日本Xの「不自然なAI猫ポエム自動アカウント」へのブロック自衛文脈に乗ると即失速 |

- 出典（確認日：2026-12-02）：
  - [ZoomSphere（Instagram ReelsのWatch Time・Sends Per Reach）](https://www.zoomsphere.com/blog/instagram-algorithm-2026-what-actually-gets-reach)
  - [Socialinsider / Hootsuite / Buffer（Reels 3秒離脱60〜65%・尺と3分超49%減・X動画15〜45秒と無音閲覧・投稿頻度ベンチマーク）](https://pcmediahouse.com/best-reel-length-for-engagement/) / [Hootsuite](https://blog.hootsuite.com/social-media-video-length/) / [Buffer](https://buffer.com/resources/social-media-marketing-strategy/)
  - [PostEverywhere / FrameOS（Xの2025〜2026年Phoenix移行・旧2023年150倍重みの失効・ブロック等の負の重み）](https://posteverywhere.ai/blog/how-the-x-twitter-algorithm-works) / [FrameOS](https://frameos.studio/blog/twitter-algorithm)
  - [Hashout（2026年日本XにおけるAI猫自動アカウントへの不信・ブロック自衛動向）](https://hashout.jp/sns/2310/)

### 5-5. 「完全自動で回す」のに本当に難しい6つの壁

Reddit（r/n8n, r/Automation）や開発者ブログでは、**完全放置の自動動画チャンネルは品質破綻・アルゴリズム低評価・シャドウバン・APIエラーにより大半（コミュニティ上では比喩的に「99%」と表現される）が伸びずに止まる**と指摘されている（出典：[Reddit開発者議論](https://www.reddit.com/r/n8n/comments/1ptqtbp/i_crushed_my_ai_video_costs_to_0_here_is_the/) 、確認日：2026-12-02）。具体的に詰まるのは次の6点である。

1. **「緑の成功（Green Run）」の罠と25〜50%の破綻率（品質ゲート不在）**
   - 動画生成APIが `HTTP 200 OK` で完了しても、「動物の足が5本ある」「顔が途中で別個体になる」「背景が溶ける」「1秒目がぼやける」といった破綻が実測25〜50%の頻度で起きる。
   - 無検品で自動投稿すると、Instagramでは3秒視聴率が壊滅し、Xでは「不気味なAIボット」としてブロック（Phoenixの強烈な減点）を食らう。
   - **VLM自動検品（Phase 2）の限界も認識が必要**：静止フレーム抽出＋VLM検査は「足の本数・顔崩れ・文字化け」の自動排除には有効だが、**フレーム間の不自然なモーフィングや微妙な音ズレは静止画検査だけでは見逃しやすい**（推測）。そのため完全放置でも週1回の抜き取り監査は残すべきである。
2. **Instagram Audio APIの「流行音源が使えない」制約**
   - MetaのAudio API（`GET /ig_audio`）は第三者API利用が許諾された音源しか返さないため、**Instagramアプリ上で流行している商業トレンド曲の多くがAPI経由では付けられない**（ビジネスアカウントは商用音源制限が厳しく、投稿前プレビューも不可）。
   - したがって完全自動化を狙うなら、流行曲頼みの「動物ダンス系」ではなく、**Veo 3ネイティブ音／MMAudioのASMR・環境音／商用許諾済みオリジナルBGMをMP4に焼き込んで完結するジャンル**を選ぶ必要がある。
3. **規約・ラベル・スパム判定・認証失効の壁**
   - Instagramは公式Graph APIで `is_ai_generated=true` を付けて投稿でき（自アカウントのみならDevelopment Modeで審査不要・Facebookページ連携必須）、Xは完全自動アカウントに「Automated」ラベル表示が必要。
   - **長期アクセストークン60日失効の罠**：Instagramの長期トークンは60日で切れるため、30〜50日周期の自動リフレッシュCronを組み忘れると2ヶ月目に自動投稿が停止する。
   - またXではAPIからの任意アカウントへの自動リプライ自体が制限されており、短時間の大量自動連投（特に開設直後の新規アカウント）もVisibility Filtering（シャドウバン）を招く。将来BIOLOGUEのURLを貼る際もX API v2の「リンク税（$0.20/回）」とリーチ低下への配慮が要る。
4. **「最初の1秒」とテンポ編集・MP4規格の自動化の難しさ**
   - Instagram Reelsは冒頭3秒で60〜65%が離脱し、Xはデフォルト無音閲覧が多い。動画生成AIは冒頭0.5〜1秒が静止・ぼやけがちなので、FFmpegでの動き検知トリミングや、Instagram Resumable Upload必須の **`-movflags +faststart`・H.264（4:2:0）・AAC** への厳密な再エンコードパイプラインを組む必要がある。
5. **非同期APIの失敗・仕様変更によるサイレント停止**
   - 動画生成・Instagramコンテナ処理（`FINISHED`ポーリング）・Xメディア分割アップロードはいずれも非同期であり、タイムアウト・コーデック不一致・サードパーティAPI仕様変更で無音停止しやすい。再試行・エラー通知・ログ保存が必須。
6. **「作って投稿する」だけでは伸びない（数字→改善ループの壁）**
   - 生成と投稿を自動化しても、同じプロンプトを回し続けると飽きられて再生数が0に張り付く。Instagram Insights API（`reels_skip_rate`・`shares`/`reach`・`ig_reels_avg_watch_time`［ミリ秒÷1000］）やX API（Owned Read $0.001/件）から投稿48時間後の数値を自動取得し、「当たった動物×シチュエーション」を次週の企画プロンプトへ反映する仕組みまで作って初めて「自動で伸びる」状態になる（推測）。

### 5-6. SAOとしての推奨ロードマップとフェーズ移行基準（推測を含む実行案）

アカウント共有と遼の方針決定後、以下の3段階で構築するのが最も手戻りが少なく安全である。

| フェーズ | 期間目安（推測） | 自動化の範囲・立ち上げ方 | 狙いと次フェーズへの移行基準（推測目安） |
| :--- | :--- | :--- | :--- |
| **Phase 1：型の検証（半自動）** | 2〜4週間 | 最初の1〜2週間は新規アカウントのスパム誤判定を避けるため**週3〜4本→1日1本へ段階的に増やす**。企画〜動画生成（I2V型とVeo 3.1 Fastを比較）〜FFmpeg規格整形（`faststart`）まで自動化し、**投稿前だけSAO/遼が1本1分検品**して公式API（IG Development Mode `is_ai_generated=true`・X v2）で予約投稿 | 3ジャンル（極小動物／動物ASMR／マイクロPOV）を10〜20本比較し、**①IGの3秒維持率（`1 - reels_skip_rate`）が50%超、②平均視聴時間が動画尺の80%超、③Xでブロック・通報兆候（リーチ急落）なし**を満たす「勝ち型」を1〜2個特定 |
| **Phase 2：VLM自動検品による準完全自動** | 2〜3ヶ月目 | 勝ち型テンプレートを固定。生成後にマルチモーダルAI（VLM）で複数フレームを検査し、**「足の本数・顔崩れ・不自然な文字・冒頭ぼやけ」を自動NG判定→最大2回自動リロール**。合格品のみ公式APIで自動投稿（IG 60日トークン自動更新Cronも稼働） | 人の検品作業をほぼゼロ化（週1回の抜き取り監査のみ残す）。**4週間連続でAPIエラー停止ゼロ・自動リロール後の合格率70%以上**を安定維持 |
| **Phase 3：数字連動の完全自動グロース＆BIOLOGUE接続** | 4ヶ月目〜 | 投稿48時間後の数字（IG Insights `reels_skip_rate`/`shares`/`reach`/`ig_reels_avg_watch_time`・X Owned Read）を自動集計し、上位20%の勝ちパターン（動物種・構図・尺・キャプション型）を次週の企画生成プロンプトへ自動反映 | 「完全自動で伸ばす」ループを確立し、フォロワー基盤ができた段階で遼が決めた方式（ソフトピボット or 姉妹アカウント送客）でBIOLOGUE宣伝へ接続 |

---

## 改訂履歴
- 2026-12-02（初版〜1/5周目）：流行ジャンル・制作手法・英語YouTube解説・バズアカウント実例・各SNS規約と公式API・遼向け戦略と自動化障壁の全体像を作成。
- 2026-12-02（深掘り 2/5 周目）：Xアルゴリズムの「150倍」が2023年旧Heavy Ranker基準であることを裏取りして2026年Phoenix（Grok系）＋ブロック減点構造へ修正し、日本XのAI猫ボットへのブロック自衛動向（Hashout報道）、Runway/Hailuo/Klingの一次料金、英語YouTubeチャンネル`@airushhour`、ターゲット言語圏・キャラ固定比較表を追加。全出典をMarkdownリンクへ整理。
- 2026-12-02（深掘り 3/5 周目）：OpenAI Sora 2系API提供終了を確認し、画像（Flux）・音声（ElevenLabs）・合成（Creatomate $41〜$45/月 vs FFmpeg $0）・投稿APIの一次料金と月30本/90本の検算表を追加。さらにInstagram Graph APIのDevelopment Mode審査不要（Facebookページ連携必須）およびReels Insights視聴時間API、Reels 3秒離脱率60〜65%・X無音閲覧等の実測ベンチマーク、IG事例`@cutepawframe`、VLM自動検品の限界を追記。
- 2026-12-02（深掘り 4/5 周目）：3行要約と検算表の金額ズレ（$14〜$48→$26〜$38）および見出し番号誤記（2-3③→2-3②）を修正。Instagram「AI info」／X「Automated」ラベルは直接減点なし（無申告AI人物プロフィールや高ブロック率が減点要因）であることを裏取りし、IG Resumable Upload（`rupload.facebook.com`・`-movflags +faststart`）・60日長期トークン自動更新要件、さらに動物アカウント→BIOLOGUE宣伝移行時の「属性ズレ」リスクと2方式（ソフトピボット vs 姉妹アカウント併走）を追加。
- 2026-12-02（深掘り 5/5 周目・最終版）：Instagram Insights APIで `shares`（Sends）・`reels_skip_rate`（3秒スキップ率）・`ig_reels_avg_watch_time`（ミリ秒返し）まで公式取得できること、X API v2の任意アカウント向け自動返信制限および「Made with AI」開示動向、`Bandar Apna Dost`・`Pouty Frenchie` の2026年存続状況を裏取り反映。冒頭の「遼が決めること」を優先度別（今日決める必須4点＋共有後2点・SAO推奨案付き）に再編し、ロードマップに初期ウォームアップとフェーズ移行KPI基準を加えて仕上げた。
- 2026-12-02 Charly監査：出典の大半（61件）がGoogle検索の一時的な転送URL（vertexaisearch…、時間が経つと開けなくなる）だったため、60件を元の記事URLに置き換えた。The Guardianの1件は転送先を取れず転送URLのまま。YouTube 3件（@airushhour・PG8vbohK9Vg・R_0RRe57ugI）は実在を確認。Instagram・TikTokのアカウントはログインなしでは中身が見えず、実在は未確認。Sora 2 API終了は OpenAI公式ヘルプ（https://help.openai.com/en/articles/20001152、2026-09-24終了予定と記載）で裏付けを確認。その他の数字・料金は未監査
