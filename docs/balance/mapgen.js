// ベーシックランの地図を作る手順の見本（BCIの仕様案、2026-11-10 遼承認の決まり）。BCEが app へ移すときの元。
// 使い方：node docs/balance/mapgen.js        （1000枚作って決まりを確かめ、1枚を図で見せる）
//         node docs/balance/sim.js routes    （道ごとに試算し、難しさがどれだけずれるかを見る）
// 決まり（docs/spec/map.md）：①戦闘・⑧中ボス・⑮大ボスは固定。前半②〜⑦と後半⑨〜⑭は、それぞれの袋を道ごとに別々に並べる。
//   「体験の約束」を守る並びだけを使う：同じ見た目のマスを続けない（選択圧と生存圧はどちらも「圧」として同じ見た目に数える）、
//   選択圧と前半の戦闘はカード獲得の後、継承は⑨〜⑪、淘汰は⑫〜⑭。
//   橋は、隣り合う2本の道で「そこまでに通った中身」が同じになる切れ目にだけ、確率でかける（どの道を通っても中身の数が同じになるように）。
//   運が良ければ前半の1本だけ選択圧が継承に変わる。
const CFG = {
  lanes: 3,
  bridge: 0.5, // かけられる切れ目の、隣り合う道の組ごとに橋がかかる確率
  bonusInherit: 0.33, // 前半に2回目の継承が出る地図の割合
  first: { type: "battle", encounter: "act1_1" },
  mid: { type: "midboss", encounter: "act1_mid" },
  boss: { type: "boss", encounter: "act1_boss" },
  pre: [{ type: "battle", encounter: "act1_2" }, { type: "cardget" }, { type: "cardget" }, { type: "cardget" }, { type: "itemget" }, { type: "selection" }, { type: "survival", label: "天候" }],
  post: [{ type: "inherit" }, { type: "shop" }, { type: "battle", encounter: "A_late" }, { type: "selection" }, { type: "survival", label: "生き物" }, { type: "cull" }],
};
const FIGHT = ["battle", "midboss", "boss"];
const look = (n) => (FIGHT.includes(n.type) ? "fight" : n.type === "selection" || n.type === "survival" ? "圧" : n.type); // 見た目の種類
const key = (n) => n.type + (n.label || "") + (n.encounter || "");
const repeats = (l) => l.some((n, i) => i && look(n) === look(l[i - 1]));
const idx = (l, t) => l.findIndex((n) => n.type === t);

function shuffle(a, rnd) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// 半分（6マス）の道1本：約束を守る並びが出るまで切り直す。前後は戦闘系のマス（①・⑧・⑮）
function lane(bag, post, rnd) {
  for (;;) {
    const l = shuffle(bag, rnd);
    if (FIGHT.includes(l[0].type) || FIGHT.includes(l[l.length - 1].type) || repeats(l)) continue;
    if (post ? idx(l, "inherit") > 2 || idx(l, "cull") < 3 : idx(l, "selection") < idx(l, "cardget") || idx(l, "battle") < idx(l, "cardget")) continue;
    return l;
  }
}

// 半分を作る。lanes[道][マス]、bridges[i] = i+1マス目の後にかかる橋の組 [左の道, 右の道]
function half(bag, post, rnd) {
  const lanes = Array.from({ length: CFG.lanes }, () => lane(bag, post, rnd));
  const sofar = (l, i) => l.slice(0, i).map(key).sort().join();
  const bridges = [];
  for (let i = 1; i < bag.length; i++) {
    const bs = [];
    for (let a = 0; a + 1 < CFG.lanes; a++) {
      const A = lanes[a], B = lanes[a + 1];
      if (sofar(A, i) !== sofar(B, i) || look(A[i - 1]) === look(B[i]) || look(B[i - 1]) === look(A[i])) continue;
      if (rnd() < CFG.bridge) bs.push([a, a + 1]);
    }
    bridges.push(bs);
  }
  return { lanes, bridges };
}

function generate(rnd = Math.random) {
  for (;;) {
    const pre = half(CFG.pre, false, rnd), post = half(CFG.post, true, rnd);
    if (rnd() < CFG.bonusInherit) {
      const k = Math.floor(rnd() * CFG.lanes), l = pre.lanes[k].slice();
      l[idx(l, "selection")] = { type: "inherit", bonus: true };
      if (!repeats(l)) pre.lanes[k] = l;
    }
    const m = { pre, post };
    if (paths(m).every((p) => !check(p))) return m; // 橋を渡った道も含め、全部の道が約束を守る地図だけを使う
  }
}

// 半分の中で通れる道をすべて並べる（橋は切れ目でだけ渡れる）
function halfPaths(h) {
  const out = [];
  const walk = (lane, i, acc) => {
    const next = acc.concat([h.lanes[lane][i]]);
    if (i === h.bridges.length) return out.push(next);
    const to = [lane];
    for (const [a, b] of h.bridges[i]) { if (a === lane) to.push(b); if (b === lane) to.push(a); }
    for (const t of to) walk(t, i + 1, next);
  };
  for (let k = 0; k < CFG.lanes; k++) walk(k, 0, []);
  return out;
}

function paths(m) {
  const res = [];
  for (const a of halfPaths(m.pre)) for (const b of halfPaths(m.post)) res.push([CFG.first, ...a, CFG.mid, ...b, CFG.boss]);
  return res;
}

const count = (p) => p.reduce((o, n) => ((o[key(n)] = (o[key(n)] || 0) + 1), o), {});

// 1本の道が決まりを守っているか。守っていなければ理由を返す
function check(p) {
  const M = CFG.pre.length + 1, N = M + CFG.post.length + 2; // エリートの位置（0から）と全マス数（2026-11-13 遼：前半7で16マス）
  if (p.length !== N) return N + "マスでない";
  if (p[0].type !== "battle" || p[M].type !== "midboss" || p[N - 1].type !== "boss") return "固定マスがずれた";
  if (repeats(p)) return "同じ見た目のマスが続く";
  const c = count(p), want = count([CFG.first, ...CFG.pre, CFG.mid, ...CFG.post, CFG.boss]);
  const bonus = p.some((n) => n.bonus);
  if (bonus) { want.selection--; want.inherit++; }
  for (const k of new Set([...Object.keys(c), ...Object.keys(want)])) if (c[k] !== want[k]) return "中身の数が違う：" + k;
  const inh = p.findIndex((n) => n.type === "inherit" && !n.bonus), cull = idx(p, "cull"), get = idx(p, "cardget");
  if (inh < M + 1 || inh > M + 3) return "継承がエリートの後の1〜3マス目にない";
  if (cull < M + 4 || cull > M + 6) return "淘汰がエリートの後の4〜6マス目にない";
  if (p.some((n, i) => n.type === "selection" && i < get)) return "カード獲得の前に選択圧";
  if (p.findIndex((n, i) => i > 0 && n.type === "battle") < get) return "カード獲得の前に前半の戦闘";
  if (bonus && (p.findIndex((n) => n.bonus) >= M || p.findIndex((n) => n.bonus) < get)) return "2回目の継承の置き場所";
  return null;
}

const ICON = { battle: "戦", cardget: "獲", itemget: "ア", shop: "商", selection: "選", inherit: "継", cull: "淘", midboss: "中", boss: "大" };
const icon = (n) => (n.type === "survival" ? (n.label === "天候" ? "天" : "生") : ICON[n.type]) + (n.bonus ? "*" : "");

// 下から上へ進む図（遼の確認用）。橋は「その段の後で隣の道へ渡れる」印
function draw(m) {
  const rows = [];
  const addHalf = (h) => h.lanes[0].forEach((_, i) => {
    const bs = h.bridges[i] || [];
    rows.push("   " + h.lanes.map((l) => icon(l[i]).padEnd(3, "　")).join("  ") + (bs.length ? "  ← 橋 " + bs.map(([a, b]) => `${a + 1}━${b + 1}`).join(" ") : ""));
  });
  rows.push("        " + icon(CFG.first));
  addHalf(m.pre);
  rows.push("        " + icon(CFG.mid));
  addHalf(m.post);
  rows.push("        " + icon(CFG.boss));
  return rows.reverse().join("\n");
}

module.exports = { CFG, generate, paths, check, draw };

if (require.main === module) {
  let seed = 7; // 同じ条件なら毎回同じ結果（sim.js と同じ作り）
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const N = 1000, bad = {}, np = [];
  let first, bonus = 0, distinct = 0;
  const ids = (h) => new Set(h.lanes.map((l) => l.map(icon).join(""))).size;
  for (let k = 0; k < N; k++) {
    const m = generate(rnd);
    first = first || m;
    const ps = paths(m);
    np.push(ps.length);
    if (ps.some((p) => p.some((n) => n.bonus))) bonus++;
    if (ids(m.pre) === CFG.lanes && ids(m.post) === CFG.lanes) distinct++;
    for (const p of ps) { const r = check(p); if (r) bad[r] = (bad[r] || 0) + 1; }
  }
  np.sort((a, b) => a - b);
  console.log(`地図${N}枚：決まり違反 ${Object.keys(bad).length ? JSON.stringify(bad) : "0件"}`);
  console.log(`通れる道の数（1枚あたり）：最少${np[0]}・中央${np[N >> 1]}・最多${np[N - 1]}`);
  console.log(`前半・後半とも3本の並びが全部違う地図：${Math.round((100 * distinct) / N)}%`);
  console.log(`2回目の継承が出た地図：${Math.round((100 * bonus) / N)}%`);
  console.log("\n例（下から上へ。1〜3は道の番号、*は2回目の継承）\n" + draw(first));
}
