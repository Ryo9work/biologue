(function (BL) {
  // 図鑑（§9.7、Figma 08「SCR 03 図鑑」124:307 が理想図）：机の上に開いたバインダー。左のページに格子（見つけた数とページ番号）、右のページに押した物の詳細。
  // 本の縁の付箋で中身を切り替え、ページは矢印か左右になぞってめくる。文字の多い場面なので本は正面向きのHTML（§8.4）。2D版の図鑑（home.js）はそのまま
  const S = BL.screens, el = S.el;
  const TABS = [["card", "カード"], ["symbol", "シンボル"], ["item", "戦闘用"], ["vial", "実験用"], ["terr", "テラリウム"]];
  const PER = { card: 6, symbol: 9, item: 6, vial: 6, terr: 6 }; // 1ページに並べる数（スマホの横画面で名札20pxが隣と重ならない数）

  S.zukan = function (root, nav) {
    const data = BL.data, col = nav.col(), seen = nav.save.seen, ids = Object.keys(data.cards);
    const T = S.zukanThings(data), met = (k) => nav.save.debug || seen[k] || k === "scissors"; // 2D版と同じ：出会った物だけ。ハサミはチュートリアルで使うので最初から
    const keysOf = (t) => (t === "card" ? ids : t === "symbol" ? Object.keys(data.effects) : T[t].groups.flatMap((g) => g[1]));
    const has = (t, k) => (t === "card" ? !!col[k] : t === "symbol" || met(k)); // シンボルはルールの参照なので全部見せる（2D版と同じ）
    let tab = "card", page = 0, pick = null;

    function turn(d) { page += d; pick = null; BL.sfx.play("page"); render(); }
    // 持っていない物の枠は空欄（理想図のシルエットや「???」は使わない。§9.7 遼）
    function cell(k) {
      if (!has(tab, k)) return el("div", "blank");
      const on = () => { pick = k; render(); };
      let d;
      if (tab === "card") {
        d = S.cardEl(data, k, "zk" + data.cards[k].rar);
        d.appendChild(el("span", "cnt", "×" + col[k]));
        d.oncontextmenu = (e) => e.preventDefault(); // 長押しの拡大は右のページの大きなカードで
        d.onclick = on;
      } else if (tab === "symbol") {
        d = el("button", "sym"); const img = el("img"); img.src = `assets/effects/${k}.png`; img.alt = "";
        d.append(img, el("span", "iname", data.effects[k].jp)); d.onclick = on;
      } else {
        d = S.thing(data, k, "", on);
        if (k.startsWith("T:")) d.querySelector(".iname").textContent = data.tribes[k.slice(2)]; // 格子では「テラリウム（草族）」の種族だけ（隣と重ならないよう）
      }
      if (k === pick) d.classList.add("sel");
      return d;
    }
    function detail() {
      const R = el("div", "pg right");
      if (!pick) { R.appendChild(el("p", "empty", "左のページの物を押すと、ここに詳しく出ます")); return R; }
      if (tab === "card") {
        const c = data.cards[pick], top = el("div", "dtop");
        top.append(el("h3", "", c.n), el("span", "rar " + c.rar, BL.run.RAR[c.rar]), el("span", "sub", `${data.tribes[c.t]}　持っている ×${col[pick]}`));
        const big = S.cardEl(data, pick, "zk" + c.rar); big.onclick = () => S.zoom(data, pick, {}, c.fx, true); // 押すとさらに大きく（2D版と同じ拡大）
        const body = el("div", "dbody"); body.append(big, c.fx.length ? S.effectList(data, c.fx) : el("p", "", "効果はありません"));
        R.append(top, body);
      } else if (tab === "symbol") {
        R.appendChild(S.effectList(data, [pick]));
        const all = ids.filter((id) => data.cards[id].fx.includes(pick)), mine = all.filter((id) => col[id]);
        R.appendChild(el("h4", "", "このシンボルを持つカード"));
        const row = el("div", "drow"); R.appendChild(row);
        mine.forEach((id) => { const d = S.cardEl(data, id, "zk" + data.cards[id].rar); d.onclick = () => S.zoom(data, id, {}, data.cards[id].fx, true); row.appendChild(d); });
        if (all.length > mine.length) row.appendChild(el("span", "rest", `ほか${all.length - mine.length}枚`));
        if (!all.length) row.appendChild(el("span", "rest", "まだありません"));
      } else {
        const top = el("div", "dtop"); top.append(S.thing(data, pick, "big"), el("h3", "", BL.run.itemName(data, pick)));
        R.append(top, el("p", "desc", S.thingDesc(data, pick)), el("p", "where", T[tab].where));
      }
      return R;
    }
    function render() {
      const keys = keysOf(tab), per = PER[tab], pages = Math.ceil(keys.length / per);
      page = Math.max(0, Math.min(page, pages - 1));
      const shown = keys.slice(page * per, page * per + per);
      if (!pick) pick = shown.find((k) => has(tab, k)) || null; // 開いたページの最初の物を右に出しておく
      root.innerHTML = "";
      const c = el("div", "center zk3d"), book = el("div", "book"), L = el("div", "pg left");
      root.appendChild(c); c.appendChild(book);
      const n = keys.filter((k) => has(tab, k)).length, name = TABS.find((x) => x[0] === tab)[1];
      L.appendChild(el("div", "pghead")).append(el("b", "", name), el("span", "", tab === "symbol" ? `全${keys.length}` : `見つけた ${n} / ${keys.length}`));
      const grid = el("div", "grid"); grid.dataset.tab = tab; shown.forEach((k) => grid.appendChild(cell(k))); L.appendChild(grid);
      const foot = el("div", "pgfoot"), prev = el("button", "turn", "◀"), next = el("button", "turn", "▶");
      prev.disabled = page === 0; next.disabled = page >= pages - 1;
      prev.onclick = () => turn(-1); next.onclick = () => turn(1);
      prev.dataset.sfx = next.dataset.sfx = "none"; // めくる音は turn() で1回だけ
      foot.append(prev, el("span", "", `${page + 1} / ${pages}`), next); L.appendChild(foot);
      book.append(L, detail());
      // 本の右の縁の付箋
      const tabs = el("div", "stickies"); book.appendChild(tabs);
      TABS.forEach(([k, t]) => { const b = el("button", k === tab ? "on" : "", t); b.dataset.sfx = "page"; b.onclick = () => { tab = k; page = 0; pick = null; render(); }; tabs.appendChild(b); });
      const close = el("button", "close", "閉じる"); close.onclick = nav.home; c.appendChild(close);
      // 左右になぞってめくる（左へなぞる＝次のページ）
      let x0 = null;
      book.onpointerdown = (e) => { x0 = e.clientX; };
      book.onpointerup = (e) => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 60) { const d = dx < 0 ? 1 : -1; if ((d > 0 && page < pages - 1) || (d < 0 && page > 0)) turn(d); } };
    }
    render();
  };
})(globalThis.BL = globalThis.BL || {});
