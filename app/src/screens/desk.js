(function (BL) {
  BL.screens = BL.screens || {};
  const el = BL.screens.el;

  // 実験机（docs/spec/items.md §4。ワイヤーは Figma 08 の 17d 簡易版）：真上から見た机。
  // 左＝道具（戦闘用3つは眺めるだけ／実験用はここで使う）と説明の紙、中央＝デッキ、右＝テラリウムとラベル台紙。
  // 小瓶：押す→デッキの1枚を押す。ラベル：台紙のラベルを押す→テラリウムかカードを押すと貼る（カードは2026-11-24 遼）。
  // 貼ったらはがせない。上から貼り直すと前のラベルは消えるので、その時だけ確かめる（2026-11-26 遼）
  BL.screens.desk = function (root, nav) {
    const run = nav.run, data = run.data, R = BL.run, thing = BL.screens.thing;
    let sel = null, paper = "道具やテラリウムを押すと、ここに説明が出ます"; // sel：{ vial: 番号 } か { label: キー }
    // 貼ってある所に上から貼る時：前のラベルが消えると伝えてから貼る
    function over(old, where, go) {
      if (!old) return go();
      const m = el("div", "modal"), box = el("div", "box settings");
      box.append(el("h2", "", "上から貼りますか？"), el("p", "", `${where}に貼ってある${R.itemName(data, "L:" + old)}は消えます。`));
      const yes = el("button", "primary", "貼る"), no = el("button", "", "やめる");
      yes.onclick = () => { m.remove(); go(); }; no.onclick = () => m.remove();
      box.appendChild(el("div", "btnrow")).append(no, yes); m.appendChild(box); root.appendChild(m);
    }

    function render() {
      root.innerHTML = "";
      const desk = el("div", "desk"); root.appendChild(desk);

      const left = el("div", "deskcol tools"); desk.appendChild(left);
      left.appendChild(el("div", "glabel", "戦闘用（戦闘中に使う）"));
      const bi = el("div", "itemrow"); left.appendChild(bi);
      run.items.forEach((k) => bi.appendChild(thing(data, k, "", k && (() => { paper = BL.screens.thingDesc(data, k); render(); }))));
      left.appendChild(el("div", "glabel", "実験用（押してからデッキの1枚へ）"));
      const vc = el("div", "itemrow vialcase"); left.appendChild(vc);
      for (let i = 0; i < data.balance.vialMax; i++) {
        const k = run.vials[i];
        vc.appendChild(thing(data, k, sel && sel.vial === i ? "sel" : "", k && (() => { sel = { vial: i }; paper = BL.screens.thingDesc(data, k) + (data.vials[k].inherit ? "\n→ 元にするカードを押す" : "\n→ 使うカードを押す"); render(); })));
      }
      left.appendChild(el("div", "paper", paper));

      const mid = el("div", "deskcol"); desk.appendChild(mid);
      mid.appendChild(el("div", "glabel", `デッキ ${run.deck.length}枚`));
      const grid = el("div", "hand deckrow deskdeck"); mid.appendChild(grid);
      // 遺伝子注射は2回押す：元（消える）→ 受け継ぐ側。受け継げないカードは薄く（継承マスと同じ決まり）
      const gene = sel && sel.vial >= 0 && data.vials[run.vials[sel.vial]].inherit;
      run.deck.forEach((sp) => {
        const ok = !gene || !sel.from || sel.from === sp || R.canInherit(data, sel.from, sp);
        const c = BL.screens.spEl(data, sp, (ok ? "" : "off") + (sel && sel.from === sp ? " sel" : ""));
        // 名前の後ろに種族（オオカミ/獣、木苺/植物）。テラリウムのラベルがどのカードまで効くか分かるように（2026-11-26 遼）
        // 名前が長くて切れる時は名前の方を「…」にして、種族は必ず見せる（style.css .deskdeck .name）
        const t = data.cards[sp.id].t, nm = c.querySelector(".name");
        const n = nm.textContent; nm.textContent = ""; nm.append(el("span", "n", n), el("span", "tb", "/" + ({ 昆虫: "虫", 爬虫: "爬", 草: "植物" }[t] || t)));
        if (sel && sel.label) c.onclick = () => over(sp.label, data.cards[sp.id].n, () => { const k = sel.label; R.stick(run, sp, k); paper = `${R.itemName(data, "L:" + k)}を${data.cards[sp.id].n}に貼った\n` + BL.screens.thingDesc(data, "L:" + k); sel = null; render(); });
        if (sel && sel.vial >= 0 && ok) c.onclick = () => {
          const v = data.vials[run.vials[sel.vial]], n = (x) => data.cards[x.id].n;
          if (gene && !sel.from) { sel.from = sp; paper = `${n(sp)}のシンボルを受け継がせる。\n→ 受け継ぐカードを押す（${n(sp)}は消える）` + (sp.label ? `\n${n(sp)}に貼ったラベルは引き継げません（カードと一緒に消えます）` : ""); return render(); }
          if (gene && sel.from === sp) { sel.from = null; paper = v.desc + "\n→ 元にするカードを押す"; return render(); }
          if (R.useVial(run, sel.vial, gene ? sel.from : sp, sp)) paper = gene ? `遺伝子注射で${n(sel.from)}のシンボル${(run.records.at(-1).moved.map((k) => "「" + data.effects[k].jp + "」").join("") || "（なし）")}を${n(sp)}に受け継がせた` : v.copy ? `培養液で${n(sp)}を複製した` : `${v.n}を${n(sp)}に使った`;
          sel = null; render();
          const rec = run.records.at(-1), g = rec.grown; if (g) { nav.see([g]); BL.screens.adapt(root, data, g, () => { R.declineAdapt(data, sp, rec); render(); }); } // イモムシが毒を得てドクガに
        };
        grid.appendChild(c);
      });

      const right = el("div", "deskcol"); desk.appendChild(right);
      right.appendChild(el("div", "glabel", "テラリウム"));
      const tr = el("div", "terrs"); right.appendChild(tr);
      if (!run.terrs.length) tr.appendChild(el("p", "sub", "まだありません"));
      run.terrs.forEach((x, i) => {
        const b = el("button", "terr");
        const img = el("img"); img.src = `assets/terrariums/terrarium_${data.terrariums[x.t]}.png`; img.alt = data.tribes[x.t]; b.appendChild(img);
        b.appendChild(el("span", "tname", data.tribes[x.t]));
        if (x.label) { const st = el("img", "sticker"); st.src = `assets/labels/${x.label}.png`; st.onerror = () => st.remove(); st.alt = R.itemName(data, "L:" + x.label); b.appendChild(st); }
        b.onclick = () => {
          if (sel && sel.label) return over(x.label, `${data.tribes[x.t]}のテラリウム`, () => { R.paste(run, i, sel.label); paper = `${R.itemName(data, "L:" + sel.label)}を${data.tribes[x.t]}のテラリウムに貼った\n` + BL.screens.thingDesc(data, "L:" + sel.label); sel = null; render(); });
          paper = BL.screens.thingDesc(data, "T:" + x.t) + (x.label ? `\n貼ってある：${R.itemName(data, "L:" + x.label)}` : "");
          render();
        };
        tr.appendChild(b);
      });
      right.appendChild(el("div", "glabel", "ラベル台紙"));
      const sh = el("div", "itemrow sheet"); right.appendChild(sh);
      if (!run.sheet.length) sh.appendChild(el("p", "sub", "まだありません"));
      run.sheet.forEach((k) => sh.appendChild(thing(data, "L:" + k, "label" + (sel && sel.label === k ? " sel" : ""), () => {
        sel = { label: k }; paper = BL.screens.thingDesc(data, "L:" + k) + (run.terrs.length ? "\n→ 貼るテラリウムかカードを押す" : "\n→ 貼るカードを押す"); render();
      })));

      const foot = el("div", "btnrow deskfoot"); desk.appendChild(foot);
      foot.appendChild(BL.screens.coins(run.coins));
      const close = el("button", "primary", "閉じる"); close.onclick = () => (run.phase === "map" ? nav.map() : nav.enter()); foot.appendChild(close); // マスの中から来たらそのマスへ戻る
    }
    render();
    // 初めて出会った時の案内（paste・card・pair・vial）は、ホームの「チュートリアル」→「実験机」に移した（2026-11-26 遼）
  };
})(globalThis.BL = globalThis.BL || {});
