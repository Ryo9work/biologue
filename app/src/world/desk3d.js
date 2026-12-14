(function (BL) {
  // 実験机の3Dの物（docs/spec/product-3d.md §9.1・§9.2）：戦闘用の道具（戦闘の机と同じ仮の形）と、コインの山。
  // 画面（desk.js）は机に貼ったまま押す場所として使い、枠と絵は world.css で消す。画面が描き直されるたびに置き直す
  const W = THREE, world = BL.world, { build, layerPt, coinStacks, zoomAt, mPerPx, scene } = world.kit;
  const app = document.getElementById("app");
  const group = new W.Group(); group.visible = false; scene.add(group);
  const rnd = (a) => (Math.random() * 2 - 1) * a; // 見た目のずらしだけ。ルールの乱数（BL.rng）は使わない
  let props = [], jit = [], coins = null;
  const isDesk = () => document.body.dataset.world === "desk";

  function sync() {
    if (!isDesk()) return;
    const run = world.nav && world.nav.run, desk = app.querySelector(".desk"); if (!run || !desk) return;
    // 戦闘用の道具：置き場の下に寝かせる（開いている間はずらし方を変えない）
    desk.querySelectorAll(".tools .itemrow:not(.vialcase) .itemslot").forEach((el, i) => {
      const id = run.items[i] || null, had = props[i];
      if (!had || had.id !== id) {
        if (had) group.remove(had.obj);
        props[i] = id ? { id, obj: build(id, null, el.offsetWidth * mPerPx() * 1.05) } : null;
        if (id) { props[i].obj.rotation.y = jit[i]; group.add(props[i].obj); }
      }
      if (props[i]) props[i].obj.position.copy(layerPt(el));
    });
    // コイン：「×n」の札の左に、その枚数の山。札か山を押すと寄って数えられる
    const tag = desk.querySelector(".deskfoot .coin");
    if (tag) {
      const n = run.coins;
      if (!coins || coins.userData.coins !== n) { if (coins) group.remove(coins); coins = coinStacks(n); group.add(coins); }
      coins.position.copy(layerPt(tag, -tag.offsetWidth / 2 - 30, -24)); // 山の手前の縁が画面の下で切れないよう少し奥へ
      tag.onclick = () => zoomAt(coins.position);
    }
    world.wake();
  }

  let queued = false;
  new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; sync(); }); } })
    .observe(app, { childList: true, subtree: true });
  addEventListener("resize", () => requestAnimationFrame(() => requestAnimationFrame(sync)));
  const mode0 = world.mode;
  world.mode = (m) => {
    mode0(m); group.visible = m === "desk";
    if (m === "desk") { group.clear(); props = []; coins = null; jit = [0, 1, 2].map(() => -0.5 + rnd(0.6)); requestAnimationFrame(sync); }
  };
})(globalThis.BL = globalThis.BL || {});
