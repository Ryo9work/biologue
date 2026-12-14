(function (BL) {
  BL.screens = BL.screens || {};
  const el = BL.screens.el;

  // 持ち込み選択：所持カードから bring 枚（持っている枚数まで）。トレイのカードを押すと外せる
  BL.screens.bring = function (root, nav) {
    const run = nav.run, data = run.data, n = data.balance.bring, col = nav.col(), chosen = [];
    const used = (id) => chosen.filter((x) => x === id).length, left = (id) => col[id] - used(id);
    // 上限を超えて選ぼうとしたら入れずに、すぐ消える一言を出す（持っている枚数は隠さない。音は無し。2026-11-11 遼）。文は BL.run.bringLimit
    function limitNote(why) {
      root.querySelector(".toast")?.remove();
      const t = root.appendChild(el("div", "toast", why));
      setTimeout(() => t.remove(), 1500);
    }
    function render() {
      root.innerHTML = "";
      const c = el("div", "center"); root.appendChild(c);
      c.appendChild(el("h2", "", `持ち込むカードを${n}枚選ぶ（${chosen.length}/${n}）`));
      c.appendChild(el("div", "label", "選んだカード（押すと外す）"));
      const tray = el("div", "hand deckrow tray"); c.appendChild(tray);
      chosen.forEach((id, i) => {
        const d = BL.screens.withRar(data, BL.screens.cardEl(data, id), id); d.onclick = () => { chosen.splice(i, 1); render(); }; tray.appendChild(d);
      });
      const row = el("div", "btnrow"); c.appendChild(row);
      const ok = el("button", "primary", "決定"); ok.disabled = chosen.length !== n;
      ok.onclick = () => { BL.run.setBring(run, chosen); nav.map(); };
      const back = el("button", "", "ホームへ"); back.onclick = nav.home;
      row.append(ok, back);
      c.appendChild(el("div", "label", `所持カード（押すと追加。右上は残りの所持枚数。同じカードは${data.balance.bringMax}枚まで、レアは合わせて${data.balance.bringRareMax}枚まで）`));
      const all = el("div", "hand deckrow"); c.appendChild(all);
      Object.keys(data.cards).filter((id) => col[id]).forEach((id) => {
        const k = left(id), d = BL.screens.withRar(data, BL.screens.cardEl(data, id, k ? "" : "off"), id);
        d.appendChild(el("span", "cnt", "×" + k));
        if (k) d.onclick = () => { const why = BL.run.bringLimit(data, chosen, id); if (why) limitNote(why); else if (chosen.length < n) { chosen.push(id); render(); } };
        all.appendChild(d);
      });
    }
    render();
  };

  // 裏向きのヒント。αでは手持ちの素材を使う：コストと種族はカード画像の該当部分を切り出し、
  // シンボルは assets/effects、役割は assets/roles（BGA作。読めなければ色の円）
  const ROLE = { Producer: ["生産者", "#7B532D"], Consumer: ["消費者", "#507A3E"], Predator: ["捕食者", "#C2332D"], Decomposer: ["分解者", "#583086"] };
  function hintEl(data, id, kind) {
    const c = data.cards[id], d = el("div", "card hint"), art = el("div", "art"), face = el("div", "face");
    let label;
    if (kind === "cost" || kind === "tribe") {
      const [x, y, w] = BL.screens.cardCrop[kind], k = el("div", "crop"); // カード画像の上の [左, 上, 幅] px（card.js）
      k.style.cssText = `background-image:url(${BL.screens.cardSrc(id)});--x:${x};--y:${y};--w:${w};--iw:${BL.screens.cardCrop.iw}`;
      face.appendChild(k); label = kind === "cost" ? `コスト ${c.cost}` : data.tribes[c.t]; // 種族はいつも「〇〇族」と書く（2026-11-09 遼）
    } else if (kind === "fx") {
      c.fx.forEach((f) => { const img = el("img", "fxi"); img.src = `assets/effects/${f}.png`; img.alt = data.effects[f].jp; face.appendChild(img); });
      if (!c.fx.length) face.appendChild(el("span", "none", "なし"));
      label = c.fx.map((f) => data.effects[f].jp).join("・") || "シンボルなし";
    } else {
      const [jp, color] = ROLE[c.role], img = el("img", "rolei");
      img.src = `assets/roles/${c.role}.png`; img.alt = "";
      img.onerror = () => { const o = el("div", "rolei"); o.style.background = color; img.replaceWith(o); };
      face.appendChild(img); label = `${c.role} / ${jp}`;
    }
    art.appendChild(face); d.append(art, el("div", "name", label));
    return d;
  }

  // 今のデッキ（強化・コスト削減込み）を表向きで並べる
  function deckView(app, run) {
    const m = el("div", "modal"), box = el("div", "box");
    box.appendChild(el("h2", "", `今のデッキ（${run.deck.length}枚）`));
    const row = el("div", "hand deckrow"); box.appendChild(row);
    run.deck.forEach((sp) => row.appendChild(BL.screens.spEl(run.data, sp)));
    box.appendChild(el("div", "label", BL.screens.zoomHint()));
    const b = el("button", "primary", "閉じる"); b.onclick = () => m.remove();
    box.appendChild(el("div", "btnrow")).appendChild(b);
    m.onclick = (e) => { if (e.target === m) m.remove(); };
    m.appendChild(box); app.appendChild(m);
  }

  // 3択から1枚：持ち込み後のピック、cardget マス、中ボスの報酬で共用する
  // 通常の cardget は裏向き（ヒント1種類）→選ぶと3枚とも表に返す。中ボスの報酬は箱を開けてから表向き（2026-11-07 遼・BCI仮決め）
  BL.screens.pick = function (root, nav) {
    const run = nav.run, data = run.data, R = BL.run;
    let chosen = null, stage = run.reward ? "box" : "cards"; // box→opening→cards
    let timer = null;
    function render() {
      root.innerHTML = "";
      const c = el("div", "center"); root.appendChild(c);
      const title = run.reward ? "エリート撃破の報酬：3枚から1枚選ぶ" : "カード獲得：3枚から1枚選ぶ";
      c.appendChild(el("h2", "", title));
      if (run.reward) c.appendChild(el("div", "sub", "報酬はUncommonだけから選ばれる"));
      else if (run.hint) c.appendChild(el("div", "sub", `カードは伏せられている。手がかりは「${R.HINT[run.hint]}」だけ`));

      if (stage !== "cards") { // 中ボスの報酬の箱。開ける途中でもう一度押すと飛ばせる
        const chest = el("div", "chest" + (stage === "opening" ? " opening" : ""));
        chest.append(el("div", "lid"), el("div", "body"));
        chest.onclick = () => {
          if (stage === "box") { stage = "opening"; BL.sfx.play("summon"); timer = setTimeout(() => { stage = "cards"; render(); }, 900); }
          else { clearTimeout(timer); stage = "cards"; render(); return; }
          render();
        };
        c.appendChild(chest);
        c.appendChild(el("p", "label", stage === "box" ? "箱を押して開ける" : "押すと飛ばせる"));
        return;
      }

      if (!run.hint || chosen) nav.see(run.cands); // 表向きで見えたら図鑑の「出会った」に入る
      const row = el("div", "hand cands"); c.appendChild(row);
      run.cands.forEach((id, i) => {
        let d;
        if (run.hint && !chosen) { d = hintEl(data, id, run.hint); d.onclick = () => { chosen = id; render(); }; }
        else {
          d = BL.screens.withRar(data, BL.screens.cardEl(data, id, chosen ? (id === chosen ? "sel" : "passed") : ""), id);
          if (!chosen) d.onclick = () => { R.pick(run, id); nav.map(); };
        }
        if (run.reward && !chosen) { d.classList.add("reveal"); d.style.setProperty("--d", i * 0.25 + "s"); }
        row.appendChild(d);
      });

      const act = el("div", "btnrow"); c.appendChild(act);
      if (chosen) {
        act.appendChild(el("button", "primary", "次へ")).onclick = () => { R.pick(run, chosen); nav.map(); };
      } else if (run.hint) {
        const rr = el("button", "", `引き直し ${run.rerolls}/${data.balance.rerolls}`);
        rr.disabled = run.rerolls <= 0;
        rr.onclick = () => { R.reroll(run); render(); };
        act.appendChild(rr);
      }
      if (run.phase === "cardget") act.appendChild(el("button", "", "デッキを見る")).onclick = () => deckView(root, run);
      c.appendChild(el("p", "label", chosen ? "選んだカードがデッキに加わります。見送ったカードも表に返しています"
        : run.hint ? "押した1枚がデッキに加わります" : "押すとデッキに加わります。" + BL.screens.zoomHint()));
    }
    render();
  };
})(globalThis.BL = globalThis.BL || {});
