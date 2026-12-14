(function (BL) {
  BL.screens = BL.screens || {};
  const el = BL.screens.el;
  const SVG = "http://www.w3.org/2000/svg";

  // 地図（docs/spec/map.md B2、2026-11-10 遼）：机に置いたすごろく盤を真上から見る。下がスタート、上がボス。
  // 3本の道が縦に並び、橋は斜めの線。光ったマス（次に進める所）を押すと駒が動いて、そのままマスに入る
  BL.screens.map = function (root, nav) {
    const run = nav.run, data = run.data, R = BL.run, { rows, cross } = run.board;
    const ROW = BL.phone ? 84 : 100, LX = BL.phone ? 190 : 210, PAD = 50; // 段の間・道の間・盤の余白
    const W = 2 * LX + 2 * 90 + 2 * PAD, H = (rows.length + 1) * ROW + 2 * PAD;
    const x = (r, k) => (r < 0 || rows[r].length === 1 ? W / 2 : W / 2 + (k - 1) * LX); // r=-1 はスタート
    const y = (r) => H - PAD - ROW / 2 - (r + 1) * ROW;
    const went = (r, k) => r < run.nodeIdx && (rows[r].length === 1 || run.route[r] === k); // 通ったマス
    const view = run.phase !== "map"; // マスの中（イベント）から見に来た時：見るだけで、駒は今いるマスに
    const here = run.nodeIdx - (view ? 0 : 1), hereK = here < 0 ? 0 : run.route[here] || 0; // 駒のいるマス（-1＝スタート）
    const next = R.next(run);

    root.innerHTML = "";
    const wrap = el("div", "mapwrap"); root.appendChild(wrap);
    const scroller = el("div", "mapscroll"); wrap.appendChild(scroller);
    const board = el("div", "board"); board.style.width = W + "px"; board.style.height = H + "px"; scroller.appendChild(board);

    // 線：同じ道の次のマス、固定のマスへ集まる線・広がる線、橋（斜め）。通った道筋は太く
    const svg = document.createElementNS(SVG, "svg"); svg.setAttribute("width", W); svg.setAttribute("height", H); board.appendChild(svg);
    const line = (r0, k0, r1, k1) => {
      const l = document.createElementNS(SVG, "line");
      [["x1", x(r0, k0)], ["y1", y(r0)], ["x2", x(r1, k1)], ["y2", y(r1)]].forEach(([a, v]) => l.setAttribute(a, v));
      const walked = (r0 < 0 || went(r0, k0)) && went(r1, k1);
      l.setAttribute("class", walked ? "walked" : r1 > r0 && k0 !== k1 && rows[r0] && rows[r0].length > 1 && rows[r1].length > 1 ? "bridge" : "");
      svg.appendChild(l);
    };
    rows.forEach((row, r) => row.forEach((_, k) => {
      if (r === 0) return line(-1, 0, 0, k);
      const prev = rows[r - 1];
      if (prev.length === 1 || row.length === 1) prev.forEach((_, j) => line(r - 1, j, r, k));
      else line(r - 1, k, r, k);
    }));
    Object.keys(cross).forEach((r) => cross[r].forEach(([a, b]) => { line(r - 1, a, +r, b); line(r - 1, b, +r, a); }));

    // マス：文字だけ（種類のマークの絵は後で入れる）。敵の名前は出さない。
    // 選択圧と生存圧は「？」にし、入ってから中身が分かる（通った後は名前を出す。2026-11-10 遼）
    const text = (n, r, k) => (["selection", "survival"].includes(n.type) && !went(r, k) ? "？" : R.label(n));
    const put = (node, r, k) => { node.style.left = x(r, k) + "px"; node.style.top = y(r) + "px"; board.appendChild(node); return node; };
    put(el("div", "sq start", "スタート"), -1, 0);
    let moving = false;
    rows.forEach((row, r) => row.forEach((n, k) => {
      const lit = r === run.nodeIdx && next.includes(k);
      const sq = put(el(lit ? "button" : "div", `sq ${n.type}${went(r, k) ? " done" : ""}${lit ? " lit" : ""}`, text(n, r, k)), r, k);
      if (lit) sq.onclick = () => {
        if (moving) return; moving = true; // 駒が動いている間の二度押しを無視する
        piece.style.left = x(r, k) + "px"; piece.style.top = y(r) + "px";
        setTimeout(() => { R.go(run, k); nav.enter(); }, 420);
      };
    }));
    const piece = put(el("div", "piece"), here, hereK);

    const side = el("div", "mapside"); wrap.appendChild(side);
    side.appendChild(el("div", "label", `Act1　マス ${run.nodeIdx + 1} / ${rows.length}`));
    side.appendChild(el("div", "sub", view ? "見るだけです。「戻る」でマスに戻ります" : "光っているマスを押すと進みます"));
    if (view) { const back = el("button", "primary", "戻る"); back.onclick = () => nav.enter(); side.appendChild(back); }
    const desk = el("button", "", "実験机　"); desk.appendChild(BL.screens.coins(run.coins)); desk.onclick = () => nav.desk(); side.appendChild(desk); // 置き場（右スワイプかボタンか）は保留のため、仮にボタン

    // デッキの箱：押す（PCはカーソルを合わせるのでも）と、今のカードが机の上に並ぶ。もう一度押すか外を押すと閉じる
    const box = el("button", "deckbox", `デッキ\n${run.deck.length}枚`); side.appendChild(box);
    const spread = el("div", "deckspread"); spread.hidden = true; wrap.appendChild(spread);
    spread.appendChild(el("div", "label", BL.screens.zoomHint()));
    const cards = el("div", "hand deckrow"); spread.appendChild(cards);
    run.deck.forEach((sp) => cards.appendChild(BL.screens.spEl(data, sp)));
    let pinned = false;
    const show = (on) => { spread.hidden = !on; box.classList.toggle("open", on); };
    box.onclick = () => { pinned = !(pinned && !spread.hidden); show(pinned); };
    if (!BL.phone) {
      box.onmouseenter = () => show(true);
      box.onmouseleave = () => { if (!pinned) show(false); };
    }
    spread.onclick = (e) => { if (e.target === spread) { pinned = false; show(false); } };

    // 駒のいるマスと、その先3マスが見える位置へ（駒は下から1.7段目。来た道も少し見える）。開いたとき・進んだとき（画面を作り直すたび）に合わせる
    scroller.scrollTop = Math.max(0, y(here) + 1.7 * ROW - scroller.clientHeight);
    // ランの中の案内A：初めて実験机で使う物を手に入れた時（docs/spec/tutorial.md §4）
    if (!view && (run.terrs.length || run.sheet.length || run.vials.length))
      BL.screens.coach(root, nav, "desk", [{ t: "手に入れたテラリウム・ラベル・小瓶は、\n「実験机」で使います。押してみましょう。", hl: () => desk, done: () => !!root.querySelector(".desk") }]);
  };
})(globalThis.BL = globalThis.BL || {});
