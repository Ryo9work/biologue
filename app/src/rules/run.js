(function (BL) {
  // 1回のラン（持ち込み → ピック → マスを順に進む）の状態とログ。画面を触らない
  if (!BL.rng) BL.rng = Math.random;
  const R = {};
  BL.run = R;

  // phase: bring（持ち込み選択）→ map（マスを選ぶ待ち）→ マスの中（cardget など R.EVENT）→ done
  // deck はカードIDではなく個体の並び。強化・継承・喪失がラン中ずっと引き継がれるため
  // board：このランの地図（R.genMap）。nodeIdx：今いる（これから入る）マスの段。lane：今いる道。route：段ごとに通った道
  // line：一本道（検証用）。data.map.line の並びをそのまま1本道にする
  R.create = function (data, now, line) {
    return { data, phase: "bring", startedAt: now || new Date(), endedAt: null, line: !!line, lane: 0, route: [],
      board: line ? { rows: data.map.line.map((n) => [n]), cross: {} } : R.genMap(data.map, BL.rng),
      bring: [], deck: [], lost: [], cands: [], nodeIdx: 0, records: [],
      hint: null, rerolls: data.balance.rerolls, rerolled: 0, // hint：通常のカード獲得で裏向きの3枚に出すヒントの種類
      ev: null, battle: null, outcome: null,
      items: [null, null, null], // 戦闘用アイテム
      coins: 0, terrs: [], sheet: [], vials: [], pasteDue: false }; // コイン／テラリウム [{ t: 種族, label }]／ラベル台紙（貼っていないラベル）／実験用アイテム／貼る画面を出す合図
  };

  // デバッグ中のランの最初：テラリウムの入手が未決のため、コインとテラリウムを持たせて試す
  R.debugStart = function (run) {
    const g = run.data.balance.debugStart;
    run.coins += g.coins; g.terrariums.forEach((t) => R.gainTerr(run, t)); (g.vials || []).forEach((k) => run.vials.push(k)); // 戦闘用アイテム（data/items.js のキー）。枠は固定で、先頭が一番下（手前）。使った枠は空く
  };

  // アイテムを1つ持つ：手前（一番下）の空き枠へ。空きがなければ false（入れ替えの画面は別）
  R.addItem = (run, id) => { const k = run.items.indexOf(null); if (k < 0) return false; run.items[k] = id; return true; };

  // 個体：atk/hp＝選択圧で上がった分　cost＝選択圧で下がったコスト　ups＝強化回数（攻撃・体力・コストの合計）　fx＝継承で得たシンボル　inh＝継承に関わった
  R.spec = (id) => ({ id, atk: 0, hp: 0, cost: 0, ups: 0, fx: [], inh: false });
  // 強化・継承を反映した値
  R.stats = function (data, sp) {
    const c = data.cards[sp.id];
    return { t: c.t, role: c.role, cost: c.cost - (sp.cost || 0), atk: c.atk + sp.atk, hp: c.hp + sp.hp, fx: c.fx.concat(sp.fx) };
  };

  // 重みつきで n 枚を重ならないように引く。wt：レア度ごとの重み（書いていないレア度は1）。rar を渡すとそのレア度だけから引く
  function drawN(data, n, wt, rar) {
    const ids = Object.keys(data.cards).filter((id) => !data.cards[id].noDraw && (!rar || data.cards[id].rar === rar)); // noDraw：引いて手に入らないカード（四つ葉）
    const w = ids.map((id) => wt[data.cards[id].rar] || 1);
    const out = [];
    while (out.length < n && ids.length) {
      let r = BL.rng() * w.reduce((a, b) => a + b, 0), i = 0;
      while (i < ids.length - 1 && r >= w[i]) { r -= w[i]; i++; }
      out.push(ids.splice(i, 1)[0]); w.splice(i, 1);
    }
    return out;
  }
  // 3択：C は3、それ以外は1（旧HTMLの randPick と同じ）。重なりなし（同じ候補が並ぶと選択肢が減るため。BCI仮決め）
  R.draw3 = (data, rar) => drawN(data, 3, { C: 3 }, rar);
  // パック1つ分（2026-11-10 遼）：normal／rare は packWeights の重みで重ならないように、starter は固定の3枚
  R.drawPack = (data, kind) => (kind === "starter" ? data.balance.starterPack.slice() : drawN(data, data.balance.packSize, data.balance.packWeights[kind]));
  R.RAR = { C: "Common", U: "Uncommon", R: "Rare" }; // 表記は英語・頭だけ大文字（2026-11-11 遼）
  R.PACK = { starter: "はじめのパック", rare: "レアパック", normal: "パック" };
  // ランの報酬パック：完走はレアと通常を1つずつ。負け・諦めはレアか通常のどちらか1つ（レアは rarePackPct %）
  // ボスのドロップ：完走した時だけ確率で1枚（無ければ null）
  R.bossDrop = (run) => (run.outcome === "完走" && BL.rng() * 100 < run.data.balance.bossDrop.pct ? run.data.balance.bossDrop.id : null); // 完走したら pct% で手に入る（2026-11-24 遼。それまではヒグマ・こぐまを倒すたびに光る抽選）
  // カードロスト：持ち込んだカードから cardLoss 枚をランダムに（IDの並び）。諦めたのが2戦目に入る前なら失わない
  R.safeQuit = (run) => run.records.filter((r) => r.kind === "battle").length + (run.battle ? 1 : 0) <= 1; // 今諦めても失わない
  R.cardLoss = (run) => {
    if (run.outcome === "完走" || (run.outcome === "諦めた" && R.safeQuit(run))) return [];
    const a = run.bring.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(BL.rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a.slice(0, run.data.balance.cardLoss);
  };
  R.rewardPacks = (run) => (run.outcome === "完走" ? ["rare", "normal"] : [BL.rng() * 100 < run.data.balance.rarePackPct ? "rare" : "normal"]);

  // 持ち込みに id をもう1枚足せない理由（足せるなら ""）。同じカードは bringMax 枚まで、レアはどれでも合わせて bringRareMax 枚まで
  R.bringLimit = function (data, ids, id) {
    const b = data.balance, rare = (x) => data.cards[x].rar === "R";
    if (ids.filter((x) => x === id).length >= b.bringMax) return `同じカードは${b.bringMax}枚までです`;
    if (rare(id) && ids.filter(rare).length >= b.bringRareMax) return `レアは合わせて${b.bringRareMax}枚までです`;
    return "";
  };
  R.setBring = function (run, ids) {
    const n = run.data.balance.bring;
    if (run.phase !== "bring" || ids.length !== n) return { ok: false, error: `${n}枚選んでください` };
    if (ids.some((id, i) => R.bringLimit(run.data, ids.slice(0, i), id))) return { ok: false, error: "持ち込みの上限を超えています" };
    run.bring = ids.slice(); run.deck = ids.map(R.spec); run.phase = "map";
    return { ok: true };
  };

  // 通常のカード獲得だけ、同じヒントの種類のまま3枚まとめて引き直す（前に出たカードがまた出てもよい）
  R.reroll = function (run) {
    if (run.phase !== "cardget" || !run.hint || run.rerolls <= 0) return { ok: false };
    run.rerolls--; run.rerolled++; run.cands = R.draw3(run.data);
    return { ok: true };
  };

  // cardget マス（カード獲得・エリートの報酬）で1枚選ぶ
  R.pick = function (run, id) {
    if (run.phase !== "cardget" || !run.cands.includes(id)) return { ok: false, error: "候補から選んでください" };
    run.deck.push(R.spec(id));
    const rec = { cands: run.cands, chosen: id };
    run.cands = [];
    if (run.hint) Object.assign(rec, { hint: run.hint, rerolled: run.rerolled });
    run.records.push(Object.assign({ kind: run.reward ? "reward" : "cardget", node: run.nodeIdx }, rec));
    const elite = run.reward; run.reward = false; run.hint = null;
    if (elite && terrCands(run, run.data.balance.eliteTerrariums, []).length) { // エリートの報酬の続き：テラリウムを3つから1つ（「？」と同じ画面）
      run.phase = "item"; run.ev = { cands: terrCands(run, run.data.balance.eliteTerrariums, []), got: null, dropped: null, elite: true };
    } else R.advance(run);
    return { ok: true };
  };

  /* ---------- 地図（docs/spec/map.md。BCIの見本 docs/balance/mapgen.js を移したもの） ---------- */
  // 決まり（体験の約束）：同じ見た目のマスを続けない（選択圧と生存圧はどちらも「圧」）、前半の選択圧と戦闘はカード獲得の後、継承はエリートの後の1〜3マス目、淘汰は4〜6マス目（16マスなら⑩〜⑫・⑬〜⑮）
  const shuffle = (a, rnd) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fight = (n) => R.BATTLE.includes(n.type);
  const look = (n) => (fight(n) ? "fight" : n.type === "selection" || n.type === "survival" ? "圧" : n.type); // 見た目の種類
  const key = (n) => n.type + (n.label || "") + (n.encounter || "");
  const repeats = (l) => l.some((n, i) => i && look(n) === look(l[i - 1]));
  const idx = (l, t) => l.findIndex((n) => n.type === t);
  const sorted = (l) => l.map(key).sort().join();
  // 半分（6マス）の道1本：約束を守る並びが出るまで切り直す。前後は戦闘系のマス（①・⑧・⑮）
  function lane(bag, post, rnd) {
    for (;;) {
      const l = shuffle(bag, rnd);
      if (fight(l[0]) || fight(l[l.length - 1]) || repeats(l)) continue;
      if (post ? idx(l, "inherit") > 2 || idx(l, "cull") < 3 : idx(l, "selection") < idx(l, "cardget") || idx(l, "battle") < idx(l, "cardget")) continue;
      return l;
    }
  }
  // 半分を作る。lanes[道][マス]、bridges[i] = i+1マス目の後にかかる橋の組 [左の道, 右の道]。
  // 橋は、隣の2本で「そこまでに通った中身」が同じで、渡った先で同じ見た目が続かない切れ目にだけかける
  function half(m, bag, post, rnd) {
    const lanes = Array.from({ length: m.lanes }, () => lane(bag, post, rnd)), bridges = [];
    for (let i = 1; i < bag.length; i++) {
      const bs = [];
      for (let a = 0; a + 1 < m.lanes; a++) {
        const A = lanes[a], B = lanes[a + 1];
        if (sorted(A.slice(0, i)) !== sorted(B.slice(0, i)) || look(A[i - 1]) === look(B[i]) || look(B[i - 1]) === look(A[i])) continue;
        if (rnd() < m.bridge) bs.push([a, a + 1]);
      }
      bridges.push(bs);
    }
    return { lanes, bridges };
  }
  // 通れる道をすべて並べる（固定の段の後はどの道へも、道の段では同じ道と橋の先）
  R.paths = function ({ rows, cross }) {
    const out = [];
    const walk = (r, lane, acc) => {
      if (r === rows.length) return out.push(acc);
      const ks = rows[r].length === 1 ? [0] : r === 0 || rows[r - 1].length === 1 ? rows[r].map((_, i) => i)
        : [lane, ...(cross[r] || []).flatMap(([a, b]) => (a === lane ? [b] : b === lane ? [a] : []))];
      ks.forEach((k) => walk(r + 1, k, acc.concat([rows[r][k]])));
    };
    walk(0, 0, []);
    return out;
  };
  // 1本の道が決まりを守っているか。守っていなければ理由を返す（mapgen.js の check と同じ）
  R.checkPath = function (m, p) {
    if (m.start) { if (p[0] !== m.start) return "最初のマスがずれた"; p = p.slice(1); } // 一番前の固定マス（ピック）を除いて、残りを今までどおり確かめる
    const M = m.pre.length + 1, N = M + m.post.length + 2; // M：エリートの位置（0から）、N：ピックを除いた全マス数（前半7なら16）
    if (p.length !== N) return N + "マスでない";
    if (p[0] !== m.first || p[M] !== m.mid || p[N - 1] !== m.boss) return "固定マスがずれた";
    if (repeats(p)) return "同じ見た目のマスが続く";
    const bonus = p.findIndex((n) => n.bonus), want = [m.first, ...m.pre, m.mid, ...m.post, m.boss];
    if (bonus >= 0) want[want.findIndex((n) => n.type === "selection")] = p[bonus];
    if (sorted(p) !== sorted(want)) return "中身の数が違う";
    const inh = p.findIndex((n) => n.type === "inherit" && !n.bonus), cull = idx(p, "cull"), get = idx(p, "cardget");
    if (inh < M + 1 || inh > M + 3) return "継承がエリートの後の1〜3マス目にない";
    if (cull < M + 4 || cull > M + 6) return "淘汰がエリートの後の4〜6マス目にない";
    if (p.some((n, i) => n.type === "selection" && i < get)) return "カード獲得の前に選択圧";
    if (p.findIndex((n, i) => i > 0 && n.type === "battle") < get) return "カード獲得の前に前半の戦闘";
    if (bonus >= 0 && (bonus >= M || bonus < get)) return "2回目の継承の置き場所";
    return null;
  };
  // 地図：rows[段] = その段のマス（固定の段は1つ、道の段は道の数だけ）。cross[段] = 1つ前の段からこの段へ渡れる橋の組。
  // 橋を渡った道も含め、通れる全部の道が決まりを守る地図だけを使う
  R.genMap = function (m, rnd) {
    for (;;) {
      const pre = half(m, m.pre, false, rnd), post = half(m, m.post, true, rnd);
      if (rnd() < m.bonusInherit) { // 2回目の継承（運）：前半の道1本だけ選択圧を継承に変える。同じ見た目が続くなら変えない
        const k = Math.floor(rnd() * m.lanes), l = pre.lanes[k].slice();
        l[idx(l, "selection")] = { type: "inherit", bonus: true };
        if (!repeats(l)) pre.lanes[k] = l;
      }
      const rows = m.start ? [[m.start], [m.first]] : [[m.first]], cross = {};
      const add = (h) => {
        const base = rows.length;
        h.lanes[0].forEach((_, i) => rows.push(h.lanes.map((l) => l[i])));
        h.bridges.forEach((bs, i) => { if (bs.length) cross[base + i + 1] = bs; });
      };
      add(pre); rows.push([m.mid]); add(post); rows.push([m.boss]);
      const board = { rows, cross };
      if (R.paths(board).every((p) => !R.checkPath(m, p))) return board;
    }
  };
  // 今の段で進める道（固定の段の前後はどの道へも、道の段では同じ道と橋の先）
  R.next = function (run) {
    const { rows, cross } = run.board, r = run.nodeIdx;
    if (run.phase !== "map" || r >= rows.length) return [];
    if (rows[r].length === 1) return [0];
    if (r === 0 || rows[r - 1].length === 1) return rows[r].map((_, i) => i);
    const out = [run.lane];
    (cross[r] || []).forEach(([a, b]) => { if (a === run.lane) out.push(b); if (b === run.lane) out.push(a); });
    return out;
  };
  // 光ったマスを押す：その道へ進み、そのままマスに入る
  R.go = function (run, lane) {
    if (!R.next(run).includes(lane)) return { ok: false };
    run.lane = lane; run.route[run.nodeIdx] = lane;
    R.enter(run);
    return { ok: true };
  };
  R.at = (run, r, lane) => { const row = run.board.rows[r]; return row[row.length === 1 ? 0 : lane]; };
  R.node = (run) => R.at(run, run.nodeIdx, run.lane);

  // マスの種類と画面・ログでの呼び名
  R.TYPE = { battle: "戦闘", cardget: "カード獲得", midboss: "エリート", boss: "ボス", // 中ボスのマスは「エリート」、大ボスだけ「ボス」（2026-11-10 遼）
    selection: "選択圧", survival: "生存圧", inherit: "継承", cull: "淘汰", item: "アイテム", itemget: "アイテム取得", shop: "商店", pick: "ピック" };
  R.BATTLE = ["battle", "midboss", "boss"];
  R.EVENT = ["selection", "survival", "inherit", "cull", "item", "shop"]; // 入ると phase がこの名前になり、run.ev にマスの途中経過を持つ
  R.label = (n) => (n.sticker ? "テラリウム" : R.TYPE[n.type] + (n.label ? "・" + n.label : ""));

  // 現在のマスに入る。戦闘なら戦闘状態を作り、cardget なら候補を引き、非戦闘マスなら run.ev を用意する
  R.enter = function (run) {
    if (run.phase !== "map") return;
    const n = R.node(run), d = run.data;
    if (n.type === "cardget") { run.phase = "cardget"; run.cands = R.draw3(d); run.hint = pickW(d.balance.hintWeights); run.rerolled = 0; }
    else if (R.BATTLE.includes(n.type)) {
      // 乱数が大きい側で変える（乱数を0に固定したテストで今までどおりの戦闘になるように）
      const sw = d.balance.eliteSwap, enc = n.encounter === sw.from && (run.forceAlpha || BL.rng() * 100 >= 100 - sw.pct) ? sw.to : n.encounter;
      run.battle = BL.battle.create(d, run.deck, enc, true); run.battle.labels = R.labelMap(run);
    }
    else {
      // 「？」マス（選択圧・生存圧）は、入った時に itemPct% でアイテムに変わる。地図にも「アイテム」と残すためマスごと差し替える。
      // 乱数が大きい側をアイテムにするのは、乱数を0に固定したテストで今までどおり選択圧・生存圧になるようにするため
      // デバッグ中は必ずアイテム（入れ替えを試しやすくするため。2026-11-13 遼）
      if ((n.type === "selection" || n.type === "survival") && (run.debug || BL.rng() * 100 >= 100 - d.balance.itemPct)) {
        const row = run.board.rows[run.nodeIdx]; const sticker = BL.rng() * 100 < d.balance.mystery.stickerPct;
        row[row.indexOf(n)] = { type: "item", sticker }; // 地図には「テラリウム」か「アイテム」と残す（2026-11-13 遼）
        run.phase = "item"; run.ev = { cands: sticker ? drawStickers(run, 3) : drawItems(d, 3), got: null, dropped: null, sticker };
        return;
      }
      if (n.type === "shop") return R.openShop(run);
      if (n.type === "pick") return R.openPick(run);
      if (n.type === "itemget") { run.phase = "item"; run.ev = { cands: drawItems(d, 3), got: null, dropped: null, get: true }; return; } // 「アイテムの？」と同じ中身・同じ画面
      run.phase = n.type;
      if (n.type === "selection") run.ev = { stat: pickW(d.events.selection.weights), target: null, tries: [] };
      else if (n.type === "survival") run.ev = { name: pickSurvival(run, n).name, ok: null, victim: null }; // 判定は R.survive（「進む」）で
      else run.ev = {};
    }
  };

  // 「アイテムの？」：戦闘用アイテムと小瓶から、重ならないように n 個
  function drawItems(d, n) {
    const ks = Object.keys(d.items).filter((k) => !d.items[k].hidden).concat(Object.keys(d.vials));
    for (let i = ks.length - 1; i > 0; i--) { const j = Math.floor(BL.rng() * (i + 1)); [ks[i], ks[j]] = [ks[j], ks[i]]; }
    return ks.slice(0, n);
  }
  // 「シールの？」：各枠 labelPct% でラベル（"L:キー"）、残りはまだ持っていない種族のテラリウム（"T:種族"）。重ならない。
  // 片方が尽きたらもう片方で埋める
  function drawStickers(run, n) {
    const d = run.data, m = d.balance.mystery, out = [];
    for (let i = 0; i < n; i++) {
      const wantLabel = BL.rng() * 100 < m.labelPct;
      const lab = () => { const k = drawLabel(d, m.labelTier, out); return k && "L:" + k; }, ter = () => terrCands(run, 1, out)[0];
      const k = wantLabel ? lab() || ter() : ter() || lab();
      if (k) out.push(k);
    }
    // まだテラリウムに出会っていない人は、最初の「シールの？」に必ず1つ混ぜる（ランの中の案内に届くように。docs/spec/tutorial.md §4、2026-11-13 遼）
    if (run.firstTerr && !out.some((k) => k.startsWith("T:"))) { const t = terrCands(run, 1, out)[0]; if (t) out[out.length - 1] = t; }
    run.firstTerr = false;
    return out;
  }
  // まだ持っていない種族のテラリウムを n 個まで（taken にあるものは避ける）
  function terrCands(run, n, taken) {
    const ts = Object.keys(run.data.terrariums).filter((t) => !run.terrs.some((x) => x.t === t) && !taken.includes("T:" + t));
    for (let i = ts.length - 1; i > 0; i--) { const j = Math.floor(BL.rng() * (i + 1)); [ts[i], ts[j]] = [ts[j], ts[i]]; }
    return ts.slice(0, n).map((t) => "T:" + t);
  }
  // ティアを重みで決め、そのティアのラベルから1枚（taken にあるものは避ける。無ければ false）
  // shop：商店の時だけ、商店にしか出ないラベル（d.shopOnlyLabels）も候補に入れる
  function drawLabel(d, tierW, taken, shop) {
    const tier = Number(pickW(tierW)), ks = Object.keys(d.labels).filter((k) => d.labels[k] === tier && !taken.includes("L:" + k) && (shop || !d.shopOnlyLabels.includes(k)));
    return ks.length ? ks[Math.floor(BL.rng() * ks.length)] : false;
  }

  /* ---------- テラリウム・ラベル・小瓶（docs/spec/items.md §2・§3） ---------- */
  // 片方を持っていてもう片方を手に入れたら、貼る画面（実験机）を自動で出す（pasteDue。画面側が見て消す）
  // ラベルはカードにも貼れるので、テラリウムが無くても台紙にラベルがあれば出す（2026-11-24 遼）
  const due = (run) => { if (run.sheet.length) run.pasteDue = true; };
  R.gainLabel = (run, k) => { run.sheet.push(k); due(run); };
  R.gainTerr = (run, t) => { run.terrs.push({ t, label: null }); due(run); };
  // 台紙のラベル k をテラリウム i、またはデッキのカード1枚に貼る（カードは2026-11-24 遼：テラリウムに貼らなかったラベルにも使い道を残す余白）。
  // 貼ったらはがせない。上から貼り直せるが、前のラベルは台紙に戻らず消える（2026-11-26 遼）。1つに1つ、ランが終わると消える
  R.paste = function (run, i, k) {
    const tr = run.terrs[i], at = run.sheet.indexOf(k);
    if (!tr || at < 0) return false;
    run.sheet.splice(at, 1); tr.label = k; return true;
  };
  R.stick = function (run, sp, k) {
    const at = run.sheet.indexOf(k);
    if (!run.deck.includes(sp) || at < 0) return false;
    run.sheet.splice(at, 1); sp.label = k; return true;
  };
  // 戦闘に渡す：種族 → 貼ってあるラベルの並び
  // 画面・ログでの呼び名。"L:キー"＝ラベル、"T:種族"＝テラリウム、ほかは戦闘用・実験用アイテム
  R.itemName = function (d, k) {
    if (k.startsWith("L:")) { k = k.slice(2); return "ラベル「" + (k === "atk" ? "攻撃+1" : k === "hp" ? "体力+1" : d.effects[k].jp) + "」"; }
    if (k.startsWith("T:")) return `テラリウム（${d.tribes[k.slice(2)]}）`;
    if (k.startsWith("C:")) return d.cards[k.slice(2)].n;
    return (d.items[k] || d.vials[k]).n;
  };
  R.labelMap = (run) => { const m = {}; run.terrs.forEach((x) => { if (x.label) (m[x.t] = m[x.t] || []).push(x.label); }); return m; };
  // 小瓶をデッキの1枚に使う（ランの間ずっと。強化回数に数えるかは未決のため数えない）
  // to：遺伝子注射の受け継ぐ側（sp が元で、消える）
  R.useVial = function (run, at, sp, to) {
    const v = run.data.vials[run.vials[at]];
    if (!v || !run.deck.includes(sp)) return false;
    let moved, grown;
    if (v.inherit) {
      if (!run.deck.includes(to) || !R.canInherit(run.data, sp, to)) return false;
      moved = R.passFx(run.data, sp, to); to.fx.push(...moved); to.inh = true; lose(run, sp, "遺伝子注射"); grown = poisonEvo(run.data, to, moved);
    } else if (v.copy) run.deck.splice(run.deck.indexOf(sp) + 1, 0, Object.assign({}, sp, { fx: (sp.fx || []).slice(), adapted: false, clone: true, label: null })); // 複製は特殊適応の持ち帰りに数えない
    else sp[v.stat]++;
    run.records.push({ kind: "vial", node: run.nodeIdx, vial: run.vials[at], target: sp.id, to: to && to.id, moved, grown });
    run.vials.splice(at, 1); return true;
  };

  /* ---------- 商店（地図後半のマス。2026-11-13 遼） ---------- */
  R.openShop = function (run) {
    const d = run.data, sh = d.balance.shop, stock = [], taken = [];
    for (let i = 0; i < sh.labels; i++) {
      const k = drawLabel(d, sh.labelTier, taken, true); if (!k) continue;
      taken.push("L:" + k); stock.push({ kind: "label", k, price: sh.labelPrice[d.labels[k]] });
    }
    const ts = Object.keys(d.terrariums).filter((t) => !run.terrs.some((x) => x.t === t));
    if (ts.length) stock.push({ kind: "terr", k: ts[Math.floor(BL.rng() * ts.length)], price: sh.terrarium });
    Object.keys(d.vials).forEach((k) => stock.push({ kind: "vial", k, price: sh.vial[k] }));
    const its = Object.keys(d.items).filter((k) => !d.items[k].hidden); stock.push({ kind: "item", k: its[Math.floor(BL.rng() * its.length)], price: sh.item });
    run.phase = "shop"; run.ev = { stock, bought: [] };
  };
  // ピックのマス（地図の一番前。2026-11-23 遼）：コインをもらい、カードを slots 枚並べた店を開く（商店と同じ phase・買い方）。
  // 1枚ごとにレア度を odds で決め、そのレア度からまだ並べていないカードを1枚（尽きたら、どのレア度からでも）
  R.openPick = function (run) {
    const d = run.data, pk = d.balance.pick, stock = [];
    run.coins += pk.coins;
    const ids = Object.keys(d.cards).filter((id) => !d.cards[id].noDraw), fresh = (id) => !stock.some((e) => e.k === id);
    for (let i = 0; i < pk.slots; i++) {
      const rar = pickW(pk.odds), a = ids.filter((id) => fresh(id) && d.cards[id].rar === rar), b = a.length ? a : ids.filter(fresh);
      if (b.length) stock.push(R.cardStock(d, b[Math.floor(BL.rng() * b.length)]));
    }
    run.phase = "shop"; run.ev = { stock, bought: [], pick: true };
  };
  // 店に並べるカード1枚（値段はレア度で決まる。あとで商店にカードを並べる時もこれを使う）
  R.cardStock = (d, id) => ({ kind: "card", k: id, price: d.balance.shop.cardPrice[d.cards[id].rar] });
  // 買えない理由（買えるなら ""）
  R.cantBuy = function (run, e) {
    if (e.sold) return "売り切れ";
    if (run.coins < e.price) return "銀貨が足りない";
    if (e.kind === "item" && !run.items.includes(null)) return "持ち物がいっぱい";
    if (e.kind === "vial" && run.vials.length >= run.data.balance.vialMax) return "実験用がいっぱい";
    return "";
  };
  R.buy = function (run, i) {
    const e = run.phase === "shop" && run.ev.stock[i];
    if (!e || R.cantBuy(run, e)) return false;
    run.coins -= e.price; e.sold = true; run.ev.bought.push(e.kind === "label" ? "L:" + e.k : e.kind === "terr" ? "T:" + e.k : e.kind === "card" ? "C:" + e.k : e.k);
    if (e.kind === "card") run.deck.push(R.spec(e.k)); // 買ったカードはそのランだけ（所持には増えない）
    else if (e.kind === "label") R.gainLabel(run, e.k);
    else if (e.kind === "terr") R.gainTerr(run, e.k);
    else if (e.kind === "vial") run.vials.push(e.k);
    else R.addItem(run, e.k);
    return true;
  };
  // 「？」マスのアイテムを1つもらう。枠が埋まっているときは slot の1つを手放して入れ替える（手放したものは消える）
  R.takeItem = function (run, id, slot) {
    const ev = run.ev;
    if (run.phase !== "item" || ev.got || !ev.cands.includes(id)) return false;
    if (id.startsWith("L:")) R.gainLabel(run, id.slice(2)); // ラベルは台紙へ（持ち物の枠は使わない）
    else if (id.startsWith("T:")) R.gainTerr(run, id.slice(2));
    else if (run.data.vials[id]) { if (run.vials.length >= run.data.balance.vialMax) return false; run.vials.push(id); } // ponytail: 小瓶がいっぱいなら取れない。入れ替えが要るなら戦闘用と同じ形に
    else if (!R.addItem(run, id)) {
      if (!(slot >= 0 && slot < run.items.length)) return false;
      ev.dropped = run.items[slot]; run.items[slot] = id;
    }
    ev.got = id; R.leave(run); return true;
  };

  // 個体を失う（ラン終了まで。所持カードには影響しない）
  function lose(run, sp, why) { run.deck.splice(run.deck.indexOf(sp), 1); run.lost.push({ sp, node: run.nodeIdx, why }); }

  // 非戦闘マスを終えて記録し、次のマスへ。「使わない」「立ち去る」もこれ
  R.leave = function (run) {
    if (!R.EVENT.includes(run.phase)) return;
    run.records.push(Object.assign({ kind: run.phase, node: run.nodeIdx }, run.ev));
    run.ev = null;
    R.advance(run);
  };

  /* ---------- 選択圧（V1.51 §5） ---------- */
  function pickW(w) { // 重みつきで1つ選ぶ（{ 名前: 重み }）
    let r = BL.rng() * Object.values(w).reduce((a, b) => a + b, 0);
    for (const k in w) { r -= w[k]; if (r < 0) return k; }
  }
  // コスト削減は1回の訪問で1回、1個体につきラン中1回、コスト0は不可（BCI仮決め 2026-11-06）
  R.canAdapt = function (run, sp) {
    if (sp.ups >= run.data.balance.selectionFail.length) return false;
    if (run.ev && run.ev.stat === "cost") return !sp.cost && R.stats(run.data, sp).cost > 0 && !run.ev.tries.length;
    return true;
  };
  // 1回の強化。最初に選んだ個体だけを続けて強化できる。失敗するとその個体を失う
  R.adapt = function (run, sp) {
    const ev = run.ev, b = run.data.balance;
    if (run.phase !== "selection" || ev.lost || (ev.target && ev.target !== sp) || !run.deck.includes(sp) || !R.canAdapt(run, sp)) return { ok: false };
    ev.target = sp;
    const fail = ev.stat === "cost" ? b.costFail : b.selectionFail[sp.ups];
    if (BL.rng() * 100 < fail) { ev.tries.push("失敗"); ev.lost = true; lose(run, sp, "選択圧"); }
    else { sp[ev.stat]++; sp.ups++; ev.tries.push("成功"); }
    return { ok: true };
  };

  /* ---------- 生存圧（V1.51 §8）：入った時に候補を決め、「進む」で判定し、外せばランダムに1枚失う ---------- */
  // 条件を満たして群れを救った個体。役割の種類数の条件は全員で満たすので、全員が候補
  R.saviors = function (data, deck, cond) {
    const st = deck.map((sp) => R.stats(data, sp));
    if (cond.roles && new Set(st.map((x) => x.role)).size >= cond.roles) return deck.slice();
    return deck.filter((sp, i) => { const x = st[i]; return (cond.tribes || []).includes(x.t) ||
      (cond.minAtk !== undefined && x.atk >= cond.minAtk) || (cond.minHp !== undefined && x.hp >= cond.minHp); });
  };
  R.survives = (data, deck, cond) => R.saviors(data, deck, cond).length > 0;
  function pickSurvival(run, n) { const list = run.data.events.survival[n.label]; return list[Math.floor(BL.rng() * list.length)]; }
  R.survive = function (run) {
    const ev = run.ev;
    if (run.phase !== "survival" || ev.ok !== null) return { ok: false };
    const e = run.data.events.survival[R.node(run).label].find((x) => x.name === ev.name);
    const sv = R.saviors(run.data, run.deck, e.cond);
    ev.ok = sv.length > 0;
    // 何がいたから助かったかを文に出す（学ぶ手がかり）。複数いればランダムに1体（2026-11-10 遼）
    if (ev.ok) ev.hero = sv[Math.floor(BL.rng() * sv.length)];
    if (!ev.ok && run.deck.length) { ev.victim = run.deck[Math.floor(BL.rng() * run.deck.length)]; lose(run, ev.victim, "生存圧"); }
    return { ok: true };
  };

  /* ---------- 継承（V1.51 §6） ---------- */
  // 元のシンボルが全部、受け継ぐ側と重なる組み合わせは選べない（1つでも重ならなければ選べる。2026-11-13 遼）。不変を持つ個体はシンボルを得られない
  const newFx = (data, from, to) => { const b = R.stats(data, to).fx; return R.stats(data, from).fx.filter((k) => !b.includes(k)); };
  R.canInherit = function (data, from, to) {
    if (from === to || from.inh || to.inh || R.stats(data, to).fx.includes("immutable")) return false;
    return !R.stats(data, from).fx.length || newFx(data, from, to).length > 0;
  };
  // 受け継ぐシンボル：受け継ぐ側がまだ持っていないものを全部（2026-11-25 遼。2026-11-13 の「ランダムに1つ」を置き換え）
  R.passFx = newFx;
  // 毒を受け継いだイモムシはドクガに変わる（2026-11-13 BCI）。毒は印字になるので受け継いだ分から外す。変わったらその先のIDを返す
  function poisonEvo(data, to, moved) {
    const evo = data.cards[to.id].poisonEvo;
    if (!evo || to.noAdapt || !moved.includes("poison")) return null;
    to.id = evo; to.adapted = true; to.fx = to.fx.filter((k) => k !== "poison");
    return evo;
  }
  // 特殊適応を断る（2026-11-13 遼）：変わった個体を元に戻し、そのランではもう聞かない。毒で変わったなら毒も返す。
  R.declineAdapt = function (data, sp, rec, grave) { // オオカミ→アルファは戦闘の中で聞く（BL.battle.answerAdapt）
    const to = sp.id, from = Object.keys(data.cards).find((id) => [data.cards[id].sacEvo, data.cards[id].killEvo, data.cards[id].poisonEvo].includes(to));
    if (!from) return;
    if (data.cards[from].poisonEvo === to) sp.fx.push("poison");
    sp.id = from; sp.adapted = false; sp.noAdapt = true;
    if (rec) rec.grown = null;
    if (grave && grave.lastIndexOf(to) >= 0) grave[grave.lastIndexOf(to)] = from; // 生け贄のクローバー：墓地も元の姿に戻す（変わった姿で墓地へ行くため）
  };
  R.inherit = function (run, from, to) {
    if (run.phase !== "inherit" || !run.deck.includes(from) || !run.deck.includes(to) || !R.canInherit(run.data, from, to)) return { ok: false };
    const moved = R.passFx(run.data, from, to);
    to.fx.push(...moved); to.inh = true;
    lose(run, from, "継承");
    const was = to.id, grown = poisonEvo(run.data, to, moved);
    run.ev = { from: from.id, to: was, moved, grown };
    R.leave(run);
    return { ok: true, grown };
  };

  /* ---------- 淘汰（V1.51 §7）。取り除いた後の文を見せるため、マスを出るのは R.leave ---------- */
  R.cull = function (run, sp) {
    if (run.phase !== "cull" || run.ev.removed || !run.deck.includes(sp)) return { ok: false };
    lose(run, sp, "淘汰");
    run.ev.removed = sp.id; // 画面が run.ev を持ち続けるため、差し替えずに書き足す
    return { ok: true };
  };

  function finish(run, outcome) { run.phase = "done"; run.outcome = outcome; run.endedAt = new Date(); }

  // ランの途中で諦める。パックは負けと同じくもらえる（2026-11-09 遼）
  R.giveUp = (run) => finish(run, "諦めた");

  R.advance = function (run) {
    run.nodeIdx++;
    if (run.nodeIdx >= run.board.rows.length) finish(run, "完走");
    else run.phase = "map";
  };

  R.verdict = (r) => (r.win === true ? "勝利" : r.win === false ? "敗北" : "引き分け");

  R.recordBattle = function (run, s) {
    if (!s.result) return;
    const n = R.node(run);
    run.records.push({ kind: "battle", node: run.nodeIdx, type: n.type, enc: s.encounter,
      verdict: R.verdict(s.result), reason: s.result.reason, turns: s.turn,
      dealt: s.dealt, taken: s.taken, pLife: s.pLife, eLife: s.eLife, cut: s.cut, lines: (s.log || []).map((l) => l.text) }); // lines：戦闘の全ログ（不具合を追うため）
    run.battle = null;
    if (s.result.win) run.coins += run.data.balance.coins[n.type] || 0;
    if (s.result.win === false) finish(run, "敗退");
    // 中ボスに勝つと報酬の3択（アンコモンだけから。BCI仮決め、alpha.md §7）
    else if (s.result.win && n.type === "midboss") { run.phase = "cardget"; run.reward = true; run.cands = R.draw3(run.data, "U"); }
    else R.advance(run); // 引き分けは敗退にせず先へ進める（BCI仮置き、alpha.md §4。ログに引き分けとターン数を残す）
  };

  /* ---------- ログ ---------- */
  function fnv(str) { // データ識別用の短い指紋。書き換えたデータで遊んだ記録かを見分ける
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(16).padStart(8, "0");
  }
  const p2 = (n) => String(n).padStart(2, "0");
  const stamp = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`;

  const HINT = { cost: "コスト", tribe: "種族", fx: "シンボル", role: "役割" };
  R.HINT = HINT;
  R.log = function (run) {
    const d = run.data, b = d.balance, nm = (id) => `${d.cards[id].n}(${id})`, itemName = (k) => R.itemName(d, k);
    const names = (a) => a.map(nm).join("、");
    const spName = (sp) => { // 個体：名前(ID)[攻+1 体+1 コスト-1 +飛翔 継承済み]
      const t = [sp.atk && `攻+${sp.atk}`, sp.hp && `体+${sp.hp}`, sp.cost && `コスト-${sp.cost}`, ...sp.fx.map((k) => "+" + d.effects[k].jp), sp.inh && "継承済み"].filter(Boolean);
      return nm(sp.id) + (t.length ? `[${t.join(" ")}]` : "");
    };
    const sel = d.events.selection;
    const L = [];
    L.push(`版：${BL.version}`, `日時：${stamp(run.startedAt)}`, `データ識別：${fnv(JSON.stringify(d))}`);
    if (run.debug) L.push("デバッグモード：オン");
    if (run.line) L.push("地図：一本道（検証用）");
    if (run.packs) L.push(`報酬：${run.packs.map((k) => R.PACK[k]).join("・")}`);
    L.push(`バランス：gaugeHalf=${b.gaugeHalf} handStart=${b.handStart} draw=${b.draw} maxTurns=${b.maxTurns} bring=${b.bring} pick.coins=${b.pick.coins} naturalResource.rarePct=${b.naturalResource.rarePct}`);
    L.push(`持ち込み：${names(run.bring)}`);
    // 地図と通った道（道ごとの遊ばれ方を比べるため。2026-11-10 遼）
    const { rows, cross } = run.board;
    const ic = (n) => (n.type === "survival" ? n.label : R.label(n)) + (n.bonus ? "*" : "");
    L.push("地図（下から。／は道1／道2／道3、[1-2]は道1と道2の橋、*は2回目の継承）：" + rows.map((row, i) => (cross[i] ? cross[i].map(([a, b]) => `[${a + 1}-${b + 1}]`).join("") + " " : "") + row.map(ic).join("／")).join(" > "));
    rows.forEach((row, i) => {
      const went = run.route[i] !== undefined, n = row.length === 1 ? row[0] : went && row[run.route[i]];
      const rs = run.records.filter((x) => x.node === i), head = `マス${i + 1}` + (n ? `（${row.length > 1 ? `道${run.route[i] + 1}・` : ""}${R.label(n)}）` : "");
      if (!rs.length) L.push(`${head}：未到達`);
      rs.forEach((r) => {
      if (r.kind === "reward") L.push(`${head}：報酬の候補：${names(r.cands)}`, `${head}：報酬で選んだもの：${nm(r.chosen)}`);
      else if (r.kind === "selection") L.push(`${head}：${sel[r.stat].name}　` + (r.target ? `対象：${nm(r.target.id)}　${r.tries.join("→")}` + (r.lost ? "（喪失）" : "") : "強化しなかった"));
      else if (r.kind === "survival") L.push(`${head}：${r.name}　` + (r.ok ? "成功" : r.victim ? `失敗　喪失：${nm(r.victim.id)}` : "失敗（失うカードなし）"));
      else if (r.kind === "inherit") L.push(`${head}：` + (r.from ? `${nm(r.from)} → ${nm(r.to)}　移ったシンボル：${r.moved.map((k) => d.effects[k].jp).join("・") || "なし"}` + (r.grown ? `（${nm(r.grown)}に変わった）` : "") : "使わない"));
      else if (r.kind === "item") L.push(`${head}：候補：${r.cands.map(itemName).join("・")}　` + (r.got ? `もらった：${itemName(r.got)}` + (r.dropped ? `（手放した：${itemName(r.dropped)}）` : "") : "もらわなかった"));
      else if (r.kind === "shop" && r.pick) L.push(`${head}：候補：${r.stock.map((e) => nm(e.k)).join("、")}`, `${head}：買った：${r.bought.map((k) => nm(k.slice(2))).join("、") || "なし"}`);
      else if (r.kind === "shop") L.push(`${head}：商店　買った：${r.bought.map(itemName).join("・") || "なし"}`);
      else if (r.kind === "vial") L.push(`${head}：${d.vials[r.vial].n}を${nm(r.target)}に使った` + (r.to ? `（${nm(r.to)}へ継承）` : "") + (r.grown ? `（${nm(r.grown)}に変わった）` : ""));
      else if (r.kind === "cull") L.push(`${head}：` + (r.removed ? `取り除いた：${nm(r.removed)}` : "使わない"));
      else if (r.kind === "cardget") L.push(`${head}：ヒント：${HINT[r.hint]}　引き直し：${r.rerolled}回`, `${head}：候補：${names(r.cands)}`, `${head}：選んだもの：${nm(r.chosen)}`);
      else L.push(`${head}：${d.encounters[r.enc].name}（${r.enc}）`,
        `　結果：${r.verdict}　理由：${r.reason}`,
        `　ターン数：${r.turns}　与ダメージ：${r.dealt}　被ダメージ：${r.taken}　自分生命：${r.pLife}　敵生命：${r.eLife}`,
        ...(r.cut ? [`　切り上げ：${r.cut.turn}ターン目に提案　${r.cut.took ? "受けた" : "断った"}`] : []),
        ...(r.lines || []).map((t) => "　｜" + t));
      });
    });
    if (run.battle) L.push(`マス${run.nodeIdx + 1}：戦闘中（ここで止まった）`, ...(run.battle.log || []).map((l) => "　｜" + l.text));
    if (run.phase === "done") {
      const lost = run.records.filter((x) => x.kind === "battle").pop();
      L.push(`結果：${run.outcome}` + (run.outcome === "敗退" ? `（マス${lost.node + 1}）` : run.outcome === "諦めた" ? `（マス${run.nodeIdx + 1}）` : ""));
      const sec = Math.round((run.endedAt - run.startedAt) / 1000);
      L.push(`所要時間：${Math.floor(sec / 60)}:${p2(sec % 60)}`);
    } else L.push("結果：途中");
    if (run.cardLost) L.push(`カードロスト：${names(run.cardLost) || "なし"}`);
    if (run.drop) L.push(`完走のドロップで連れて帰った：${run.data.cards[run.drop].n}(${run.drop})`);
    L.push(`最終デッキ（${run.deck.length}枚）：${run.deck.map(spName).join("、")}`);
    L.push(`失ったカード：${run.lost.map((x) => `${spName(x.sp)}（マス${x.node + 1} ${x.why}）`).join("、") || "なし"}`);
    return L.join("\n");
  };
})(globalThis.BL = globalThis.BL || {});
