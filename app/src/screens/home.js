(function (BL) {
  BL.screens = BL.screens || {};
  const el = BL.screens.el;
  const owned = (col) => Object.values(col).reduce((a, b) => a + b, 0);

  BL.screens.home = function (root, nav) {
    const st = nav.save;
    root.innerHTML = "";
    const c = el("div", "center"); root.appendChild(c);
    c.appendChild(el("h1", "", "ホーム"));
    const row = el("div", "btnrow"); c.appendChild(row);
    [["図鑑", `所持 ${owned(nav.col())}枚`, nav.zukan], ["地図", "ランに出る", () => chooseMap(root, nav)], ["パック", `未開封 ${st.packs.starter + st.packs.rare + st.packs.normal}個`, () => nav.pack()], ["チュートリアル", "遊び方", () => chooseTut(root, nav)], ["ルールブック", "ルールの一覧", () => rulebook(root, nav)]]
      .forEach(([t, sub, f]) => { const b = el("button", "box", t); b.appendChild(el("small", "", sub)); b.onclick = f; row.appendChild(b); });
    // 前の版から上げて来た人に、その間に変わったことを1回だけ出す（初めての人には出さない。2026-11-11 遼）
    if (st.prev) {
      const news = BL.changelog.filter(([v]) => BL.newer(v, st.prev)).slice(0, 5);
      st.prev = null; nav.store();
      if (news.length) notes(root, `アップデートのお知らせ（v${BL.version}）`, news);
    }
    // 初めてホームに来た時だけ案内する。どちらを押しても二度と出ない（2026-11-08 遼）
    if (st.tutAsked) return;
    const m = el("div", "modal"), box = el("div", "box settings");
    box.append(el("h2", "", "はじめての方へ"), el("p", "", "実際に1回戦いながら、遊び方を説明します（数分）。"));
    const yes = el("button", "primary", "チュートリアルをやる"), no = el("button", "", "あとで");
    const answer = (f) => () => { st.tutAsked = true; nav.store(); m.remove(); f(); };
    yes.onclick = answer(nav.tutorial); no.onclick = answer(() => { nav.giveStarter(); nav.home(); }); // 飛ばしても、はじめのパックはもらえる
    box.appendChild(el("div", "btnrow")).append(no, yes); m.appendChild(box); root.appendChild(m);
  };

  // どのチュートリアルをやるか選ぶ（2026-11-24 遼）。戦闘のチュートリアルは終わると特殊適応へ続く
  function chooseTut(app, nav) {
    const m = el("div", "modal"), box = el("div", "box settings tutpick"), x = el("button", "x", "×");
    x.onclick = () => m.remove();
    const basic = el("button", "primary", "遊び方（戦闘）"), clover = el("button", "", "特殊適応"), desk = el("button", "", "実験机"); // 実験机：2026-11-26 遼
    // 窓を残すと戦闘の演出が「窓が開いている間は止める」で止まったままになるので、先に閉じる
    basic.onclick = () => { m.remove(); nav.tutorial(); }; clover.onclick = () => { m.remove(); nav.tutorial("clover"); }; desk.onclick = () => { m.remove(); nav.tutorial("desk"); };
    box.append(x, el("h2", "", "チュートリアル"));
    box.appendChild(el("div", "btnrow")).append(basic, clover, desk);
    m.onclick = (e) => { if (e.target === m) m.remove(); };
    m.appendChild(box); app.appendChild(m);
  }

  // 更新履歴の一覧（お知らせと設定で共用）
  function notes(app, title, list) {
    const m = el("div", "modal"), box = el("div", "box rulebook notes"), x = el("button", "x", "×");
    x.onclick = () => m.remove();
    box.append(x, el("h2", "", title));
    list.forEach(([v, a]) => { box.appendChild(el("h3", "", "v" + v)); a.forEach((t) => box.appendChild(el("p", "", "・" + t))); });
    const b = el("button", "primary", "閉じる"); b.onclick = () => m.remove();
    box.appendChild(el("div", "btnrow")).appendChild(b);
    m.onclick = (e) => { if (e.target === m) m.remove(); };
    m.appendChild(box); app.appendChild(m);
  }

  // ルールブック（ホームからいつでも。2026-11-11 遼）。数値は balance から読むので、調整しても文面がずれない
  function rulebook(root, nav) {
    const b = BL.data.balance, mx = b.bringMax, m = el("div", "modal"), box = el("div", "box rulebook");
    const sec = (h, ...ps) => { box.appendChild(el("h3", "", h)); ps.forEach((t) => box.appendChild(el("p", "", t))); };
    box.appendChild(el("h2", "", "ルールブック"));
    sec("勝ち負け",
      `生命ゲージは上が敵、下が自分です。合わせて${b.gaugeHalf * 2}を押し合います（はじめはそれぞれ${b.gaugeHalf}）。攻撃が相手の本体に当たると、そのぶん押し込めます。`,
      `敵の生命を0にするか、出てくる敵をすべて倒せば勝ち。自分の生命が0になれば負け。${b.maxTurns}ターンで決着しなければ引き分けです。`);
    sec("ターンの流れ",
      `ターンの初めに、リソース（雑草など）が場のどこかに1体生成され、手札を${b.draw}枚引きます。手札を押して場に出し、準備ができたら左のベルを押します。`,
      "ベルを押すと、自分のカードが左から順に攻撃します。そのあと予告の段のカードが敵の段に出てきて、敵が左から順に攻撃します。攻撃はすべてオートです。");
    sec("カードの見方",
      "左上はコスト：出すときに、場の味方をこの数だけ生け贄にします。左下は攻撃力：正面の敵に、正面が空いていれば相手の本体にこの数だけダメージを与えます。右下は体力：0になると倒れます。",
      "攻撃したカードが先にダメージを与え、相手が倒れなかったら反撃を受けます。攻撃力0のカードは攻撃しません。");
    sec("デッキ（持ち込み）",
      `ランには所持カードから${b.bring}枚を持ち込みます。同じカードは${mx}枚まで、レアはどれでも合わせて${b.bringRareMax}枚までです。ラン中に手に入るカードはこの上限を受けません。`,
      `地図の最初のマスはピックです。銀貨を${b.pick.coins}枚もらい、並んだ${b.pick.slots}枚のカードを好きなだけ買ってデッキに足せます。買ったカードはそのランだけのもので、残った銀貨は商店で使えます。`,
      ...(b.cardLoss ? [`負けたり諦めたりしてランが終わると、持ち込んだカードから${b.cardLoss}枚をランダムに失います（所持から消えます）。完走した時と、最初の戦闘の前か直後に諦めた時は、失いません。`] : []));
    box.append(el("h3", "", "効果の説明"), BL.screens.effectList(BL.data));
    const ok = el("button", "primary", "閉じる"); ok.onclick = () => m.remove();
    box.appendChild(el("div", "btnrow")).appendChild(ok);
    m.onclick = (e) => { if (e.target === m) m.remove(); };
    m.appendChild(box); root.appendChild(m);
  }

  // 地図の種類を選んでからランに出る。一本道は毎回同じ並びの検証用（2026-11-10 遼）
  function chooseMap(root, nav) {
    const m = el("div", "modal"), box = el("div", "box settings");
    box.append(el("h2", "", "地図を選ぶ"), el("p", "", "ランダム：ランのたびに3本の道の地図を作ります。一本道：毎回同じ並びの1本道です（検証用）。"));
    const rnd = el("button", "primary", "ランダム"), line = el("button", "", "一本道"), back = el("button", "", "やめる");
    rnd.onclick = () => nav.startRun(false); line.onclick = () => nav.startRun(true); back.onclick = () => m.remove();
    m.onclick = (e) => { if (e.target === m) m.remove(); };
    box.appendChild(el("div", "btnrow")).append(back, line, rnd); m.appendChild(box); root.appendChild(m);
  }

  // 設定（左下の歯車からどの画面でも開く）。音声と、デバッグモード（全カード5枚ずつ・パックが減らない）。
  // ラン中は音声だけ。デバッグの切り替えは持ち込みや報酬と食い違うのでホームなどラン外だけ（2026-11-07 遼）
  BL.screens.settings = function (app, nav) {
    const st = nav.save, inRun = !!nav.run, debug0 = st.debug;
    const m = el("div", "modal"), box = el("div", "box settings");
    const close = () => { m.remove(); if (!inRun && st.debug !== debug0) nav.home(); }; // 所持の数などを描き直す
    function row(label, on, f) {
      const r = el("label", "set"), cb = el("input"); cb.type = "checkbox"; cb.checked = on;
      cb.onchange = () => { f(cb.checked); render(); };
      r.append(cb, document.createTextNode(label)); box.appendChild(r);
    }
    function render() {
      box.innerHTML = "";
      box.appendChild(el("h2", "", "設定"));
      box.appendChild(el("h3", "", "音声オンオフ"));
      row(BL.sfx.muted ? "音声がオフ" : "音声がオン", !BL.sfx.muted, () => BL.sfx.toggle());
      box.appendChild(el("h3", "", "デバッグモード"));
      if (inRun) box.appendChild(el("p", "label", "ラン中は切り替えられません（ホームで切り替えてください）"));
      else {
        row("全カード5枚ずつ持っている扱い・パックを何回でも開けられる（戻すと元の所持に戻る）", st.debug, (v) => { st.debug = v; nav.store(); });
        row("⑨エリートを必ず「アルファの群れ」にする（確認用）", !!st.forceAlpha, (v) => { st.forceAlpha = v; nav.store(); });
      }
      box.appendChild(el("h3", "", "更新履歴"));
      const cl = el("button", "", `更新履歴を見る（今の版 v${BL.version}）`); cl.onclick = () => notes(app, "更新履歴", BL.changelog);
      box.appendChild(cl);
      box.appendChild(el("h3", "", "プレイログ"));
      box.appendChild(el("p", "label", "遊んだランは自動で保存されます（このブラウザに最新20回分）。不具合があったら「コピー」を押して送ってください"));
      const list = el("div", "loglist"), msg = el("p", "", ""), ta = el("textarea", "logbox"); ta.readOnly = true; ta.hidden = true;
      const logs = BL.save.logs();
      if (!logs.length) list.appendChild(el("p", "label", "まだありません"));
      logs.forEach((x) => {
        const g = (k) => (x.text.match(new RegExp(`^${k}：(.*)$`, "m")) || [])[1] || "";
        const r = el("div", "logrow"), cp = el("button", "", "コピー");
        cp.onclick = () => BL.screens.copy(x.text, msg, ta);
        r.append(el("span", "", `${g("日時")}　版${g("版")}　${g("結果")}${/デバッグ/.test(x.text) ? "（デバッグ）" : ""}`), cp);
        list.appendChild(r);
      });
      // 何回も遊んだ人が1回で全部送れるように（2026-11-08 遼）
      const all = el("button", "", "全部コピー"); all.disabled = !logs.length;
      all.onclick = () => BL.screens.copy(logs.map((x) => x.text).join("\n\n――――――――\n\n"), msg, ta);
      box.append(all, list, msg, ta);
      const b = el("button", "primary", "閉じる"); b.onclick = close;
      box.appendChild(el("div", "btnrow")).appendChild(b);
    }
    m.onclick = (e) => { if (e.target === m) close(); };
    m.close = close; // 歯車をもう一度押したら閉じる（main.js）
    render(); m.appendChild(box); app.appendChild(m);
  };

  // 図鑑のアイテム系タブの中身（3D版の図鑑 world/zukan3d.js も使う）。where：どこで使うかの説明（実験用アイテムは使う場所が分かりにくいため。2026-11-13 遼）
  BL.screens.zukanThings = (data) => ({
    item: { where: "戦闘中に、右端の枠を押して使う。1回使うとなくなる。地図の「？」と商店で手に入る", groups: [["", Object.keys(data.items).filter((k) => !data.items[k].hidden)]] },
    vial: { where: "地図の「実験机」で、デッキのカード1枚に使う。効果はランの間ずっと続く。地図の「？」と商店で手に入る", groups: [["", Object.keys(data.vials)]] },
    terr: { where: "ラベルは、テラリウムにもカード1枚にも貼れる。テラリウムなら、その種族のカード全部に効く。カード1枚なら、そのカードだけに効く（ランの間）。貼るのは地図の「実験机」で。貼ったらはがせない。上から貼り直すと、前のラベルは消える。エリートの報酬・「？」・商店で手に入る",
      groups: [["テラリウム", Object.keys(data.terrariums).map((t) => "T:" + t)], ["ラベル", Object.keys(data.labels).map((k) => "L:" + k)]] },
  });

  // 図鑑：「カード」「シンボル」の2タブ（2026-11-07 遼承認、BCI案）。スマホ先行のためどちらも縦スクロール。
  // カード：全カードを所持＝カラー（枚数つき）、ラン中に出会った＝灰色、未遭遇＝シルエットで並べ、押すと拡大して効果も出す。
  // シンボル：全効果を常に出し（ルールの参照なので隠さない）、押すとそれを持つ所持・出会ったカードと、残りの枚数を出す
  BL.screens.zukan = function (root, nav) {
    const data = BL.data, col = nav.col(), seen = nav.save.seen;
    const ids = Object.keys(data.cards), known = (id) => col[id] || seen[id];
    const nOwn = ids.filter((id) => col[id]).length, nSeen = ids.filter(known).length;
    let tab = "card", open = null, pick = null; // open：シンボルタブで開いている効果　pick：アイテム系のタブで押したもの
    const THINGS = BL.screens.zukanThings(data);
    function cardOf(id) {
      // 見かけたカード（所持・出会った）はレア度の枠を付け、？？？のままのカードは付けない（2026-11-11 遼）
      const d = BL.screens.cardEl(data, id, (col[id] ? "" : seen[id] ? "seen" : "unknown") + (known(id) ? " zk" + data.cards[id].rar : ""));
      if (col[id]) d.appendChild(el("span", "cnt", "×" + col[id]));
      if (known(id)) d.onclick = () => BL.screens.zoom(data, id, {}, data.cards[id].fx, true); // 図鑑では押すだけで拡大（スマホ想定）
      else { d.title = "？？？"; d.querySelector(".name").textContent = "？？？"; d.oncontextmenu = (e) => e.preventDefault(); }
      return d;
    }
    function render() {
      root.innerHTML = "";
      const c = el("div", "center"); root.appendChild(c);
      c.appendChild(el("h2", "", `図鑑（所持 ${nOwn}種・出会った ${nSeen}種 / 全${ids.length}種）`));
      const tabs = el("div", "tabs"); c.appendChild(tabs);
      [["card", "カード"], ["symbol", "シンボル"], ["item", "戦闘用アイテム"], ["vial", "実験用アイテム"], ["terr", "テラリウム"]].forEach(([k, t]) => {
        const b = el("button", k === tab ? "on" : "", t); b.onclick = () => { tab = k; pick = null; render(); }; tabs.appendChild(b);
      });
      const sc = el("div", "scroll"); c.appendChild(sc);
      if (tab === "card") {
        sc.appendChild(el("h3", "", "BASIC"));
        const row = el("div", "hand deckrow"); sc.appendChild(row);
        ids.forEach((id) => row.appendChild(cardOf(id)));
        c.appendChild(el("div", "label", "カードを押すと大きく見られます（シルエットはまだ出会っていないカード）"));
      } else if (tab !== "symbol") {
        // アイテム・テラリウム・ラベル：出会ったものは絵と名前、まだのものは黒いシルエットで名前も効果も「？」（2026-11-13 遼）
        const T = THINGS[tab], met = (k) => nav.save.debug || seen[k] || k === "scissors"; // デバッグ中はカードと同じく全部見せる。ハサミはチュートリアルで使うので最初から（2026-11-13 遼）
        sc.appendChild(el("p", "zkwhere", T.where));
        T.groups.forEach(([h, keys]) => {
          if (h) sc.appendChild(el("h3", "", h));
          const row = el("div", "itemrow zkthings"); sc.appendChild(row);
          keys.forEach((k) => {
            const b = BL.screens.thing(data, k, (met(k) ? "" : "unknown") + (k === pick ? " sel" : ""), () => { pick = k; render(); });
            if (!met(k)) { b.title = "？？？"; b.querySelector(".iname").textContent = "？"; }
            row.appendChild(b);
          });
        });
        sc.appendChild(el("div", "paper", !pick ? "押すと名前と効果が出ます" : met(pick) ? BL.run.itemName(data, pick) + "\n" + BL.screens.thingDesc(data, pick) : "？？？\nまだ出会っていません"));
      } else {
        Object.keys(data.effects).forEach((k) => {
          const r = BL.screens.effectList(data, [k]); r.classList.add("one", ...(k === open ? ["on"] : []));
          r.onclick = () => { open = open === k ? null : k; render(); };
          sc.appendChild(r);
          if (k !== open) return;
          const has = ids.filter((id) => data.cards[id].fx.includes(k)), rest = has.filter((id) => !known(id)).length;
          const row = el("div", "hand deckrow"); sc.appendChild(row);
          has.filter(known).forEach((id) => row.appendChild(cardOf(id)));
          if (rest) row.appendChild(el("div", "rest", `ほか${rest}枚`));
          if (!has.length) row.appendChild(el("div", "rest", "このシンボルを持つカードはまだない"));
        });
        c.appendChild(el("div", "label", "シンボルを押すと、それを持つカードが出ます"));
      }
      const b = el("button", "primary", "戻る"); b.onclick = nav.home; c.appendChild(b);
    }
    render();
  };

  // パックの絵（CSSだけの簡易版。2026-11-10 遼：通常＝黄土色、レア＝緑）。n を渡すと右上に個数
  // ponytail: 仮の見た目。BGAのパックの絵が届いたら背景画像に差し替える
  BL.screens.packEl = function (kind, n, tag) {
    const p = el(tag || "div", "pack " + kind);
    p.append(el("span", "pk-logo", "BIOLOGUE"), el("span", "pk-name", BL.run.PACK[kind]), el("span", "pk-sub", "カード3枚入り"));
    if (n !== undefined) p.appendChild(el("span", "cnt", "×" + n));
    return p;
  };

  // パック：種類と個数を並べ、押したパックを開ける。1つで packSize 枚が所持カードに加わる（2026-11-10 遼）
  // tut：チュートリアルの続き。はじめのパックだけを出し、開け方と手に入れたカードの使い道を案内する
  BL.screens.pack = function (root, nav, tut) {
    const data = BL.data, st = nav.save, R = BL.run;
    // デバッグモードでは通常とレアは何回でも開けられ、減らず、本当の所持にも足さない（はじめのパックは持っている時だけ）
    const can = (k) => st.packs[k] > 0 || (st.debug && k !== "starter");
    const kinds = tut ? ["starter"] : ["starter", "rare", "normal"].filter((k) => k !== "starter" || st.packs.starter);
    function open(kind) {
      const ids = R.drawPack(data, kind);
      if (!st.debug) { ids.forEach((id) => { st.collection[id] = (st.collection[id] || 0) + 1; }); st.packs[kind]--; }
      nav.store(); reveal(ids, 0, kind); // 所持は開けた時点で保存済み。途中で閉じてもカードは失わない
    }
    function shelf() {
      root.innerHTML = "";
      const c = el("div", "center pop"); root.appendChild(c);
      c.appendChild(el("h2", "", "パック" + (st.debug ? "　デバッグモード：減りません" : "")));
      c.appendChild(el("p", "sub", tut ? "次はパック開封です。パックを開けると、ランに持ち込めるカードが手に入ります。光っているパックを押して開けましょう。"
        : kinds.some(can) ? "開けるパックを選んでください" : "パックはランを終えるともらえます（完走するとレアパックも）。"));
      const row = el("div", "packrow"); c.appendChild(row);
      kinds.forEach((k) => {
        const p = BL.screens.packEl(k, st.packs[k], "button"); p.disabled = !can(k);
        if (tut) p.classList.add("lit");
        p.onclick = () => open(k); row.appendChild(p);
      });
      if (!tut) { const back = el("button", "", "ホームへ"); back.onclick = nav.home; c.appendChild(el("div", "btnrow")).appendChild(back); }
    }
    // 1枚ずつ表で見せる。押すたびに次へ、最後の1枚の後に押すと3枚が並ぶ（2026-11-10 遼、裏返し・時間送りなし）
    function reveal(ids, i, kind) {
      root.innerHTML = "";
      const c = el("div", "center desk"); root.appendChild(c);
      const rar = data.cards[ids[i]].rar;
      c.appendChild(el("div", "sub", `${R.PACK[kind]}　${i + 1} / ${ids.length}`));
      // はじめのパックでレアが出たときだけ、レア度の名前に加えて一言出す（毎回だとうるさいため。2026-11-10 遼）
      if (kind === "starter") c.appendChild(el("div", "rarehit", rar === "R" ? "レアなカードが出ましたね！" : ""));
      // レア度は枠の色と、名前の下の英字で見せる（2026-11-11 遼）
      c.appendChild(BL.screens.cardEl(data, ids[i], "pop rar" + rar + " zk" + rar));
      c.appendChild(el("div", "rartag " + rar, R.RAR[rar]));
      c.appendChild(el("div", "label", "押して次へ"));
      c.onclick = () => (i + 1 < ids.length ? reveal(ids, i + 1, kind) : done(ids, kind));
    }
    function done(ids, kind) {
      root.innerHTML = "";
      const c = el("div", "center pop"); root.appendChild(c);
      c.appendChild(el("h2", "", "手に入れたカード"));
      const row = el("div", "hand cands"); c.appendChild(row);
      ids.forEach((id) => row.appendChild(BL.screens.cardEl(data, id, "zk" + data.cards[id].rar)));
      const btns = el("div", "btnrow");
      if (tut) {
        c.appendChild(el("p", "sub", "手に入れたカードは所持カードに入り、ランに持ち込めます（図鑑でも見られます）。これでチュートリアルは完了です。"));
        c.appendChild(el("p", "label", `残りのパック${st.packs.normal + st.packs.rare}個は、ホームの「パック」から開けられます。`));
        const home = el("button", "", "ホームへ"), more = el("button", "primary", "残りのパックを開ける");
        home.onclick = nav.home; more.onclick = () => nav.pack(); btns.append(home, more);
      } else {
        const back = el("button", "", "パックを選ぶ"), home = el("button", "", "ホームへ");
        back.onclick = () => nav.pack(); home.onclick = nav.home; btns.append(home, back);
        if (can(kind)) { const again = el("button", "primary", `${R.PACK[kind]}をもう1つ開ける`); again.onclick = () => open(kind); btns.append(again); }
      }
      c.appendChild(btns);
    }
    shelf();
  };
})(globalThis.BL = globalThis.BL || {});
