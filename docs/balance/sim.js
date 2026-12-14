// 敵の出現表の強さを測る試算。測り方の説明は同じフォルダの README.md
// 使い方：node docs/balance/sim.js            （app/data の出現表＋下の試し案を全部測る）
//         node docs/balance/sim.js M1 X4     （名前の一部で絞る）
//         node docs/balance/sim.js run       （15マスを通しで進め、マスごとの到達率と、戦闘ごとの難しさの物差し（倍率）を出す）
//         node docs/balance/sim.js routes    （mapgen.js の地図の道ごとに通しで進め、道によって難しさがどれだけずれるかを出す）
// app のルール（app/src/rules/battle.js）とデータをそのまま読むので、ルールや数値を変えると結果も変わる
const BL = require("../../app/test/load.js");
const B = BL.battle;
const base = BL.data;

// 試し案：ここで組んで測り、良ければ app/data/enemies.js へ移す
const trials = {
};

const data = { ...base, encounters: { ...base.encounters, ...trials } };
const N = 2000;        // 1つの出現表につき戦う回数
const DECK = Number(process.env.DECK) || 8; // 自動プレイのデッキ枚数（大ボス時の典型。alpha.md §4）。DECK=6 node … で変えられる
const IDLE_TURNS = 5;  // 放置圧を測るターン数

// 乱数を固定し、同じ条件なら毎回同じ数字が出るようにする
function seeded(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// 自動プレイのデッキ：0コストの草・菌（自然発生で湧く）を除いたベーシックから無作為
const POOL = Object.keys(data.cards).filter((id) => data.cards[id].cost > 0 && !data.cards[id].noDraw); // パック・報酬に出ないカード（ボスのドロップ・特殊適応・敵だけ）は自動プレイのデッキに入れない
const val = (id) => data.cards[id].atk + data.cards[id].hp;

// 自動プレイヤー：出せる中で一番重いカードを、場の価値の低い味方を生け贄にして、敵の攻撃が強いレーンの正面へ出す
function botTurn(s) {
  for (let guard = 0; guard < 10; guard++) {
    const field = s.pf.map((u, i) => (u ? { u, i } : null)).filter(Boolean);
    const empt = s.pf.map((u, i) => (u ? -1 : i)).filter((i) => i >= 0);
    let best = null;
    s.hand.forEach((h, hi) => {
      const id = typeof h === "string" ? h : h.id; // 手札は個体（{id,…}）のこともある
      const c = data.cards[id];
      if (c.cost > field.length || (c.cost === 0 && !empt.length)) return;
      const sacs = field.slice().sort((a, b) => val(a.u.id) - val(b.u.id)).slice(0, c.cost);
      const gain = val(id) - sacs.reduce((t, x) => t + val(x.u.id), 0);
      if (gain <= 0 && c.cost > 0) return;
      if (!best || c.cost > best.cost || (c.cost === best.cost && gain > best.gain)) best = { hi, cost: c.cost, gain, sacs };
    });
    if (!best) return;
    const lanes = empt.concat(best.sacs.map((x) => x.i));
    const threat = (i) => (s.ef[i] ? B.atkOf(s, s.ef[i]) + 1 : 0);
    lanes.sort((a, b) => threat(b) - threat(a));
    if (!B.summon(s, best.hi, best.sacs.map((x) => x.i), lanes[0]).ok) return;
  }
}

function pick(n) { const out = []; while (out.length < n) out.push(POOL[Math.floor(BL.rng() * POOL.length)]); return out; }

function measure(enc) {
  BL.rng = seeded(1);
  // 放置圧：何も出さず、自然発生は効果なしの草だけにして、IDLE_TURNS ターンで受けるダメージの平均
  const b = data.balance;
  const idleData = { ...data, balance: { ...b, maxTurns: IDLE_TURNS, gaugeHalf: 999, naturalResource: { ...b.naturalResource, rarePct: 0 } } };
  let idle = 0;
  for (let k = 0; k < 200; k++) { const s = B.create(idleData, [], enc); while (s.phase !== "over") B.endTurn(s); idle += s.taken; }

  let win = 0, lose = 0, turns = 0;
  for (let k = 0; k < N; k++) {
    const s = B.create(data, pick(DECK), enc);
    while (s.phase !== "over") { botTurn(s); B.endTurn(s); }
    if (s.result.win === true) { win++; turns += s.turn; } else if (s.result.win === false) lose++;
  }
  const units = Object.values(data.encounters[enc].schedule).flat();
  return { name: data.encounters[enc].name, hp: units.reduce((t, id) => t + data.cards[id].hp, 0),
    idle: (idle / 200).toFixed(1), win: Math.round(100 * win / N), lose: Math.round(100 * lose / N),
    draw: 100 - Math.round(100 * win / N) - Math.round(100 * lose / N), turns: win ? (turns / win).toFixed(1) : "-" };
}

// 敵の圧：敵1体ごとの（攻撃＋体力）を出るターンで割って足す。早く・強く・多く出るほど大きい（README.md「物差し」）
function pressure(enc) { const s = data.encounters[enc].schedule; let p = 0; for (const t in s) p += s[t].reduce((a, id) => a + val(id), 0) / Number(t); return p; }

// ラン通し：自動プレイヤーで15マスを最初から最後まで進め、どのマスで敗退するかを数える
// 持ち込みは無作為5枚、カード獲得は「攻撃＋体力」が最大のもの、選択圧は安全な1回だけ、継承・淘汰は使わない
// 地図は毎回 app の R.genMap が作り、道は進めるマスから無作為に選ぶ。path を渡すとその1本の道だけを通る（routes 用）
// 戦闘ごとに、その時点のデッキ1枚あたりの（攻撃＋体力）と、敵の圧との倍率（難しさの物差し）も出す
function runThrough(N = 2000, quiet = false, path = null) {
  BL.rng = seeded(1);
  const R = BL.run, L = 15, reach = new Array(L + 1).fill(0), at = {};
  for (let k = 0; k < N; k++) {
    const run = R.create(data);
    if (path) run.board = { rows: path.map((n) => [n]), cross: {} };
    R.setBring(run, pick(data.balance.bring));
    while (run.phase !== "done") {
      if (run.phase === "map") { reach[run.nodeIdx]++; { const nx = R.next(run); R.go(run, nx[Math.floor(BL.rng() * nx.length)]); } }
      if (run.battle) {
        const s = run.battle, e = R.node(run).encounter, a = (at[e] = at[e] || { n: 0, cards: 0, pow: 0, win: 0 });
        a.n++; a.cards += run.deck.length;
        a.pow += run.deck.reduce((t, sp) => { const c = R.stats(data, sp); return t + c.atk + c.hp; }, 0);
        while (s.phase !== "over") { botTurn(s); B.endTurn(s); }
        if (s.result.win === true) a.win++;
        R.recordBattle(run, s);
      }
      else if (run.phase === "cardget") R.pick(run, run.cands.slice().sort((x, y) => val(y) - val(x))[0]);
      else if (run.phase === "selection") { const sp = run.deck.find((x) => x.ups === 0); if (sp) R.adapt(run, sp); R.leave(run); }
      else if (R.EVENT.includes(run.phase)) R.leave(run);
    }
    if (run.outcome === "完走") reach[L]++;
  }
  const ratio = (e) => { const a = at[e]; return a && pressure(e) / (a.pow / a.cards); };
  if (quiet) return ratio;
  console.log("| マス | 到達率 |\n|---|---|");
  reach.forEach((r, i) => console.log(`| ${i < L ? i + 1 : "完走"} | ${Math.round(100 * r / N)}% |`));
  console.log("\n| 戦闘 | 回数 | デッキ枚数 | 1枚あたり(攻+体) | 敵の圧 | 倍率 | その場の勝率 |\n|---|---|---|---|---|---|---|");
  Object.keys(at).forEach((e) => {
    const a = at[e], per = a.pow / a.cards;
    console.log(`| ${e} | ${a.n} | ${(a.cards / a.n).toFixed(1)} | ${per.toFixed(2)} | ${pressure(e).toFixed(1)} | ${ratio(e).toFixed(2)} | ${Math.round(100 * a.win / a.n)}% |`);
  });
}

if (process.argv[2] === "run") { runThrough(); process.exit(0); }

if (process.argv[2] === "routes") {
  const G = require(process.env.MAPGEN || "./mapgen.js"), rnd = seeded(3), rows = { 4: [], 8: [], 11: [], 15: [] }, label = (i) => ({ 4: "前半の戦闘", 8: "⑧中ボス", 11: "後半の戦闘", 15: "⑮大ボス" })[i];
  const ICON = (n) => ({ battle: "戦", cardget: "獲", selection: "選", inherit: "継", cull: "淘", midboss: "中", boss: "大", survival: n.label === "天候" ? "天" : "生" })[n.type];
  const seen = new Set();
  for (let k = 0; seen.size < 40 && k < 400; k++) {
    const ps = G.paths(G.generate(rnd)), p = ps[Math.floor(rnd() * ps.length)], id = p.map(ICON).join("");
    if (seen.has(id)) continue;
    seen.add(id);
    const ratio = runThrough(500, true, p);
    rows[4].push(ratio("act1_2")); rows[8].push(ratio("act1_mid")); rows[11].push(ratio("A_late")); rows[15].push(ratio("act1_boss"));
  }
  console.log(`違う並びの道 ${seen.size} 本を、それぞれ500回ずつ自動プレイ。倍率＝敵の圧÷その時の1枚あたり(攻+体)（大きいほど難しい）`);
  console.log("| 戦闘 | 最小 | 中央 | 最大 |\n|---|---|---|---|");
  for (const i of [4, 8, 11, 15]) { const a = rows[i].filter((x) => x).sort((x, y) => x - y); console.log(`| ${label(i)} | ${a[0].toFixed(2)} | ${a[a.length >> 1].toFixed(2)} | ${a[a.length - 1].toFixed(2)} |`); }
  process.exit(0);
}

const filter = process.argv.slice(2);
console.log(`| 出現表 | 総体力 | 敵の圧 | 放置圧(${IDLE_TURNS}T) | 勝率 | 負け | 引分 | 勝ち時ターン |`);
console.log("|---|---|---|---|---|---|---|---|");
for (const enc of Object.keys(data.encounters)) {
  if (filter.length && !filter.some((f) => enc.includes(f))) continue;
  const r = measure(enc);
  console.log(`| ${enc} ${r.name} | ${r.hp} | ${pressure(enc).toFixed(1)} | ${r.idle} | ${r.win}% | ${r.lose}% | ${r.draw}% | ${r.turns} |`);
}
