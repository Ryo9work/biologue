(function (BL) {
  BL.screens = BL.screens || {};
  BL.screens.title = function (root, nav) {
    root.innerHTML = '<div class="center"><h1>BIOLOGUE</h1><p class="edition"></p><button class="primary" id="start">はじめる</button></div><div class="ver"></div>';
    // 配った版が一目で分かるように、タイトルとタブに版を出す（2026-11-07 遼）
    root.querySelector(".edition").textContent = `αテスト版　v${BL.version}`;
    document.title = `BIOLOGUE α v${BL.version}`;
    root.querySelector(".ver").textContent = "v" + BL.version;
    root.querySelector("#start").onclick = nav.home;
  };
})(globalThis.BL = globalThis.BL || {});
