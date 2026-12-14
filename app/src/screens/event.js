(function (BL) {
  BL.screens = BL.screens || {};
  const el = BL.screens.el;

  // 道具の四角1つ（戦闘用・実験用アイテム、"L:キー"＝ラベル、"T:種族"＝テラリウム）。絵が無いあいだは名前だけ
  BL.screens.thing = function (data, key, cls, onPick) {
    const b = el(onPick ? "button" : "div", "itemslot " + (cls || ""));
    if (!key) return b;
    const name = BL.run.itemName(data, key), v = data.vials[key];
    b.title = name + "：" + BL.screens.thingDesc(data, key);
    if (onPick) b.onclick = onPick;
    const src = key.startsWith("L:") ? `assets/labels/${key.slice(2)}.png` : key.startsWith("T:") ? `assets/terrariums/terrarium_${data.terrariums[key.slice(2)]}.png` : `assets/items/${key}.png`;
    const img = el("img"); img.src = src; img.alt = ""; b.appendChild(img);
    img.onerror = () => { img.remove(); if (v) b.style.background = v.color; }; // 絵が無いあいだは名前だけ（小瓶は液の色）
    b.appendChild(el("span", "iname", name.replace(/^ラベル/, "")));
    return b;
  };
  BL.screens.thingDesc = function (data, key) {
    if (key.startsWith("L:")) { const k = key.slice(2); return "テラリウムかカード1枚に貼れる。" + (k === "atk" || k === "hp" ? `テラリウムなら、その種族のカード全部の${k === "atk" ? "攻撃力" : "体力"}+1。カード1枚なら、そのカードだけ+1` : `テラリウムなら、その種族のカード全部が「${data.effects[k].jp}」を持つ。カード1枚なら、そのカードだけが持つ：${data.effects[k].desc}`) + "（ランの間。貼ったらはがせない。上から貼り直すと、前のラベルは消える）"; }
    if (key.startsWith("T:")) return `${data.tribes[key.slice(2)]}のテラリウム。ラベルを貼ると、その種族のカード全部に効く`;
    return (data.items[key] || data.vials[key]).desc;
  };

  // 非戦闘マス（選択圧・生存圧・継承・淘汰）。run.phase で中身を切り替える
  BL.screens.event = function (app, nav) {
    const run = nav.run, data = run.data, R = BL.run, ev = run.ev, E = data.events;
    let pickA = null, kept = false, drop = -1; // pickA：継承元・淘汰の対象（決定ボタンを押すまでの仮選択）　kept：淘汰で「使わない」を選んだ
    const fill = (t, sp) => t.replace("{card}", data.cards[sp.id].n);
    const btn = (text, fn, cls) => { const b = el("button", cls || "", text); b.onclick = fn; return b; };
    const done = () => { R.leave(run); nav.map(); };

    // デッキを並べる。ok(sp) が偽の個体は押せない（薄く表示）
    function deckRow(ok, onPick, marks) {
      const row = el("div", "hand deckrow");
      run.deck.forEach((sp) => {
        const c = BL.screens.spEl(data, sp, (ok(sp) ? "" : "off") + (sp === pickA ? " sel" : ""), marks && marks(sp));
        if (ok(sp)) c.onclick = () => onPick(sp);
        row.appendChild(c);
      });
      return row;
    }

    function render() {
      app.innerHTML = "";
      const root = el("div", "center pop"); app.appendChild(root);
      root.appendChild(el("h2", "", run.phase === "shop" ? (ev.pick ? "ピック" : "商店") : ev.elite ? "エリートの報酬" : ev.get ? "アイテム取得" : run.phase === "item" ? (ev.sticker ? "テラリウム" : "アイテム") : R.label(R.node(run)) + (ev.name ? "：" + ev.name : "")));
      const act = el("div", "btnrow");

      if (run.phase === "selection") {
        const S = E.selection, t = S[ev.stat], sp = ev.target, isCost = ev.stat === "cost";
        root.appendChild(el("h3", "", isCost ? "今回変わる能力：コスト" : `今回伸びる能力：${t.name}`));
        if (!sp) {
          root.appendChild(el("p", "story", t.intro));
          if (isCost) root.appendChild(el("p", "warn", t.warn));
          root.appendChild(el("div", "label", isCost ? "変える1枚を選ぶ（生け贄の数-1。一度変えた個体とコスト0は選べない）" : `強化する1枚を選ぶ（${t.name}+1）`));
          root.appendChild(deckRow((x) => R.canAdapt(run, x), (x) => { R.adapt(run, x); render(); },
            (x) => (isCost || !x.ups ? [] : R.canAdapt(run, x) ? [S.warn[x.ups]] : ["これ以上強化できない"])));
          act.appendChild(btn("ここで立ち去る", done)); // 選ぶ前でも立ち去れる（BCI仮決め）
        } else if (ev.lost) {
          root.appendChild(el("p", "story", fill(S.lose, sp)));
          root.appendChild(BL.screens.spEl(data, sp, "off"));
          act.appendChild(btn("次へ", done, "primary"));
        } else {
          root.appendChild(el("p", "", `${data.cards[sp.id].n}の${t.name}が1${isCost ? "下がった" : "上がった"}。`));
          root.appendChild(BL.screens.spEl(data, sp));
          if (R.canAdapt(run, sp)) {
            root.appendChild(el("p", "story", t.more[ev.tries.length - 1] || ""));
            if (S.warn[sp.ups]) root.appendChild(el("p", "warn", S.warn[sp.ups]));
            act.appendChild(btn("適応を続ける", () => { R.adapt(run, sp); render(); }));
          }
          act.appendChild(btn("ここで立ち去る", done, "primary"));
        }
      } else if (run.phase === "survival") {
        const label = R.node(run).label, e = E.survival[label].find((x) => x.name === ev.name);
        if (ev.ok === null) { // 判定の前に場面を見せる（2026-11-06 遼）
          root.appendChild(el("p", "story", E.survivalLead[label]));
          root.appendChild(el("p", "story", e.intro));
          act.appendChild(btn("進む", () => { R.survive(run); render(); }, "primary"));
        } else if (ev.ok) {
          const p = el("p", "story", e.ok);
          p.append(el("br"), el("b", "", data.cards[ev.hero.id].n), "がいたおかげで、群れは生き延びることができた。");
          root.appendChild(p);
        }
        else if (ev.victim) { root.appendChild(el("p", "story", fill(e.lose, ev.victim))); root.appendChild(BL.screens.spEl(data, ev.victim, "off")); }
        else root.appendChild(el("p", "story", "失う個体はいなかった。"));
        if (ev.ok !== null) act.appendChild(btn("次へ", done, "primary"));
      } else if (run.phase === "inherit") {
        if (!pickA) {
          root.appendChild(el("div", "label", "継承元を選ぶ（この個体は失われ、シンボルが全部、継承先へ移る。重なるものは増えない）"));
          root.appendChild(deckRow((x) => !x.inh && run.deck.some((y) => R.canInherit(data, x, y)), (x) => { pickA = x; render(); }));
        } else {
          root.appendChild(el("div", "label", `継承先を選ぶ（${data.cards[pickA.id].n}のシンボルを全部受け取る。シンボルが全部重なる個体は選べない）` + (pickA.label ? `　${data.cards[pickA.id].n}に貼ったラベルは引き継げません（カードと一緒に消えます）` : "")));
          root.appendChild(deckRow((x) => R.canInherit(data, pickA, x), (x) => { const r = R.inherit(run, pickA, x); nav.map(); if (r.grown) { const rec = run.records.at(-1); nav.see([r.grown]); BL.screens.adapt(app, data, r.grown, () => R.declineAdapt(data, x, rec)); } }));
          act.appendChild(btn("継承元を選び直す", () => { pickA = null; render(); }));
        }
        act.appendChild(btn("使わない", done));
      } else if (run.phase === "item") {
        // 候補を押して選ぶ。枠が埋まっていたら、持ち物の1つを押して入れ替える（その場で。手放したものは消える。2026-11-13 遼）
        const full = !run.items.includes(null);
        const slot = (id, cls, onPick) => BL.screens.thing(data, id, cls, id && onPick);
        root.appendChild(el("p", "story", ev.elite ? "エリートを倒した。テラリウムを1つ選べる。" : ev.sticker ? "ラベルは、テラリウムにもカード1枚にも貼れる。テラリウムなら、その種族のカード全部に効く。カード1枚なら、そのカードだけに効く。1つもらえる。" : "アイテムが落ちていた。1つもらえる。"));
        nav.see(ev.cands); // 見えたアイテム・ラベル・テラリウムは図鑑の「出会った」に入る（カードと同じ seen に "L:"・"T:" のキーで）
        const cands = el("div", "itemrow");
        ev.cands.forEach((id) => {
          const w = el("div", "itemcand");
          w.append(slot(id, pickA === id ? "sel" : "", () => { pickA = id; render(); }), el("p", "", BL.screens.thingDesc(data, id)));
          cands.appendChild(w);
        });
        root.appendChild(cands);
        // ラベルは台紙、テラリウムは実験机、小瓶は実験用の棚へ入るので、戦闘用の枠の入れ替えはいらない
        const where = pickA && (pickA.startsWith("L:") ? "ラベルは実験机のラベル台紙に入る（テラリウムかカード1枚に貼れる）" : pickA.startsWith("T:") ? "テラリウムは実験机に置かれる" : data.vials[pickA] ? (run.vials.length >= data.balance.vialMax ? "実験用がいっぱいで、もらえない" : "小瓶は実験机で使う") : "");
        const swap = full && !where;
        root.appendChild(el("div", "label", swap ? "持ち物がいっぱい。手放す1つを押す（手放したものは消える）" : where || (ev.elite || ev.sticker ? "" : "持ち物")));
        if (!ev.elite && !ev.sticker) { // 戦闘用の持ち物の枠は、戦闘用が候補に出る「アイテムの？」でだけ見せる
          const mine = el("div", "itemrow");
          run.items.forEach((id, k) => mine.appendChild(slot(id, drop === k && swap ? "sel drop" : "", swap ? () => { drop = k; render(); } : null)));
          root.appendChild(mine);
        }
        const ok = btn(swap ? "入れ替える" : "もらう", () => { R.takeItem(run, pickA, drop); nav.map(); }, "primary");
        ok.disabled = !pickA || (swap && drop < 0) || (!!data.vials[pickA] && run.vials.length >= data.balance.vialMax);
        act.append(ok, btn("もらわない", done));
      } else if (run.phase === "shop") {
        // 地図後半の商店のマス（docs/spec/items.md §5。数と値段は仮置き）。一番前のピック（ev.pick）も同じ買い方でカードを並べる（2026-11-23 遼）
        root.appendChild(el("p", "story")).appendChild(BL.screens.coins(run.coins));
        if (ev.pick) root.appendChild(el("div", "sub", "カードを好きなだけ買えます。買ったカードはこのランのデッキに入ります（所持には増えません）。残った銀貨は商店で使えます"));
        const row = el("div", ev.pick ? "hand deckrow" : "itemrow");
        ev.stock.forEach((e, i) => {
          if (e.kind === "card") { // カードは絵で並べ、押すと買う
            const why = R.cantBuy(run, e), w = el("div", "pickc" + (e.sold ? " sold" : "")), d = BL.screens.withRar(data, BL.screens.cardEl(data, e.k, why ? "off" : ""), e.k);
            nav.see([e.k]); if (!why) d.onclick = () => { R.buy(run, i); render(); };
            w.append(d, e.sold ? el("b", "", "売り切れ") : BL.screens.coins(e.price)); row.appendChild(w); return;
          }
          const key = e.kind === "label" ? "L:" + e.k : e.kind === "terr" ? "T:" + e.k : e.k, why = R.cantBuy(run, e);
          nav.see([key]);
          const w = el("div", "itemcand" + (e.sold ? " sold" : ""));
          w.append(BL.screens.thing(data, key, "", why ? null : () => { R.buy(run, i); render(); }),
            e.sold ? el("b", "", "売り切れ") : BL.screens.coins(e.price), el("p", "", why && !e.sold ? why : BL.screens.thingDesc(data, key)));
          row.appendChild(w);
        });
        root.appendChild(row);
        act.appendChild(btn(ev.pick ? "地図へ進む" : "店を出る", () => { R.leave(run); nav.map(); }, "primary"));
      } else if (run.phase === "cull") {
        if (ev.removed) {
          root.appendChild(el("p", "story", fill(E.cull.removed, pickA)));
          root.appendChild(BL.screens.spEl(data, pickA, "off"));
          act.appendChild(btn("次へ", done, "primary"));
        } else if (kept) {
          root.appendChild(el("p", "story", E.cull.kept));
          act.appendChild(btn("次へ", done, "primary"));
        } else {
          root.appendChild(el("p", "story", E.cull.intro));
          root.appendChild(el("div", "label", "取り除く1枚を選ぶ（ラン終了まで戻らない）"));
          root.appendChild(deckRow(() => true, (x) => { pickA = x; render(); }));
          const ok = btn("淘汰する", () => { R.cull(run, pickA); render(); }, "primary"); ok.disabled = !pickA;
          act.appendChild(ok);
          act.appendChild(btn("使わない", () => { kept = true; render(); }));
        }
      }
      // マスの中でも、地図と机（デッキ・テラリウム）を見に行ける。戻るとこのマスの画面へ（2026-11-13 遼）
      const look = el("div", "btnrow");
      look.append(btn("地図を見る", () => nav.viewMap()), btn("机を見る", () => nav.desk()));
      root.append(act, look);
    }
    render();
  };
})(globalThis.BL = globalThis.BL || {});
