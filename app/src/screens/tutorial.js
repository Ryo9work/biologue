(function (BL) {
  BL.screens = BL.screens || {};
  const el = BL.screens.el;

  // 拡大したカードで光らせる部位。完成カード画像（242x340）に対する割合 [x, y, 幅, 高さ]
  const PART = { name: [0.2, 0.01, 0.42, 0.08], role: [0.2, 0.085, 0.32, 0.06], tribe: [0.76, 0.03, 0.2, 0.13],
    cost: [0.02, 0.02, 0.2, 0.14], atk: [0.01, 0.63, 0.26, 0.23], hp: [0.74, 0.63, 0.26, 0.23], fx: [0.37, 0.73, 0.26, 0.17] };

  // チュートリアル：本物の戦闘画面の上に、灰色の覆い・光る穴・上の文字を重ねて1手ずつ案内する（docs/decisions.md 2026-11-08〜09）。
  // 段階（step）：done が無いものは話す時間（どこを押しても次へ）。done があるものは操作の時間（光った所を押して done になったら次へ）
  // kind が "clover" なら特殊適応のチュートリアル（戦闘のチュートリアルの続き。docs/spec/tutorial.md §5）
  BL.screens.tutorial = function (root, nav, kind) {
    const clover = kind === "clover";
    const s = (clover ? BL.tutorial.clover : BL.tutorial.create)(BL.data, true), data = s.data;
    const T = BL.screens.tap(), Z = BL.phone ? "長押し" : "右クリック", fx = (k) => `「${data.effects[k].jp}」`;
    const q = (sel) => root.querySelector(sel);
    const hand = (id) => [...root.querySelectorAll(".fan .card")].find((c) => c.querySelector(".name").textContent === data.cards[id].n);
    const rows = () => root.querySelectorAll(".bt-center .row"); // 予告・敵・自分
    const slot = (side, i) => rows()[side === "e" ? 1 : 2].children[i];
    const mine = (i) => () => slot("p", i), gauge = () => q(".gauge"), bell = () => q(".bell");
    const itemSlot = (n) => () => q(`.items .itemslot[data-n="${n}"]`); // 右端のアイテムの枠（1が一番下）
    const selected = (id) => () => { const c = hand(id); return c && c.classList.contains("sel"); };
    const placed = (i, id) => () => s.pf[i] && s.pf[i].id === id;
    const sac = (i) => () => slot("p", i).querySelector(".sac");
    const part = (k) => () => {
      const img = q(".zoom .card img"); if (!img) return null;
      const r = img.getBoundingClientRect(), [x, y, w, h] = PART[k];
      return { left: r.left + r.width * x, top: r.top + r.height * y, width: r.width * w, height: r.height * h };
    };
    // 演出を止める所：敵の攻撃（奇襲ではない。反撃も含む）／予告の敵が出てくる（＝相手のターンの始まり）
    const enemyAttack = (ev) => ev.k === "attack" && ev.owner === "e" && !ev.far, spawning = (ev) => ev.k === "spawn";
    const show4 = () => { if (!q(".zoom")) BL.screens.zoom(data, "B25", undefined, ["division"]); };
    let adaptSeen = false; // 特殊適応の窓が出たか（窓は生け贄の演出の後に出る）
    const steps = clover ? [
      // 選んで始めても、戦闘のチュートリアルから続けても読めるように「次は」とは書かない。この仕組みが BIOLOGUE だけのものだと伝える（2026-11-24 遼）
      { t: "生き物は、生き延びるために姿を変えてきました。\nBIOLOGUEのカードも同じです。" },
      { t: "ランの中で、ある条件を満たしたカードは、新しい姿に生まれ変わります。\nこのゲームだけの仕組み「特殊適応」です。" },
      { t: `実際に見てみましょう。手札のクローバーを${T}してください。`, hl: () => hand("B19"), done: selected("B19") },
      { t: "レーン1に出します。", hl: mine(0), done: placed(0, "B19") },
      { t: `もう1枚のクローバーも${T}してください。`, hl: () => hand("B19"), done: selected("B19") },
      { t: "レーン2に出します。", hl: mine(1), done: placed(1, "B19") },
      { t: `アマガエルを${T}してください。コスト2なので、2体を生け贄にします。`, hl: () => hand("B11"), done: selected("B11") },
      { t: "1体目：クローバーを選びます。", hl: mine(0), done: sac(0) },
      { t: "2体目：もう1体のクローバーを選びます。", hl: mine(1), done: sac(1) },
      { t: "ネズミの正面、レーン3にアマガエルを出します。", hl: mine(2), done: placed(2, "B11") },
      // 本物の特殊適応の窓。「適応しない」は押せないようにする（guard）
      { t: "クローバーが、特殊適応の条件を満たしました。\n「適応する」を押してください。", hl: () => q(".modal.adapt .box"), done: () => adaptSeen && !q(".modal.adapt") },
      // 何が起きて何が変わったかを、カードを見せて説明する（2026-11-24 遼）
      { t: "生け贄にした2体のうち、先に選んだクローバーが、幸運を呼ぶ四つ葉のクローバーに生まれ変わりました。" },
      { t: "特殊適応は、処理の途中で姿だけが変わります。\n生け贄だったクローバーは、四つ葉に変わってそのまま墓地へ行きました。" },
      { t: "場に出ているカードが変われば、変わった姿のまま場に残ります。" },
      // 大きく見せる。演出の描き直しで消えたら出し直す（place は150msごとに呼ばれる）
      { t: "四つ葉のクローバーのカードを見てみましょう。\n特殊適応すると、イラストも効果も変わります。", hl: () => (show4(), q(".zoom .card")) },
      { t: `効果${fx("division")}：生け贄にすると、1体で2体分になります。\nより強力なカードを、少ない手間で呼び出せます。`, hl: () => (show4(), part("fx")()) },
      { enter: () => { const z = q(".zoom"); if (z) z.remove(); },
        t: "特殊適応したカードは、ランが終わっても手元に残ります。" },
      { t: "ベルを押して、ネズミを倒しましょう。", hl: bell, done: () => s.result }
    ] : [
      { t: "BIOLOGUEへようこそ。実際に1回戦いながら、遊び方を説明します。" },
      { t: BL.world ? "左の秤は生命です。左が敵、右が自分。合わせて6を押し合い、針が真ん中なら互角です。" : "左のゲージは生命です。上が敵、下が自分。合わせて6を押し合います。", hl: gauge }, // 3D版はゲージが秤（product-3d.md §8.3）
      { t: "攻撃が相手の本体に当たると、そのぶん押し込めます。敵の生命を0にするか、出てくる敵をすべて倒せば勝ちです。", hl: gauge },
      { t: `まずはカードの見方です。手札のオオカミを${Z}して、大きく見てみましょう。`, hl: () => hand("B08"), done: () => q(".zoom"), zoom: true },
      { t: "いちばん上はカードの名前です。", hl: part("name") },
      { t: `右上は種族シンボルです。オオカミは「${data.tribes[data.cards.B08.t]}」です。`, hl: part("tribe") },
      { t: "左上の数字はコストです。出すときに、場の味方をこの数だけ生け贄にします。オオカミは3体必要です。", hl: part("cost") },
      { t: "左下は攻撃力です。正面の敵に、正面が空いていれば、対戦相手のHPにこの数だけダメージを与えます。", hl: part("atk") },
      { t: "右下は体力です。ダメージを受けると受けた分だけ減り、0になると倒れます。", hl: part("hp") },
      { t: `真ん中は効果シンボルです。オオカミの効果${fx("hunt")}は、敵を倒すたびに攻撃力が1上がります。`, hl: part("fx") },
      { t: "名前の下は、生き物のつながりの中での役割（エコロール）です。オオカミは捕食者（Predator）です。", hl: part("role") },
      { enter: () => { const z = q(".zoom"); if (z) z.remove(); },
        t: "では戦ってみましょう。ターンの開始時に、リソースが自然に1体ランダムな場所に生成されます。今はレーン1に雑草が生成されています。", hl: mine(0) },
      { t: `手札の雑草を${T}してください。雑草はコスト0なので、生け贄なしで出せます。`, hl: () => hand("B18"), done: selected("B18") },
      { t: `光っている空きレーンを${T}すると、そこに出せます。`, hl: mine(1), done: placed(1, "B18") },
      { t: `次はネズミです。コスト1なので、場の味方を1体生け贄にします。ネズミを${T}してください。`, hl: () => hand("B05"), done: selected("B05") },
      { t: `生け贄にする雑草（レーン1）を${T}します。`, hl: mine(0), done: sac(0) },
      { t: `空いているレーン3を${T}して、ネズミを出します。`, hl: mine(2), done: placed(2, "B05") },
      { t: "いちばん上の段は予告です。ベルを押すと、まず自分のカードが攻撃します。そのあと、予告のノネコがすぐ下の敵の段に出てきて、続けて敵が攻撃します。", hl: () => rows()[0] },
      // ここは改行を手で指定して2行ずつ見せる（2026-11-09 遼）
      { t: "攻撃はすべてオートです。\n準備ができたら、左のベルを押します。", hl: bell },
      { t: "自分のカードが左から順に攻撃して、次に敵が攻撃します。\n攻撃力0のカードは攻撃しません。", hl: () => rows()[2] },
      // ベルの後、ノネコの奇襲まで見せたら、ノネコが攻撃する前で止めて効果の説明をする（2026-11-09 遼）。止める所は hold を参照
      { t: "では、ベルを押してみましょう。", hl: bell, enter: () => { stopAt = enemyAttack; }, done: () => held },
      { t: `ネズミが敵の本体に1ダメージ。そのあと現れたノネコが、効果${fx("ambush")}で雑草を倒しました。`, hl: () => slot("e", 3) },
      // 効果の発動するタイミングの説明。タイミングの名前は説明書（効果の説明）の［］と同じ（2026-11-09 遼）
      { t: "カードの真ん中にあるのが効果シンボルです。\n効果には様々な種類があります。", hl: () => slot("e", 3) },
      { t: `効果は、発動するタイミングで分かれています。\n${fx("ambush")}は「${data.effects.ambush.timing}」の効果で、場に出た瞬間に発動します。`, hl: () => slot("e", 3) },
      { t: "ほかに、攻撃する時（攻撃時）、攻撃した後（攻撃後）、狙われた時（標的時）、倒れた時（死亡時）、場にいる間ずっと（永続）などがあります。" },
      { t: "効果の内容とタイミングは、左の「説明書」でいつでも見られます。", hl: () => [...root.querySelectorAll(".bt-left button")].find((b) => b.textContent === "説明書") },
      { t: `戦闘ログでは、発動した効果が黄色の行で出ます。\n「⚡${data.effects.ambush.jp}」の行が、いま発動した${fx("ambush")}です。`, hl: () => q(".logbtn") },
      { t: "では、続きを見てみましょう。", enter: () => { stopAt = null; }, done: () => !busy && s.turn === 2 },
      { t: "ノネコの正面は空いていたので、本体に1ダメージを受けて押し返されました。自分の生命は残り3です。", hl: gauge },
      // 2ターン目：倒しきれないと反撃を受けることを見せる（2026-11-09 遼）
      { t: "2ターン目です。リソースの雑草がレーン1に生成され、手札にネズミが1枚来ました。", hl: mine(0) },
      { t: "予告の段にヒグマが出ています。ノネコと同じように、相手のターンの初めに敵の段へ出てきます。", hl: () => rows()[0] },
      { t: `ネズミを${T}してください。`, hl: () => hand("B05"), done: selected("B05") },
      { t: `生け贄にする雑草（レーン1）を${T}します。`, hl: mine(0), done: sac(0) },
      { t: "ノネコの正面、レーン4に出します。", hl: mine(3), done: placed(3, "B05") },
      { t: "ベルを押して、ノネコを攻撃してみましょう。", hl: bell, enter: () => { stopAt = enemyAttack; }, done: () => held },
      { t: "ネズミがノネコに1ダメージを与えました。でも、ノネコの体力は2なので、まだ倒れていません。", hl: () => slot("e", 3) },
      { t: "攻撃したカードが先にダメージを与えます。\n相手が倒れなかったら、反撃を受けます。", hl: () => slot("e", 3) },
      // 反撃の後、相手のターンに入る前でもう一度止める。反撃と相手のターンの攻撃が続けて見えると、ノネコが2回攻撃したように見えるため（2026-11-09 遼）
      { t: "では、続きを見てみましょう。", enter: () => { stopAt = spawning; }, done: () => held },
      { t: "反撃を受けて、ネズミは倒れてしまいましたね。\nこれで自分のターンは終わり、相手のターンです。" },
      { t: "相手のターンは、まず予告のヒグマが出てきます。\nそのあと、敵が左から順に攻撃します。", hl: () => rows()[0] },
      { t: "では、相手のターンを見てみましょう。", enter: () => { stopAt = null; }, done: () => !busy && s.turn === 3 },
      { t: "ヒグマがネズミを倒しました。ノネコは正面が空いていたので、本体に1ダメージ。自分の生命は残り3です。", hl: gauge },
      { t: "3ターン目です。リソースの雑草がレーン4に生成され、手札にも雑草が1枚来ました。", hl: mine(3) },
      // アイテム：困ってから道具を渡す（docs/spec/tutorial.md §3、2026-11-13 遼）。何もしなければ本当に負けることはテストで確かめている
      { t: "ヒグマの攻撃力は3です。正面が空いているので、このままでは次の相手のターンに本体へ3ダメージ。負けてしまいます。", hl: () => slot("e", 2) },
      { t: `そんな時はアイテムです。右のハサミを${T}してください。`, hl: itemSlot(1), done: () => { const b = itemSlot(1)(); return b && b.classList.contains("sel"); } },
      { t: `切りたいカード、ヒグマを${T}します。`, hl: () => slot("e", 2), done: () => !s.ef[2] },
      { t: "ハサミは、場のカード1枚をすぐ破壊します。\nアイテムは1回使うとなくなります。", hl: itemSlot(1) },
      { t: "アイテムはほかにもいろいろあります。\n地図の「？」や商店で手に入り、図鑑でも見られます。", hl: () => q(".items") },
      { t: `では、ノネコを倒しましょう。木苺を${T}してください。木苺は生け贄になると、出したカードの体力を1上げます（${fx("blessing")}）。`, hl: () => hand("B20"), done: selected("B20") },
      { t: "レーン1に出します。", hl: mine(0), done: placed(0, "B20") },
      { t: `手札の雑草を${T}してください。`, hl: () => hand("B18"), done: selected("B18") },
      { t: "レーン5に出します。", hl: mine(4), done: placed(4, "B18") },
      { t: `オオカミを${T}してください。コスト3なので、3体を生け贄にします。`, hl: () => hand("B08"), done: selected("B08") },
      { t: "1体目：木苺を生け贄に選びます。", hl: mine(0), done: sac(0) },
      { t: "2体目：雑草を選びます。", hl: mine(3), done: sac(3) },
      { t: "3体目：もう1体の雑草を選びます。", hl: mine(4), done: sac(4) },
      { t: "ノネコの正面、レーン4にオオカミを出します。", hl: mine(3), done: placed(3, "B08") },
      { t: `木苺の${fx("blessing")}で、オオカミの体力が4になりました。`, hl: mine(3) },
      { t: "オオカミは、体力が1に減ったノネコを倒せます。ベルを押しましょう。", hl: bell, done: () => s.result }
    ];

    let i = -1, busy = false, lifted = null, wrapKey = "", held = false, stopAt = null;
    const pen = document.createElement("canvas").getContext("2d"); // 文字の幅を測る
    const layer = el("div", "tut"), hole = el("div", "tut-hole"), txt = el("div", "tut-text");
    layer.append(hole, txt);

    function next() {
      const st = steps[++i];
      if (st.enter) st.enter();
      place(); // 文は place() で改行を決めて、いっぺんに出す（1文字ずつは速くてもうるさい。2026-11-09 遼）
    }
    // 光らせる場所に穴を開け、文字が重なるなら文字を下へ。戦闘の描き直しで消えるので毎回付け直す
    function place() {
      if (!root.contains(layer)) root.appendChild(layer);
      const asking = !!q(".modal.adapt"); adaptSeen = adaptSeen || asking;
      layer.classList.toggle("over", asking); // 特殊適応の窓の上に覆いと文字を出す
      const st = steps[i], t = st.hl && st.hl();
      if (lifted && lifted !== t) lifted.classList.remove("tut-lift");
      lifted = t instanceof Element ? t : null;
      if (lifted) lifted.classList.add("tut-lift"); // 手札は隣のカードが重なるので、光らせるカードを覆いの上へ持ち上げる
      layer.classList.toggle("idle", busy && !held); // 攻撃の演出中は覆わずに見せる（説明のために止めている間は覆う）
      const a = root.getBoundingClientRect(), sc = a.width / root.offsetWidth;
      const r = t && (t.getBoundingClientRect ? t.getBoundingClientRect() : t);
      const box = r ? [(r.left - a.left) / sc - 6, (r.top - a.top) / sc - 6, r.width / sc + 12, r.height / sc + 12] : [root.offsetWidth / 2, root.offsetHeight / 2, 0, 0];
      hole.classList.toggle("none", !r);
      ["left", "top", "width", "height"].forEach((k, j) => { hole.style[k] = box[j] + "px"; });
      // 文字はいつも上。左の生命ゲージの列は避けて、その右から出す（2026-11-09 遼）。
      // 光らせる場所が文字の帯に隠れる時（予告の段）だけ、その場所のすぐ下へずらす
      const g = q(".bt-left"), left = g ? (g.getBoundingClientRect().right - a.left) / sc + 10 : 0;
      txt.style.left = txt.style.right = left + "px"; // 右端も同じ幅だけ空けて左右対称に（2026-11-09 遼）
    // 改行は BL.tutorial.lines で決める。帯の幅は画面の回転などで変わるので、文か幅が変わった時だけ測り直す
    const cs = getComputedStyle(txt), maxW = txt.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 4;
    if (wrapKey !== st.t + "|" + maxW) {
      wrapKey = st.t + "|" + maxW; pen.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      txt.textContent = BL.tutorial.lines(st.t, (x) => pen.measureText(x).width, maxW).join("\n");
    }
      txt.style.top = r && box[0] + box[2] > left && box[1] < txt.offsetHeight ? box[1] + box[3] + 8 + "px" : "0";
    }
    // 光っていない所の操作は止める。話す時間はどこを押しても進む
    function guard(e) {
      // 歯車の設定などの窓は使える。特殊適応の窓だけは「適応する」しか押せない
      const m = root.contains(e.target) && e.target.closest(".modal");
      if (!root.contains(e.target) || m && !(m.classList.contains("adapt") && !e.target.closest(".primary"))) return;
      const st = steps[i], t = st.hl && st.hl();
      const want = st.zoom ? ["contextmenu", "pointerdown"] : ["click"];
      if (st.done && !busy && t instanceof Element && t.contains(e.target) && want.includes(e.type)) return;
      e.preventDefault(); e.stopPropagation();
      if (e.type === "click" && !st.done) next();
    }
    const evs = ["click", "contextmenu", "pointerdown"];
    let tick = null;
    function stop() {
      clearInterval(tick);
      evs.forEach((k) => document.removeEventListener(k, guard, true));
      root.classList.remove("tutorial");
      delete nav.quitTut; document.getElementById("giveup").hidden = true; // 完了画面では出さない
    }

    // 終わり：本番のランへ／ホームへ（所持カードやパックは変わらない）
    function end() {
      stop(); BL.sfx.play("win");
      root.innerHTML = "";
      const c = el("div", "center pop"); root.appendChild(c);
      c.append(el("div", "big", "チュートリアル完了"),
        el("p", "", "出てくる敵をすべて倒したので、勝ちです。"),
        el("p", "", `本番のランでは、持ち込む${BL.data.balance.bring}枚を選び、地図を進みながら戦います。`),
        el("p", "", `生命は今回の3ずつ（合わせて6）ではなく、${BL.data.balance.gaugeHalf}ずつ（合わせて${BL.data.balance.gaugeHalf * 2}）になります。`));
      nav.giveStarter(); nav.see(["hint:item"]); // 戦闘チュートリアルでアイテムを使ったので、ランの中の案内Eは出さない
      // 続けて特殊適応のチュートリアルへ（BCI仮置き 2026-11-23）
      const b = el("button", "primary", "次へ：特殊適応"); b.onclick = () => nav.tutorial("clover");
      c.appendChild(el("div", "btnrow")).append(b);
    }

    // 特殊適応のチュートリアルの終わり：短い紹介を2場面（条件は見せない。2026-11-13 遼）→ 四つ葉を渡す → パック開封／本番／ホーム
    function cloverEnd() {
      stop(); BL.sfx.play("win");
      const st = nav.save; // 四つ葉は1回だけ（チュートリアルをやり直して増やせないように。BCE仮置き）
      if (!st.cloverGiven) { st.cloverGiven = true; st.collection.B25 = (st.collection.B25 || 0) + 1; nav.see(["B25"]); nav.store(); }
      const sil = (id, name, how) => { const d = el("div", "tutsil"), img = el(id ? "img" : "div", "blank"); if (id) img.src = `assets/silhouettes/${id}.png`;
        d.append(img, el("div", "q", "？"), el("b", "", name), el("p", "", how)); return d; };
      const pages = [
        () => [el("p", "", "どのカードが、何をきっかけに、どんな姿へ変わるのか。"), el("p", "", "それは、遊びながら見つけるしかありません。")],
        () => { const r = el("div", "tutsils"); // 条件の種類（2026-11-23 遼）。名前と具体的な条件は出さない
          // 絵は「変わるかもしれない、最初から手に入るカード」のシルエット（2026-11-24 遼）。能力で変わるカードはまだ無いので「？」だけ。
          // 働きアリの影は 2026-11-24 に Figma「07 BCE作業｜図鑑シルエット」の BSC_001（遼の切り抜き）から作り直した（前の影は体の一部しか写っていなかった）
          r.append(sil("B08", "経験", "ランの中で、特定の行動を何度もくり返す（たくさん倒す など）"),
            sil(null, "能力", "攻撃力・体力・コストが、特定の値になる"),
            sil("B02", "シンボル", "新しい効果シンボルを受け継ぐ"),
            sil("B01", "バイオーム", "特定のバイオーム（すみか）で戦う"));
          return [el("p", "", "きっかけには、いくつかの種類があります。どのカードにも、まだ見ぬ姿が眠っているかもしれません。"), r]; }
      ];
      let k = 0;
      const show = () => {
        root.innerHTML = "";
        const c = el("div", "center pop"); root.appendChild(c);
        if (k < pages.length) {
          c.append(el("div", "big", "特殊適応"), ...pages[k]());
          const quit = el("button", "", "やめる"), go = el("button", "primary", "次へ");
          quit.onclick = () => { k = pages.length; show(); }; go.onclick = () => { k++; show(); };
          c.appendChild(el("div", "btnrow")).append(quit, go);
          return;
        }
        c.append(BL.screens.cardEl(BL.data, "B25"), el("p", "", "四つ葉のクローバーを手に入れました。ランに持ち込めます。"), el("p", "", "まだ見ぬ姿を、ランの中で探してみましょう。"));
        after(c);
      };
      show();
    }
    // 続けてパック開封（はじめのパックを開ける）。前にもらって開け済みなら、今までどおり本番かホームへ（2026-11-10 遼）
    function after(c) {
      if (nav.save.packs.starter) {
        const b = el("button", "primary", "次へ：パック開封"); b.onclick = () => nav.pack(true);
        c.appendChild(el("div", "btnrow")).append(b);
        return;
      }
      const run = el("button", "primary", "本番のランへ"), home = el("button", "", "ホームへ");
      run.onclick = () => nav.startRun(); home.onclick = nav.home;
      c.appendChild(el("div", "btnrow")).append(home, run);
    }

    nav.quitTut = () => { stop(); nav.giveStarter(); nav.home(); }; // やめても、はじめのパックはもらえる // 左下（スマホは右下）の「チュートリアルをやめる」から
    root.classList.add("tutorial");
    const tnav = Object.assign({}, nav, { run: { battle: s, phase: "battle", items: clover ? [null, null, null] : ["scissors", null, null] }, // 持たせるのはハサミだけ（ほかを見せると気が散る。2026-11-13 遼）
      logRun() {}, see() {}, result: clover ? cloverEnd : end,
      onRender: (b) => { busy = b; if (i >= 0) place(); },
      // stopAt に当てはまる演出の直前で、説明が終わるまで止める
      hold: (ev) => (held = !!stopAt && !!ev && stopAt(ev)) });
    BL.screens.battle(root, tnav);
    next();
    evs.forEach((k) => document.addEventListener(k, guard, true));
    // 操作の結果は描き直しの後に分かるので、少しずつ見に行く。位置もここで追いかける（手札の動き・画面の回転）
    tick = setInterval(() => { const st = steps[i]; if (st.done && st.done() && i < steps.length - 1) next(); else place(); }, 150);
  };

  // 実験机のチュートリアル（2026-11-26 遼）：戦わずに、本物の実験机の上で練習用の持ち物を使う。所持カード・パック・ランは変わらない。何度でもできる。
  // 培養液と、遺伝子注射で何が受け継がれるかは説明しない（遼）。テキスト版 tools/textplay.js の deskTutSteps も同じ順・同じ文にする
  BL.screens.deskTutorial = function (root, nav) {
    const run = BL.tutorial.desk(BL.data), q = (sel) => root.querySelector(sel), T = BL.screens.tap();
    const card = (i) => () => root.querySelectorAll(".deskdeck .card")[i], label = () => q(".sheet .itemslot"), picked = () => !!q(".sheet .itemslot.sel");
    const vial = () => q(".vialcase .itemslot"), wolf = run.deck[0], terr = run.terrs[0];
    const steps = [
      { t: "実験机のチュートリアルです。\nランで手に入れた道具やラベルは、ここで使います。" },
      { t: "実験机は、ランの地図からいつでも開けます。\n戦闘中は開けません。" },
      { t: "左上は戦闘用のアイテムです。\n何を持っているかを確認できます。机の上では使えません。", hl: () => q(".tools .itemrow") },
      { t: "その下は実験用のアイテムです。\nここで、デッキのカードに使います。", hl: () => q(".vialcase") },
      { t: `攻撃力の小瓶を${T}してください。`, hl: vial, done: () => !!q(".vialcase .itemslot.sel") },
      { t: `オオカミを${T}すると、攻撃力が1上がります。`, hl: card(0), done: () => wolf.atk === 1 },
      { t: "実験用のアイテムは、1回使うとなくなります。\n効果は、ランの間ずっと続きます。" },
      { t: "右上はテラリウムです。\nラベルを貼ると、その種族のカード全部に効きます。", hl: () => q(".terrs") },
      { t: `台紙のラベル「攻撃+1」を${T}してください。`, hl: label, done: picked },
      { t: `獣族のテラリウムを${T}して、貼ります。`, hl: () => q(".terr"), done: () => terr.label === "atk" },
      { t: "獣族のオオカミとネズミに効くようになりました。\n効いているカードには、緑の印が付きます。", hl: () => q(".deskdeck") },
      { t: "貼ったラベルは、はがせません。\nでも、新しいラベルを上から貼ることはできます。" },
      { t: `ラベル「体力+1」を${T}してください。`, hl: label, done: picked },
      { t: `同じテラリウムを${T}して、確認で「貼る」を${T}します。`, hl: () => q(".modal .box") || q(".terr"), done: () => terr.label === "hp" },
      { t: "「体力+1」に貼り替わりました。\n前の「攻撃+1」は消えて、もう戻りません。", hl: () => q(".terr") },
      { t: `ラベルは、カード1枚にも貼れます。\nラベル「奇襲」を${T}してください。`, hl: label, done: picked },
      { t: `オオカミを${T}して貼ります。オオカミだけに効きます。`, hl: card(0), done: () => wolf.label === "ambush" },
      { t: "カードに貼ったラベルも、はがせません。\n上から貼り直すと、前のラベルは消えます。" },
      { t: `最後は遺伝子注射です。${T}してください。`, hl: vial, done: () => !!q(".vialcase .itemslot.sel") },
      { t: "遺伝子注射は、1枚のシンボルを、別の1枚に受け継がせます。\n元にしたカードは消えます。" },
      { t: `ラベルを貼ったオオカミを、元に選んでみましょう。${T}してください。`, hl: card(0), done: () => !!q(".deskdeck .card.sel") },
      { t: "カードに貼ったラベルは、引き継げません。\n元のカードと一緒に消えます。", hl: () => q(".paper") },
      { t: "小瓶の効果も、貼ったラベルも、ランの間だけです。\nランが終わると消えます。" }
    ];
    // 練習の持ち物を nav.run に置くのは、カードの緑の印（BL.screens.labs）を本物と同じに出すため。run.tut なので記録には残らない
    nav.run = run;
    let over = false; // やめ方が重なっても（左下の「やめる」→画面が替わって案内も止まる）、ホームへは1回だけ
    const quit = () => { if (!stop()) nav.home(); };
    function stop() { const was = over; over = true; delete nav.quitTut; root.classList.remove("tutorial"); return was; }
    function end() {
      if (stop()) return; BL.sfx.play("win"); root.innerHTML = "";
      const c = el("div", "center pop"); root.appendChild(c);
      c.append(el("div", "big", "チュートリアル完了"), el("p", "", "実験机は、ランの地図の「実験机」から開けます。"), el("p", "", "このチュートリアルの持ち物は練習用です。所持カードは変わりません。"));
      const home = el("button", "primary", "ホームへ"); home.onclick = nav.home;
      c.appendChild(el("div", "btnrow")).append(home);
      document.getElementById("giveup").hidden = true;
    }
    nav.quitTut = quit; root.classList.add("tutorial");
    BL.screens.desk(root, Object.assign({}, nav, { run, map: quit, enter: quit }));
    BL.screens.coach(root, nav, null, steps, (all) => (all ? end() : quit()));
  };

  // ランの中の案内（docs/spec/tutorial.md §4）：初めて出会った時に、その画面の上で短く。見せ方は戦闘のチュートリアルと同じ覆いと帯。
  // key ごとに一生に1回（save.seen に "hint:キー"。デバッグ中は出さない）。steps：{ t, hl:()=>要素, done:()=>真偽 }。
  // done の無い場面はどこを押しても次へ。done のある場面は光った所だけ押せる。「やめる」でいつでも抜ける
  // fin を渡すと、一生に1回の決まりを使わずに毎回出し、終わった時に fin(最後まで進んだか) を呼ぶ（実験机のチュートリアル）
  BL.screens.coach = function (root, nav, key, steps, fin) {
    if (!fin && (nav.save.debug || nav.save.seen["hint:" + key]) || root.querySelector(".tut")) return;
    if (!fin) nav.see(["hint:" + key]); // 途中でやめても、もう出さない
    let i = 0;
    const layer = el("div", "tut coach"), hole = el("div", "tut-hole"), txt = el("div", "tut-text"), quit = el("button", "coachquit", "やめる");
    layer.append(hole, txt, quit);
    quit.onclick = (e) => { e.stopPropagation(); stop(); };
    function place() {
      if (!root.contains(layer)) root.appendChild(layer); // 画面の描き直しで消えるので付け直す
      layer.classList.toggle("over", !!fin && !!root.querySelector(".modal")); // 実験机のチュートリアル：上から貼る確認の窓の上にも案内を出す
      const st = steps[i], t = st.hl && st.hl(), a = root.getBoundingClientRect(), sc = a.width / root.offsetWidth || 1;
      const r = t && t.getBoundingClientRect();
      hole.classList.toggle("none", !r);
      if (r) Object.assign(hole.style, { left: (r.left - a.left) / sc - 6 + "px", top: (r.top - a.top) / sc - 6 + "px", width: r.width / sc + 12 + "px", height: r.height / sc + 12 + "px" });
      txt.textContent = st.t;
      txt.style.top = r && (r.top - a.top) / sc < txt.offsetHeight ? "auto" : "0"; txt.style.bottom = txt.style.top === "auto" ? "0" : "auto"; // 光らせる所が上なら帯は下へ
    }
    function guard(e) {
      if (e.target === quit || !root.contains(e.target) || e.target.closest(".modal")) return;
      const st = steps[i], t = st.hl && st.hl();
      if (st.done && t && t.contains(e.target)) return; // 光った所の操作は通す（結果は tick で見る）
      e.preventDefault(); e.stopPropagation();
      if (e.type === "click" && !st.done) advance();
    }
    function advance() { if (++i >= steps.length) stop(true); else place(); }
    function stop(all) { clearInterval(tick); ["click", "pointerdown"].forEach((k) => document.removeEventListener(k, guard, true)); layer.remove(); if (fin) fin(all === true); }
    ["click", "pointerdown"].forEach((k) => document.addEventListener(k, guard, true));
    const tick = setInterval(() => { if (!document.body.contains(root) || fin && !root.querySelector(".desk")) return stop(); const st = steps[i]; if (st.done && st.done()) advance(); else place(); }, 150);
    place();
    return stop;
  };
})(globalThis.BL = globalThis.BL || {});
