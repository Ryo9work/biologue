// ブラウザと同じ順で data → rules → validate を読み込み、BL を返す
const path = require("node:path");
const root = path.join(__dirname, "..");
for (const f of ["src/version.js", "data/balance.js", "data/cards.js", "data/enemies.js", "data/map.js", "data/events.js", "data/items.js", "src/rules/battle.js", "src/rules/run.js", "src/rules/tutorial.js", "src/validate.js"]) {
  require(path.join(root, f));
}
module.exports = globalThis.BL;
