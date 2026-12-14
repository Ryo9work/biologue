# リスクがあって面白い状況は、どう作るか

調べた日：2026-11-12（BCI）。遼の依頼：「タルコフはなぜ面白くて流行るのか」「他のリスクがあって面白いゲーム」「リスク設計が悪くて萎えさせた例」を、人間の心の働き（行動経済学・心理学）と論文も含めて。

BIOLOGUEで何を決めるかは [docs/ideas/risk-reward.md](../ideas/risk-reward.md)（遼の考えを育てる文書）に分けて書く。ここは外の調査だけ。

出典の確かさは [README](README.md) の①〜④で示す。【今回確認】は今日ページを開いて中身を確かめたもの。【既知・未照合】は有名な研究で、今回は原文を開いていないもの。

---

## 1. 結論（先に）

リスクが面白くなるのは、次の4つがそろったとき。どれかが欠けると「萎え」になる。

| # | 条件 | 一言で | 欠けたとき |
|---|---|---|---|
| 1 | **何を賭けるかを自分で選べる** | 負けても「自分の判断だった」と思える | 理不尽に取られた、と感じる |
| 2 | **失う量が前もって分かり、上限がある** | 賭け金は入る前に決まる | 終わってみるまで怖さが読めず、挑戦をやめる |
| 3 | **底がある（ゼロにはならない）** | 全部失っても、また挑める | 一度の負けで遊べなくなり、ゲームを離れる |
| 4 | **得るものが、失う怖さに見合う** | 勝った時の喜びが大きい | 安全な遊び方だけが残り、緊張が消える |

タルコフはこの4つを満たしたうえで、4の振れ幅を極端に大きくしている。だから強く刺さるが、人を選ぶ。

---

## 2. 心の働き：なぜ「失う」は強いのか

| 研究 | 中身 | BIOLOGUEへの意味 | 確かさ |
|---|---|---|---|
| プロスペクト理論（Kahneman & Tversky 1979, *Econometrica*） | 同じ量でも、失う痛みは得る喜びよりおよそ2倍強く感じる（損失回避） | 失う仕組みは少しでも強く効く。足すときは「得る側」を厚くしないと釣り合わない | 【既知・未照合】 |
| ゲームでの損失回避（Tome 2021, サスカチュワン大 修士論文, 300人・3実験） | ゼルダ風のゲームで、仮想のお金を賭けさせた。一時的なデジタルの世界の、仮想で限りのあるお金なのに、全実験で強く損を避けた | ゲームの中のカードでも、現実と同じように「損したくない」が働く | ③相当（大学の論文庫）【今回確認】 |
| 保有効果（Kahneman, Knetsch & Thaler 1990） | 自分の持ち物になった瞬間に、価値を高く感じる | 育てた・選んだカードほど失うのが痛い。持ち込んだデッキ＝最も痛い場所 | 【既知・未照合】 |
| サンクコスト（Arkes & Blumer 1985） | すでに払ったもの（時間・お金）を取り返そうとして判断が歪む | 「ここまで来たのに」で失うと、痛みが最大になる。遼の言う「負のサンクコスト」 | 【既知・未照合】 |
| 失敗の芸術（Juul 2013, MIT Press *The Art of Failure*） | ゲームの失敗は「自分が足りなかった」と感じさせ、それを取り返したくて人はまた遊ぶ | 負けの原因が自分にあると思えると、次へ向かう。運や仕組みのせいだと思うと、離れる | ①出版社・著者サイト【今回確認】 |
| DayZのパーマデス（Allison, Carter & Gibbs 2015 OzCHI, 1,704人の調査／Carter & Allison 2017） | 死ねば全部失う仕組みが、入れ込み・決断の重み・人との関わりを強めた。良い体験になる条件は「意味がある」こと | 失うことに意味（物語・選んだ理由）があれば、痛みが体験の深さに変わる | ③学会論文【今回確認（概要）】 |
| パーマデスと挫折（台湾・政治大の修士論文, Don't Starve Together, 65人） | パーマデスは挫折感をはっきり強めた。それでも「意味」の働きで遊び続けさせうる | 失う仕組みはそれだけで挫折を生む。意味づけがない失いは、ただの罰 | ③大学の論文庫【今回確認（概要）】 |

**ここは今は覚えなくてよい：** 研究名。判断に必要なのは「失う痛みは得る喜びの約2倍」と「自分で選んだ失いは受け入れられる」の2点だけ。

---

## 3. なぜタルコフは面白くて流行るのか

Escape from Tarkov（Battlestate Games）。武器・装備を持ち込んで出撃し、生きて脱出すれば拾った物を持ち帰れる。死ねば持ち込んだ物も拾った物も失う（「脱出系シューター」という分野を作った）。

### 3.1 作り手の言葉

スタジオ代表 Nikita Buyanov（Insider Gamingのインタビュー。2025-12-26 CPG記事が引用）：

> "Tarkov is made for satisfaction, not for fun."（タルコフは楽しさではなく、達成感のために作っている）
> "It's polarizing. You get everything or you get nothing."（極端だ。全部得るか、何も得ないか）

③メディアの引用【今回確認】。作り手自身が「人を選ぶ」ことを承知で作っている点が大事。

### 3.2 面白さの仕組み（1章の4条件に当てはめる）

| 条件 | タルコフでの作り方 |
|---|---|
| 1 自分で選ぶ | 何を持ち込むかは毎回プレイヤーが決める。安い装備で行くか、全財産で行くか。EVE Onlineでも同じ考えが合言葉になっている：「失って困る船には乗るな」 |
| 2 上限が分かる | 失うのは「今回持ち込んだ物＋拾った物」だけ。倉庫の物は失わない。出撃前に賭け金が確定する |
| 3 底がある | ①**セキュアコンテナ**：死んでも中身は失わない小さな箱 ②**保険**：失った装備が条件つきで戻る ③**スカブ（Scav）出撃**：装備なしの無料の出撃が待ち時間ごとにでき、ゼロからでも立て直せる ④**ワイプ**：定期的に全員の持ち物をリセットし、差を戻す |
| 4 見合う報酬 | 失う怖さ（損失回避で約2倍）があるから、脱出できたときの喜びが大きい。「脱出する／もう少し粘る」を自分で決める賭けが毎回ある |

### 3.3 流行った理由（推測を含む）

- 一回ごとの話が生まれやすく、配信映えする（勝ちも負けも劇的）。DayZの研究が示した「失うから入れ込む」と同じ構造
- 怖さを薄める道具（スカブ・コンテナ）があるので、初心者も底から這い上がれる
- **推測（BCI）**：「全部失う」の怖さは、2の上限と3の底があって初めて耐えられる。タルコフの本当の発明は、失う仕組みそのものより、失う範囲の線引きにある

---

## 4. リスクがあって面白い他の例

| ゲーム | 何を賭けるか | 面白さを支える工夫 | 出典 |
|---|---|---|---|
| ハースストーン アリーナ（カードゲーム） | 入場料（ゴールド）だけ。自分のコレクションは失わない | 失うのは入場料で一律。報酬は**勝ち数だけ**で決まり、負けは数えない。どんな結果でもパック1つは必ずもらえる。7勝で入場料を取り戻せる（「無限に回せる」腕前の目標になる） | ①Blizzard公式ブログ、③④攻略サイト【今回確認（概要）】 |
| EVE Online | 乗っている宇宙船（壊れると消える） | 「失って困る船には乗るな」が文化になり、何を賭けるかを自分で決める。壊れた船の分だけ新しい需要が生まれ、経済が回る | ③Engadget 2008、④公式フォーラム |
| DayZ | キャラクターと持ち物すべて（パーマデス） | 失うから一つひとつの判断と出会いが重くなる | ③学会論文 |
| ARC Raiders（脱出系） | 持ち込んだ装備 | 無料の装備セットで、失う物ゼロで出撃もできる。怖さで出撃しなくなるのを防ぐ | ③Gfinity・ComicBook |
| Hades／Dead Cells（ローグライト） | ラン中の強化だけ。ラン外の成長は失わない | 失うのはラン内の物だけ。ラン外の成長がゆっくり積み上がる。※比較：BIOLOGUEの「ベーシックは失わない」に近い | ④コミュニティ・ブログ（意見として） |

**共通点：** 失う範囲が「その回に持ち込んだ物」に限られ、入る前に分かる。そして必ず底がある。

---

## 5. リスク設計が悪くて萎えさせた例

| ゲーム | 何が起きたか | 欠けた条件 | 出典 |
|---|---|---|---|
| タルコフ「ハードコアワイプ」（2025年7月） | セキュアコンテナを弱め、保険を大幅に値上げし、序盤の任務を止め、スカブの待ち時間を延ばした。底を一度に削った結果、多くのプレイヤーが資金切れになり、「歴代で最も賛否の割れたワイプ」と報じられた。運営は**24時間以内に**任務を戻し、保険を値下げし、スカブの待ち時間を短くした。配信の視聴者のピークは2020年以降のワイプで最低 | 3 底 | ③Insider Gaming 2025-07-11、Prima Games【今回確認】 |
| New World（Amazon、2020年） | 当初は「倒した相手の持ち物を全部奪える」自由な対人戦の予定だった。開発初期の試遊で弱い者狩りが横行し、対人戦は自分で参加を選ぶ方式に変えた | 1 自分で選ぶ（襲われる側は賭けを選べない） | ③MassivelyOP、①公式ニュース「The Evolution of New World's PvP」 |
| Artifact（Valve、2018年） | 遊ぶほぼ全てのモードに、毎回お金（チケット）がかかった。「何でもお金がかかる」と批判され、後から無料モードを足した。2021年に開発を止めた | 3 底（無料で挑み直す道がない） | ③PC Gamer・GamesRadar【今回確認（概要）】。開発中止は【既知・未照合】 |
| EVE Online（一部のプレイヤーの声） | 「損は受け入れる。でも失った物を取り戻す作業が、仕事のように感じる」 | 4 見合う報酬（取り戻す作業が楽しくない） | ④公式フォーラム 2026 |
| ARC Raiders の無料装備（逆の失敗） | 無料装備が手軽すぎると、本気の装備を持ち込む理由がなくなり、緊張が薄れるという批評 | 4 の逆：安全すぎる | ③ComicBook |
| Diablo III のオークションハウス（報酬側の失敗、2014年に閉鎖） | 一番良い装備が店で買え、自分で拾う喜びが消えた | 4 見合う報酬（報酬の価値が壊れた） | ③Game Developer・PC Gamer |

### パターンとしてまとめると

| 萎えの型 | 中身 | BIOLOGUEで起きうる形 |
|---|---|---|
| **底が抜ける** | 一度負けると、次に同じ挑戦ができない | 理想のデッキを失って、もう一度試すことすらできない（遼の指摘そのもの） |
| **賭けを選べない** | 何をどれだけ失うかを、自分で決められない | 持ち込みが多く、全部がリスクに乗る |
| **ゴールが近いほど痛い** | サンクコストで痛みが最大になる | ボス直前で負けて多く失う |
| **抜け道が最適解になる** | 損を減らす行動が、ゲームの意図と逆になる | 進み具合で失う枚数が変わると「早めに諦めてパックだけもらう」が得になる |
| **安全すぎる** | 失うものがなく緊張がない | ベーシックだけで回ると、持ち込みの判断に意味がなくなる |

---

## 6. 出典

- Kahneman, D. & Tversky, A. (1979). Prospect Theory. *Econometrica* 47(2)【既知・未照合】
- Kahneman, D., Knetsch, J. & Thaler, R. (1990). Experimental Tests of the Endowment Effect. *Journal of Political Economy* 98(6)【既知・未照合】
- Arkes, H. & Blumer, C. (1985). The Psychology of Sunk Cost. *Organizational Behavior and Human Decision Processes* 35(1)【既知・未照合】
- Tome, N. (2021). [Presence and Effects of Loss Aversion in an Adventure Video Game](https://harvest.usask.ca/items/2d0daa40-da4f-4783-8892-6f1272bff45f/full). M.Sc. thesis, University of Saskatchewan
- Juul, J. (2013). [The Art of Failure](https://jesperjuul.net/artoffailure/about.html). MIT Press
- Allison, F., Carter, M. & Gibbs, M. (2015). [DayZ permadeath, OzCHI](https://minerva-access.unimelb.edu.au/server/api/core/bitstreams/521e9221-99df-5e08-9bdb-90c36a604eae/content)
- Carter, M. & Allison, F. (2017). [Fear, loss and meaningful play: Permadeath in DayZ](https://www.doi.org/10.1386/jgvw.9.2.143_1). *Journal of Gaming & Virtual Worlds* 9(2)
- [政治大学 修士論文（Don't Starve Together のパーマデス）](https://thesis.lib.nccu.edu.tw/thesis/detail/b6a7e5c99b153b3ae67e5b7ab41e1f11)
- [CPG：Battlestate says Tarkov is made for satisfaction, not for fun](https://consolepcgaming.com/battlestate-says-tarkov-is-made-for-satisfaction-not-for-fun)（2025-12-26）
- [Insider Gaming：Tarkov hardcore wipe experiment backfired](https://insider-gaming.com/tarkov-hardcore-wipe-experiment-backfired/)（2025-07-11）
- [Prima Games：Players are giving up on Tarkov's hardcore wipe and BSG responds](https://primagames.com/news/players-are-giving-up-on-escape-from-tarkovs-hardcore-wipe-and-bsg-responds)
- [Game Theory – Inside the Mind of Gear Fear](https://cmsweb.utsc.utoronto.ca/c46blog-f19/?p=1296)（トロント大の授業ブログ。④相当）
- [Gfinity：How ARC Raiders solves gear fear with free loadouts](https://www.gfinityesports.com/article/how-arc-raiders-solves-extraction-shooter-gear-fear-with-free-loadouts)
- [ComicBook：ARC Raiders free kits are easing entry but threatening gear fear](https://comicbook.com/gaming/feature/arc-raiders-free-kits-are-easing-entry-but-threatening-gear-fear/)
- [Blizzard：The Key to the Hearthstone Arena](https://playhearthstone.com/en-gb/blog/10529909)
- [Icy Veins：Hearthstone Arena starter guide](https://www.icy-veins.com/hearthstone/arena-starter-guide)
- [Engadget：EVE Evolved: The cost of failure](https://www.engadget.com/2008-10-12-eve-evolved-the-cost-of-failure.html)（2008）
- [EVE公式フォーラム：I accept responsibility for my losses. But EVE is starting to feel like a second job](https://forums.eveonline.com/t/i-accept-responsibility-for-my-losses-but-eve-is-starting-to-feel-like-a-second-job/519424)
- [MassivelyOP：New World just took a hard turn away from a PvP slugfest](https://massivelyop.com/2020/01/18/new-world-just-took-a-hard-turn-away-from-a-pvp-slugfest-hardcore-pvpers-are-not-happy/)（2020-01-18）
- [New World公式：The Evolution of New World's PvP](https://www.newworld.com/en-us/news/articles/the-evolution-of-new-worlds-pvp)
- [PC Gamer：Artifact community slams pay-for-everything model](https://www.pcgamer.com/artifact-community-slams-pay-for-everything-monetisation-model)
- [GamesRadar："Everything costs money": Valve responds to Artifact players](https://www.gamesradar.com/uk/everything-costs-money-valve-responds-to-artifact-players-who-put-the-games-economy-on-blast)
- [PC Gamer：Diablo 3 took so long to get rid of its auction house](https://pcgamer.com/diablo-3-took-so-long-to-get-rid-of-its-auction-house-because-it-was-on-the-box)
