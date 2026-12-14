(function (BL) {
  BL.screens = BL.screens || {};

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  BL.screens.el = el;
  // カードの絵の場所。3D版は作り直した絵（590:860）に差し替える（world/screens3d.js）
  BL.screens.cardSrc = (id) => `assets/cards/${id}.png`;
  // 裏向きのヒント（pick.js）で絵から切り出す所：[左, 上, 幅] px と、絵の幅 iw
  BL.screens.cardCrop = { cost: [15, 12, 38], tribe: [188, 13, 40], iw: 242 };
  // ランのお金は銀貨（2026-11-13 遼）。絵と「×数」で出す
  BL.screens.coins = (n) => { const w = el("span", "coin"), img = el("img"); img.src = "assets/coins/silver.png"; img.alt = "銀貨"; w.append(img, `×${n}`); return w; };

  // クリップボードへコピー。できない環境では ta（テキスト欄）を選択して Cmd+C を頼む
  BL.screens.copy = function (text, msg, ta) {
    const fallback = () => { ta.hidden = false; ta.value = text; ta.focus(); ta.select(); msg.textContent = "自動コピーできませんでした。Cmd+C を押してコピーしてください"; };
    try { navigator.clipboard.writeText(text).then(() => { msg.textContent = "コピーしました"; }, fallback); } catch (e) { fallback(); }
  };

  // 完成カード画像を表示する。画像の数字は印刷済みで動かないため、
  // 戦闘中に印刷と違う値になった攻撃・体力だけを上に重ねる。
  // v: 戦闘中の値 { atk, hp, cost, hidden, metaCount, marks }。選択画面では省略（印刷どおり）
  BL.screens.cardEl = function (data, id, cls, v) {
    const c = data.cards[id];
    v = v || {};
    const atk = v.atk !== undefined ? v.atk : c.atk, hp = v.hp !== undefined ? v.hp : c.hp, cost = v.cost !== undefined ? v.cost : c.cost;
    const fxKeys = c.fx.concat((v && v.fx) || []); // v.fx：継承で得たシンボル
    const fx = fxKeys.map((k) => data.effects[k].jp).join("・");
    const d = el("div", "card" + (cls ? " " + cls : "") + (v.clone ? " clone" : "")); // clone：培養液で増やしたカード（緑の靄。2026-11-13 遼）
    d.title = `${c.n}　生${cost} 攻${atk} / 体${hp}` + (fx ? "\n" + fx : "");
    const art = el("div", "art"); d.appendChild(art);
    const img = el("img"); img.src = BL.screens.cardSrc(id); img.alt = c.n;
    // 画像が無いカード（データだけ足した場合など）は文字で出す
    img.onerror = () => {
      d.classList.add("noimg"); img.remove();
      if (fx) art.prepend(el("div", "", fx));
      art.prepend(el("div", "stat", `生${cost}  攻${atk} / 体${hp}`));
    };
    art.appendChild(img);
    // 継承でシンボルが増えたら、印刷の効果欄を空の欄で覆い、全部のシンボルを並べ直す（1個は中央、2個は左右対称）
    // ponytail: 空欄はCSSの仮の箱。BGAの効果欄の空枠素材が届いたら背景画像に差し替える
    if (v.fx && v.fx.length) {
      const box = el("div", "fxbox" + (fxKeys.length > 3 ? " many" : ""));
      fxKeys.forEach((k) => { const s = el("img"); s.src = `assets/effects/${k}.png`; s.alt = data.effects[k].jp; box.appendChild(s); });
      art.appendChild(box);
    }
    if (atk !== c.atk) art.appendChild(el("span", "ov atk " + (atk > c.atk ? "up" : "down"), atk));
    if (cost !== c.cost) art.appendChild(el("span", "ov cost " + (cost < c.cost ? "up" : "down"), cost)); // コストは下がるほど有利
    if (hp !== c.hp) art.appendChild(el("span", "ov hp " + (hp > c.hp ? "up" : "down"), hp));
    // 潜伏中：灰色にし、潜伏のシンボルを真ん中に大きく出す（2026-11-07 遼）
    if (v.hidden) {
      d.classList.add("hiding");
      const h = el("div", "hidebadge"), hi = el("img"); hi.src = "assets/effects/hidden.png"; hi.alt = "";
      h.append(hi, el("span", "", "潜伏中")); art.appendChild(h);
    }
    // 毒の数：絵の左上寄りに、紫の丸と白い数字（2026-11-12 遼）
    if (v.poison) art.appendChild(el("span", "poisonN", v.poison));
    // テラリウムのラベルで付いている効果：絵の右上に緑の印（2026-11-13 遼）。攻撃+1・体力+1は文字で
    if (v.lab && v.lab.length) {
      const lb = el("div", "labfx");
      v.lab.forEach((k) => {
        if (k === "atk" || k === "hp") return lb.appendChild(el("span", "labn", k === "atk" ? "攻+1" : "体+1"));
        const s = el("img"); s.src = `assets/effects/${k}.png`; s.alt = data.effects[k] ? data.effects[k].jp : k; lb.appendChild(s);
      });
      art.appendChild(lb);
    }
    const marks = el("div", "marks");
    if (v.metaCount !== undefined) marks.appendChild(el("span", "mark", "変態" + v.metaCount));
    (v.marks || []).forEach((t) => marks.appendChild(el("span", "mark", t)));
    art.appendChild(marks);
    d.appendChild(el("div", "name", c.n));
    // 右クリックで大きく見る（効果の説明つき）。スマホは長押し
    const zKeys = fxKeys.concat((v.lab || []).filter((k) => data.effects[k] && !fxKeys.includes(k))); // ラベルで付いた効果も説明に出す（2026-11-24 遼）
    d.oncontextmenu = (e) => { e.preventDefault(); BL.screens.zoom(data, id, v, zKeys); };
    let lp = null;
    d.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") lp = setTimeout(() => d.oncontextmenu && d.oncontextmenu(e), 450); });
    ["pointerup", "pointercancel", "pointerleave"].forEach((k) => d.addEventListener(k, () => clearTimeout(lp)));
    return d;
  };

  // ランの外のカード選び（持ち込み・カード獲得・中ボス報酬）で、レア度の枠と名前の下の英字を付ける（2026-11-11 遼）
  BL.screens.withRar = function (data, d, id) {
    const r = data.cards[id].rar;
    d.classList.add("zk" + r); d.appendChild(el("div", "rarsm " + r, BL.run.RAR[r]));
    return d;
  };

  // 効果の一覧（アイコン・名前・タイミング・説明）。keys を省くと全部
  BL.screens.effectList = function (data, keys) {
    const box = el("div", "fxlist");
    (keys || Object.keys(data.effects)).forEach((k) => {
      const e = data.effects[k], row = el("div", "fxrow");
      const img = el("img"); img.src = `assets/effects/${k}.png`; img.alt = e.jp; img.onerror = () => img.remove();
      const t = el("div"); t.appendChild(el("b", "", e.jp)); t.appendChild(document.createTextNode(`［${e.timing}］${e.desc}`));
      row.append(img, t); box.appendChild(row);
    });
    return box;
  };

  // 操作の言い方。スマホでは「タップ」「長押し」
  BL.screens.tap = () => (BL.phone ? "タップ" : "クリック");
  BL.screens.zoomHint = () => (BL.phone ? "長押しで大きく見られます" : "右クリックで大きく見られます");

  // zk：図鑑から開いた時だけ、レア度の枠と「レア オオカミ」のような名前にする（2026-11-11 遼）
  BL.screens.zoom = function (data, id, v, keys, zk) {
    const app = document.getElementById("app");
    if (app.querySelector(".zoom")) return; // 長押しと Chrome の長押しメニュー（contextmenu）で2回開かないように
    const z = el("div", "zoom");
    // 長押しで開いた時、指を離したタップで即閉じないよう、開いた後に押し直した時だけ閉じる
    let armed = false; z.onpointerdown = () => { armed = true; }; z.onclick = () => { if (armed) z.remove(); };
    const rar = data.cards[id].rar;
    const c = BL.screens.cardEl(data, id, zk ? "zk" + rar : "", v); c.oncontextmenu = null;
    if (zk) c.querySelector(".name").textContent = `${BL.run.RAR[rar]}　${data.cards[id].n}`;
    z.appendChild(c);
    if (keys.length) z.appendChild(BL.screens.effectList(data, keys));
    app.appendChild(z);
  };

  // ランの個体の印：継承済み。継承で得たシンボルは効果欄に並べ、強化値は数字の上書きで見せる
  BL.screens.spMarks = (data, sp) => (sp ? (sp.inh ? ["継承済み"] : []) : []);

  // 特殊適応の演出（2026-11-13 遼）：元のカード→暗転して裏返る→新しいカード。下に条件を書く
  BL.screens.adapt = function (root, data, to, onNo, onYes) { // onNo：「適応しない」を押した時（呼んだ側が元に戻す）。onYes：「適応する」の時
    // 元のカード：生け贄3回（クローバー）・3体撃破（オオカミ）・毒を得る（イモムシ）。条件の文はクローバーだけ（他は画面に出さない。2026-11-13 BCI）
    const from = Object.keys(data.cards).find((id) => [data.cards[id].sacEvo, data.cards[id].killEvo, data.cards[id].poisonEvo].includes(to));
    const m = el("div", "modal adapt"), box = el("div", "box");
    const flip = el("div", "adaptcard"); flip.appendChild(BL.screens.cardEl(data, from || to)); box.appendChild(flip);
    const head = el("h2", "", "特殊適応");
    const txt = el("p", "", "条件を満たして、新たなカードになれます。\n適応すると、ランが終わった後でも引き継がれます");
    const cond = el("p", "sub", from && data.cards[from].sacEvo === to ? `条件：${data.cards[from].n}を2体同時に生け贄にした、または1枚をランの中で合計3回生け贄にした → ${data.cards[to].n}` : "");
    // 適応するかを選ぶ（2026-11-13 遼）。演出中にうっかり押さないよう、裏返り終わって少し経つまで出さない
    const ok = el("button", "primary", "適応する"), no = el("button", "", "適応しない");
    ok.onclick = () => { m.remove(); onYes && onYes(); }; no.onclick = () => { m.remove(); onNo && onNo(); };
    const row = el("div", "btnrow"); row.append(no, ok); row.style.visibility = "hidden";
    setTimeout(() => { row.style.visibility = ""; }, 1900);
    [head, txt, cond].forEach((x) => { x.style.visibility = "hidden"; box.appendChild(x); });
    box.appendChild(row);
    m.appendChild(box); root.appendChild(m);
    setTimeout(() => flip.classList.add("dark"), 600); // 暗転しながら裏返る
    setTimeout(() => { flip.innerHTML = ""; flip.appendChild(BL.screens.cardEl(data, to)); flip.classList.replace("dark", "lit"); BL.sfx.play("holy");
      [head, txt, cond].forEach((x) => { x.style.visibility = ""; }); }, 1100);
  };

  // 効いているラベル：テラリウム（種族全体）＋そのカードに貼ったもの（sp.label。2026-11-24 遼）。どちらも同じ緑の印で出す
  BL.screens.labOf = (id, sp) => ((BL.screens.labs ? BL.screens.labs() : {})[BL.data.cards[id].t] || []).concat(sp && sp.label ? [sp.label] : []);

  // ランの個体（デッキの1枚）を、強化後の値で表示する
  BL.screens.spEl = function (data, sp, cls, marks) {
    const c = data.cards[sp.id];
    return BL.screens.cardEl(data, sp.id, cls, { atk: c.atk + sp.atk, hp: c.hp + sp.hp, cost: c.cost - (sp.cost || 0), fx: sp.fx, lab: BL.screens.labOf(sp.id, sp), clone: sp.clone,
      marks: BL.screens.spMarks(data, sp).concat(marks || []) });
  };
})(globalThis.BL = globalThis.BL || {});
