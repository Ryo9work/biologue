// ロードマップの表（docs/development-roadmap.md）を、Figmaの流れ図（01 Roadmap の 208:133）に合わせるためのコードを作る。
// 使い方：node docs/roadmap-sync.js  → 出力をそのまま Figma MCP の use_figma（fileKey gUZsXbWb8OvKxjAbhdLxCs）の code に渡す。
// Figmaで変わるもの：各作業の状態の記号・作業名・メモ、「現在進行中の内容」（🔵と⏸を担当ごとに）、時点の日時。
// 表にあってFigmaに無い作業は、その区分の最後に足す（矢印は足さない。区分の途中に入れたい時はBCIが手で直す）。
const fs = require("fs");
const path = require("path");

const md = fs.readFileSync(path.join(__dirname, "development-roadmap.md"), "utf8");
const tasks = [];
for (const line of md.split("\n")) {
  if (!/^\| [A-FT]\d+ \|/.test(line)) continue;
  const [id, title, owners, s, , note] = line.split("|").slice(1, 7).map((c) => c.trim());
  if (!["✅", "🔵", "⬜", "⏸"].some((k) => s.startsWith(k))) throw new Error(id + " の状態が読めない：" + s);
  tasks.push({ id, title, owners: owners.split("・"), s, note });
}
if (!tasks.length) throw new Error("表が読めない（書式が変わった？）");

const d = new Date();
const p2 = (n) => String(n).padStart(2, "0");
const stamp = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())} 時点`;

// 以下が Figma 側で動くコード
const figmaCode = `
const TASKS = ${JSON.stringify(tasks)};
const STAMP = ${JSON.stringify(stamp)};
const root = await figma.getNodeByIdAsync("208:133");
const all = root.findAll(() => true);
const byName = (n) => all.find((x) => x.name === n);
async function setText(t, s) {
  await figma.loadFontAsync(t.fontName);
  t.characters = s;
}
const noteProto = all.find((x) => x.type === "TEXT" && x.parent.name === "body" && x.parent.children.indexOf(x) === 1);
const out = [];

for (const t of TASKS) {
  let box = byName("task " + t.id);
  if (!box) {
    const phase = byName("phase " + t.id[0]);
    const sibs = phase.children.filter((c) => c.name.startsWith("task "));
    const last = sibs[sibs.length - 1];
    box = last.clone();
    phase.insertChild(phase.children.indexOf(last) + 1, box);
    box.name = "task " + t.id;
    const owners = box.findChild((c) => c.name === "owners");
    owners.children.forEach((c) => c.remove());
    for (const o of t.owners) {
      const chip = all.find((x) => x.name === "chip " + o && x.parent.name === "owners");
      if (chip) owners.appendChild(chip.clone());
    }
    out.push("足した：" + t.id);
  }
  const [icon, body] = [box.children[0], box.findChild((c) => c.name === "body")];
  if (icon.characters !== t.s) { await setText(icon, t.s); out.push(t.id + " → " + t.s); }
  await setText(body.children[0], t.id + " " + t.title);
  let note = body.children[1];
  if (t.note && !note) { note = noteProto.clone(); body.appendChild(note); }
  if (note) {
    if (t.note) { note.visible = true; await setText(note, t.note); } else note.visible = false;
  }
}

// 現在進行中の内容：🔵と⏸を担当ごとに
const now = byName("now 現在進行中の内容");
await setText(now.children[1], STAMP);
await setText(now.children[2], "docs/development-roadmap.md の表から、🔵進行中と⏸待ちの作業を担当ごとに並べた。");
for (const row of now.children.filter((c) => c.name.startsWith("now row"))) {
  const who = row.children[0].name.replace("chip ", "");
  const mine = TASKS.filter((t) => (t.s === "🔵" || t.s === "⏸") && t.owners.includes(who));
  await setText(row.children[1], mine.length ? mine.map((t) => t.s + " " + t.id + " " + t.title + (t.note ? "（" + t.note + "）" : "")).join("\\n") : "表に載っている作業はなし");
}
return out.length ? out.join("\\n") : "変更なし（文字だけ上書き）";
`;
process.stdout.write(figmaCode);
