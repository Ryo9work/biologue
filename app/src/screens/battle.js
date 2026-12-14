(function (BL) {
  BL.screens = BL.screens || {};

  const el = BL.screens.el;

  BL.screens.battle = function (root, nav) {
    const s = nav.run.battle; // BL.run.enter が作った戦闘（デッキ＝ランのデッキ）
    const data = s.data, R = BL.battle; // チュートリアルは生命ゲージの大きさと敵が違う data を持つ
    let sel = { hand: -1, sac: [] };
    let msg = ""; // 召喚に失敗した時の案内
    let busy = false, holding = false; // 演出の再生中は操作を受け付けない
    let up = false; // スマホ：手札の枠をタップして上げている間（docs/spec/battle-screen.md）
    const items = nav.run.items || []; // 戦闘用アイテム（ランの持ち物。枠は固定で、使った枠が空く）。チュートリアルは決まった3つ（screens/tutorial.js）
    let item = -1; // 押して選んでいるアイテムの枠の番号（対象を押すと使う）
    let grab = null; // ピンセットでつまんだ1体 { owner, row, lane }（次に行き先を押す）
    const itemOf = () => item >= 0 && data.items[items[item]];
    // 今アイテムで押せるマスか。row：f＝盤／q＝予告列
    function canTarget(owner, row, lane, has) {
      const it = itemOf(); if (!it) return false;
      if (it.target === "move") return grab ? grab.owner === owner && grab.row === row && grab.lane !== lane : has && (row === "f" || owner === "e");
      if (it.target === "bug") return row === "f" && has && owner === "e" && data.cards[s.ef[lane].id].t === "昆虫";
      if (items[item] === "meat") return row === "f" && has && owner === "p" && s.pf[lane].dmg > 0; // ウサギ肉：傷ついた味方だけ
      return row === "f" && has && (owner === "p" || it.target === "any");
    }

    // u：盤面の写し（R.view）の1体
    function cardEl(u, cls, own) {
      const d = BL.screens.cardEl(data, u.id, cls, { clone: u.sp && u.sp.clone, atk: u.atk, hp: u.hp, lab: own ? BL.screens.labOf(u.id, u.sp) : null,
        hidden: u.hidden, poison: u.poison, metaCount: u.metaCount, fx: u.sp && u.sp.fx, marks: BL.screens.spMarks(data, u.sp) });
      d.dataset.uid = u.uid;
      return d;
    }

    function laneRow(side, own) {
      const row = el("div", own ? "row pl" : "row");
      const summonMode = sel.hand >= 0;
      const cost = summonMode ? R.costOf(s, s.hand[sel.hand]) : 0;
      for (let i = 0; i < 5; i++) {
        const slot = el("div", "slot");
        const ready = own && summonMode && R.sacPaid(s, sel.sac) >= cost;
        if (side[i]) slot.appendChild(cardEl(side[i], own && sel.sac.includes(i) ? "sac" : "", own));
        if (ready && (!side[i] || sel.sac.includes(i))) slot.classList.add("target");
        const owner = own ? "p" : "e";
        if (canTarget(owner, "f", i, !!side[i])) slot.classList.add("target");
        if (grab && grab.owner === owner && grab.row === "f" && grab.lane === i) slot.classList.add("grab");
        slot.onclick = () => (item >= 0 ? clickTarget(owner, "f", i) : own && clickField(i));
        row.appendChild(slot);
      }
      return row;
    }

    function clickHand(idx) {
      if (s.phase !== "main" || busy) return;
      sel = sel.hand === idx ? { hand: -1, sac: [] } : { hand: idx, sac: [] };
      item = -1; grab = null; msg = ""; render();
    }
    // アイテム：押して選ぶ（もう一度押すとやめる）→ 光ったマスを押して使う → その枠が空く（ほかの枠は動かない）
    function clickItem(k) {
      if (s.phase !== "main" || busy) return;
      if (k === "jar") { act(() => { if (R.breakJar(s)) BL.sfx.play("summon"); }); return; } // 中身の入った瓶：割って手札へ
      item = item === k ? -1 : k; grab = null; sel = { hand: -1, sac: [] }; msg = "";
      const id = item >= 0 && items[item];
      if (id === "jar") { if (s.grave.e.length) return pickGrave(); msg = "相手の墓地にまだカードがありません"; item = -1; }
      if (id === "shovel" && !s.grave.p.length) { msg = "自分の墓地にまだカードがありません"; item = -1; }
      if (id === "soup" && s.pLife >= data.balance.gaugeHalf) { msg = "生命が減っていないので、まだ使えません"; item = -1; }
      if (id === "meat" && s.pLife >= data.balance.gaugeHalf && !s.pf.some((u) => u && u.dmg > 0)) { msg = "回復できる相手がいません"; item = -1; }
      if (item >= 0 && data.items[id].target === "self") return use(); // シャベル・生命のスープは押すだけで使う
      render();
    }
    function clickTarget(owner, row, lane) {
      if (busy) return;
      const it = itemOf(), has = row === "f" ? !!fieldOf(owner)[lane] : R.forecast(s).plan[lane];
      if (!canTarget(owner, row, lane, has)) { // 光っていない所：ピンセットならつまみ直し、それ以外は案内だけ
        if (grab && it.target === "move" && grab.owner === owner && grab.row === row && grab.lane === lane) grab = null;
        else msg = `${it.n}：光っているマスを${BL.screens.tap()}してください`;
        return render();
      }
      if (it.target === "move" && !grab) { grab = { owner, row, lane }; msg = ""; return render(); }
      use(it.target === "move" ? Object.assign(grab, { to: lane }) : { owner, lane });
    }
    function use(t) {
      const k = item, id = items[k];
      act(() => {
        if (R.useItem(s, id, t)) { if (id === "jar") s.jarSlot = k; items[k] = null; item = -1; grab = null; msg = ""; BL.sfx.play(id === "scissors" ? "hit" : "summon"); }
        else msg = `${data.items[id].n}は使えませんでした`;
      });
    }
    const fieldOf = (owner) => (owner === "p" ? s.pf : s.ef);
    // 標本瓶：相手の墓地から1枚を選ぶ（自分の墓地はシャベル。2026-11-13 遼）
    function pickGrave() {
      const m = el("div", "modal"), box = el("div", "box");
      box.appendChild(el("h2", "", "標本瓶に入れる1枚を選ぶ（相手の墓地）"));
      const row = el("div", "gravelist"); box.appendChild(row);
      s.grave.e.forEach((id, i) => { const c = BL.screens.cardEl(data, id); c.onclick = () => { m.remove(); use({ grave: i }); }; row.appendChild(c); });
      const b = el("button", "", "やめる"); b.onclick = () => { m.remove(); item = -1; render(); };
      box.appendChild(el("div", "btnrow")).appendChild(b);
      m.appendChild(box); root.appendChild(m);
    }
    function clickField(i) {
      if (s.phase !== "main" || sel.hand < 0 || busy) return;
      const cost = R.costOf(s, s.hand[sel.hand]);
      // 生け贄がそろった後に生け贄のレーンを押したら、そこへ召喚する
      const summonHere = !s.pf[i] || (R.sacPaid(s, sel.sac) >= cost && sel.sac.includes(i));
      if (!summonHere) { // 自分のユニット：生け贄の選択/解除
        if (cost === 0) return;
        const k = sel.sac.indexOf(i);
        if (k >= 0) sel.sac.splice(k, 1); else if (R.sacPaid(s, sel.sac) < cost) sel.sac.push(i);
        render(); return;
      }
      const h = sel.hand, sac = sel.sac;
      act(() => {
        const r = R.summon(s, h, sac, i);
        if (r.ok) { sel = { hand: -1, sac: [] }; gainMeat(r.meat); BL.sfx.play("summon"); } else msg = r.error;
      });
    }
    // ウサギ肉は空いた枠へ（中身の入った標本瓶の枠は使わない）。いっぱいなら手に入らない（BCE仮置き）
    function gainMeat(n) {
      for (let i = 0; i < n; i++) {
        const k = items.findIndex((x, j) => !x && !(s.jar && s.jarSlot === j));
        if (k < 0) { msg = "持ち物がいっぱいで、ウサギ肉は持てなかった"; return; }
        items[k] = "meat";
      }
    }
    function endTurn() {
      if (busy) return;
      sel = { hand: -1, sac: [] }; msg = "";
      act(() => R.endTurn(s));
    }

    // ルールを一瞬で進め、その途中（攻撃・撃破）を記録どおりに順に見せてから今の盤面を出す
    function act(fn) {
      s.anim = []; fn(); const evs = s.anim; s.anim = null; nav.logRun();
      replay(evs);
    }
    // 戦闘の途中で止めて聞いた特殊適応（オオカミ→アルファ）に答え、続きの演出を今の再生の後ろに足す（2026-11-13 遼）
    let playing = null;
    function answer(yes) {
      s.anim = []; R.answerAdapt(s, yes); const more = s.anim; s.anim = null; nav.logRun();
      playing.push(...more);
    }
    function replay(evs) {
      busy = true; playing = evs;
      (function next() {
        if (nav.run.phase === "done" || cut) return; // 演出の途中で諦めた・切り上げた
        if (root.querySelector(".modal")) return setTimeout(next, 200); // 確認や設定の窓が開いている間は止める（描き直しで窓が消えるため）
        // チュートリアルが説明のために演出を止める。攻撃の記録の盤面は「その攻撃の前」なので、止めた時は次の記録の盤面（直前の攻撃が当たった後）を1度だけ描く。
        // 出現の記録の盤面は「出た後」なので描かない（まだ出ていない敵が見えてしまう）
        if (nav.hold && nav.hold(evs[0])) { if (!holding) { holding = true; if (evs[0].k !== "spawn") render(evs[0].view); } return setTimeout(next, 150); }
        holding = false;
        const ev = evs.shift();
        if (!ev) { busy = false; if (s.result) nav.result(s); else render(); return; }
        render(ev.view);
        setTimeout(next, play(ev));
      })();
    }
    // 勝ちが見えたら切り上げるかを聞く（2026-11-09 遼。文言は確定）。断ったら、その戦闘ではもう聞かない
    // 聞くのはベルの後、自分の攻撃が終わって相手のターンに入る所（rules の afterMine の印）。窓が開いている間は演出が止まる（2026-11-25 遼）
    let asked = false, cut = false; s.wantOffer = true;
    // 「勝利する」を選んだ時の結果画面の一言（3つからランダム。2026-11-13 遼。旧：勝ちが見えたので切り上げた）。切り上げたかどうかは s.cut で記録に残る
    const CRUSH = ["相手を圧倒した！", "勝負あり！ 相手は退いていった", "完全勝利！ もう立ち向かってくる敵はいない"];
    function offerWin(ev) {
      if (asked) return;
      const w = ev.win;
      asked = true; s.wantOffer = false; s.cut = { turn: ev.view.turn, took: false }; // プレイログ用：何ターン目に聞いて、受けたか断ったか
      const m = el("div", "modal"), box = el("div", "box settings");
      box.append(el("p", "", "もう出てくる敵はいません。このまま戦えば勝てる見込みです。"), el("h2", "mid", "勝利を手にしますか？")); // 状況→問いの順（2026-11-09 遼）
      const yes = el("button", "primary", "勝利する"), no = el("button", "", "続ける");
      no.onclick = () => m.remove();
      yes.onclick = () => {
        m.remove(); busy = cut = true; s.ask = null; // 先に計算してあった相手のターンの続き（演出・特殊適応の問い）は捨てる
        // 試した終わりの状態をそのまま使う（記録のターン数・ダメージは実際に進めた場合と同じ）。敵の生命は一気に0へ
        const total = data.balance.gaugeHalf * 2;
        Object.assign(s, w, { eLife: 0, pLife: total, result: { win: true, reason: CRUSH[Math.floor(BL.rng() * CRUSH.length)] }, cut: { turn: s.cut.turn, took: true } });
        s.log.push({ text: "勝利を手にした（切り上げ）", cls: "turn" }); nav.logRun();
        requestAnimationFrame(() => {
          const g = root.querySelector(".gauge"); if (!g) return;
          g.querySelector(".e").style.height = "0%"; g.querySelector(".p").style.height = "100%";
          g.querySelector(".e span").textContent = "0"; g.querySelector(".p span").textContent = String(total);
        });
        BL.sfx.play("hit");
        setTimeout(() => nav.result(s), 900);
      };
      box.appendChild(el("div", "btnrow")).append(no, yes); m.appendChild(box); root.appendChild(m);
    }

    // 1つの記録を演出する。戻り値は次へ進むまでの時間（ms）。遼の希望で攻撃はゆっくり目
    function play(ev) {
      const q = (uid) => uid && root.querySelector(`.slot [data-uid="${uid}"]`);
      if (ev.k === "die") {
        const d = q(ev.u); if (d) d.classList.add("dying");
        BL.sfx.play("break"); return 700;
      }
      // 相手のターンに入ってすぐ窓が出ると唐突なので、盤面を見せて2秒おいてから聞く（2026-11-26 遼）。窓が開けば next が止まる
      if (ev.k === "offer") { if (asked) return 0; setTimeout(() => { if (nav.run.phase !== "done" && !cut) offerWin(ev); }, 2000); return 2100; }
      if (ev.k === "poison") { const d = q(ev.u); if (d) d.classList.add("hit"); BL.sfx.play("hit"); return 600; }
      if (ev.k === "spawn") { BL.sfx.play("summon"); return 600; }
      if (ev.k === "adapt") { nav.see([ev.id]); BL.screens.adapt(root, data, ev.id, ...(ev.uid ? [() => answer(false), () => answer(true)] : [() => BL.run.declineAdapt(data, ev.sp, null, s.grave.p)])); return 0; } // uid あり：戦闘を止めて聞いたオオカミ。なし：生け贄のクローバー // オオカミ→アルファ。窓を閉じるまで演出は止まる // 予告の敵が出たのを見せてから攻撃へ
      const a = q(ev.a), t = q(ev.t); if (!a) return 0;
      // 相手の方へ少し出て戻る。--s（画面の拡縮）で割って舞台の座標に直す
      const sc = parseFloat(getComputedStyle(document.getElementById("app")).getPropertyValue("--s")) || 1;
      const ra = a.getBoundingClientRect(), rt = t ? t.getBoundingClientRect() : null;
      const dx = rt ? (rt.left - ra.left) / sc : 0, dy = rt ? (rt.top - ra.top) / sc : (ev.owner === "p" ? -200 : 200);
      // 奇襲は狙った敵のすぐ手前まで飛ぶ。0.35だと斜めの相手でも正面を殴ったように見えた（2026-11-08 遼）
      const k = ev.far ? 0.8 : 0.35;
      a.style.setProperty("--dx", dx * k + "px"); a.style.setProperty("--dy", dy * k + "px");
      a.classList.add("lunge"); BL.sfx.play("attack");
      setTimeout(() => {
        if (t) t.classList.add("hit");
        BL.sfx.play(t ? "hit" : ev.owner === "p" ? "hit" : "hurt");
      }, 350);
      return 800;
    }

    // 墓地・山札の山：一番上のカード画像を薄く敷き、枚数と名前を重ねる。cls で置き場所を決める（style.css）
    function pile(name, n, topId, ids, cls) {
      const p = el("div", "pile " + cls);
      if (ids) { p.classList.add("open"); p.onclick = () => graveList(name, ids); }
      if (topId) { const img = el("img"); img.src = BL.screens.cardSrc(topId); img.alt = ""; img.onerror = () => img.remove(); p.appendChild(img); }
      p.append(el("b", "", String(n)), el("small", "", name));
      return p;
    }
    // 墓地の中身：倒れた順に横へ重ねて並べる。カーソルを乗せると他のカード同様に大きくなる
    function graveList(name, ids) {
      const m = el("div", "modal"), box = el("div", "box");
      box.appendChild(el("h2", "", `${name}（${ids.length}枚）`));
      const row = el("div", "gravelist"); box.appendChild(row);
      ids.forEach((id) => row.appendChild(BL.screens.cardEl(data, id)));
      if (!ids.length) row.appendChild(el("p", "sub", "まだ何もありません"));
      box.appendChild(el("div", "label", BL.screens.zoomHint()));
      const b = el("button", "primary", "閉じる"); b.onclick = () => m.remove();
      box.appendChild(el("div", "btnrow")).appendChild(b);
      m.onclick = (e) => { if (e.target === m) m.remove(); };
      m.appendChild(box); root.appendChild(m);
    }
    // 情報とログは置き場がないので、右上のボタンで開く（2026-11-11 ワイヤーに合わせて仮置き）
    function logView() {
      const m = el("div", "modal"), box = el("div", "box");
      const st = el("div", "panel");
      [["ターン", `${s.turn} / ${data.balance.maxTurns}`], ["累計 与ダメージ / 被ダメージ", s.dealt + " / " + s.taken], ["敵の残り出現", R.spawnsLeft(s)]]
        .forEach(([k, x]) => { const r = el("div", "stat-row"); r.append(el("span", "", k), el("b", "", String(x))); st.appendChild(r); });
      const lg = el("div", "logfull");
      s.log.forEach((l) => lg.appendChild(el("div", "l " + l.cls, l.text)));
      box.append(el("h2", "", data.encounters[s.encounter].name), st, el("h3", "", "戦闘ログ"), lg);
      const b = el("button", "primary", "閉じる"); b.onclick = () => m.remove();
      box.appendChild(el("div", "btnrow")).appendChild(b);
      m.onclick = (e) => { if (e.target === m) m.remove(); };
      m.appendChild(box); root.appendChild(m); lg.scrollTop = lg.scrollHeight;
    }
    function manual() {
      const m = el("div", "modal"), box = el("div", "box");
      box.append(el("h2", "", "効果の説明"), BL.screens.effectList(data));
      const b = el("button", "primary", "閉じる"); b.onclick = () => m.remove();
      box.appendChild(el("div", "btnrow")).appendChild(b);
      m.onclick = (e) => { if (e.target === m) m.remove(); };
      m.appendChild(box); root.appendChild(m);
    }

    // 配置は docs/spec/battle-screen.md（2026-11-12 遼確定。Figma 06 の 09c・09c'・09d）。座標は style.css の .bt
    // v：盤面の写し。省くと今の盤面（演出の再生中は記録した時点の盤面を渡す）
    function render(v) {
      v = v || R.view(s);
      nav.see(v.pf.concat(v.ef).map((u) => u && u.id).concat(v.fc.lanes));
      root.innerHTML = "";
      const bt = el("div", "bt"); root.appendChild(bt);
      // 机に置く物（盤・ゲージ・ベル・墓地・アイテム）は .mat にまとめる。3D版はこれを丸ごと机の上に寝かせる（docs/spec/product-3d.md §6.3）。
      // 手札・案内の文字・情報のボタンは画面に固定するので .bt の直下。2D版の .mat は .bt と同じ大きさで、見た目は変わらない
      const mat = el("div", "mat"); bt.appendChild(mat);

      // 左：敵レリック・生命ゲージ（上が敵、下が自分。押し引きなので合計は一定）・ベル・死亡トークン置き場・説明書（左下で見切れる）
      const left = el("div", "bt-left"); mat.appendChild(left);
      left.appendChild(el("div", "spot relic e", "敵\nテラリウム"));
      const total = data.balance.gaugeHalf * 2;
      const gb = el("div", "gbox"); left.appendChild(gb);
      gb.appendChild(el("div", "glabel", "敵の生命"));
      const g = el("div", "gauge"); gb.appendChild(g);
      const eb = el("div", "e"); eb.style.height = (v.eLife / total * 100) + "%"; eb.appendChild(el("span", "", String(v.eLife)));
      const pb = el("div", "p"); pb.style.height = (v.pLife / total * 100) + "%"; pb.appendChild(el("span", "", String(v.pLife)));
      g.append(eb, pb);
      gb.appendChild(el("div", "glabel", "自分の生命"));
      if (items[item] === "meat" && v.pLife < data.balance.gaugeHalf) { gb.classList.add("target"); gb.onclick = () => use({ life: true }); } // ウサギ肉は自分の生命にも使える
      const end = el("button", "bell", "攻撃して\nターン終了");
      end.onclick = endTurn; left.appendChild(end);
      left.appendChild(el("div", "spot dtoken", "死亡トークン\n置き場")); // ponytail: 中身は未決（遼に確認中）。場所だけ取る
      const man = el("button", "manual", "説明書"); man.onclick = manual; left.appendChild(man);

      // 中央：予告列（盤より小さく、各レーンの真上）・下向きの小三角・敵の盤・自分の盤
      const center = el("div", "bt-center"); mat.appendChild(center);
      const fc = el("div", "row fcrow"), fo = v.fc, next = fo.lanes;
      for (let i = 0; i < 5; i++) {
        const f = el("div", "fc");
        if (next[i]) { const img = el("img"); img.src = BL.screens.cardSrc(next[i]); img.alt = img.title = data.cards[next[i]].n; img.onerror = () => { f.prepend(img.alt); }; f.appendChild(img); }
        if (fo.wait[i]) f.appendChild(el("span", "waitn", `後ろに${fo.wait[i]}`));
        if (canTarget("e", "q", i, fo.plan[i])) f.classList.add("target");
        if (grab && grab.row === "q" && grab.lane === i) f.classList.add("grab");
        if (item >= 0) f.onclick = () => clickTarget("e", "q", i);
        fc.appendChild(f);
      }
      const tris = el("div", "tris"); for (let i = 0; i < 5; i++) tris.appendChild(el("i"));
      center.append(fc, tris, laneRow(v.ef, false), laneRow(v.pf, true)); // .row の順（予告・敵・自分）はチュートリアルが使う

      // 右の上の空き：情報（押すとログ）と案内。ワイヤーに無いので、墓地の列の上の空きに置く（BCE判断）
      const info = el("button", "info logbtn");
      info.append(el("b", "", data.encounters[s.encounter].name), el("span", "", `ターン ${v.turn} / ${data.balance.maxTurns}`), el("span", "", "情報・ログ"));
      info.onclick = logView; bt.appendChild(info);
      let p;
      if (item >= 0) {
        const it = data.items[items[item]];
        if (it.target === "move") p = grab ? `ピンセット：行き先のマスを${BL.screens.tap()}（同じ列の中だけ）` : `ピンセット：動かす1体を${BL.screens.tap()}（敵は盤か予告列、味方は盤）`; else
        p = `${it.n}：使う相手（${it.target === "any" ? "敵か味方" : it.target === "bug" ? "相手の盤の虫" : items[item] === "meat" ? "傷ついた味方か自分の生命" : "味方"}）を${BL.screens.tap()}。もう一度押すとやめる`; // 効果はアイテムの title（PCはカーソルで出る）
      } else if (sel.hand >= 0) {
        const c = data.cards[s.hand[sel.hand].id], cost = R.costOf(s, s.hand[sel.hand]);
        p = cost === 0 ? `${c.n}：空きレーンを${BL.screens.tap()}して召喚`
          : `${c.n}：生け贄を${cost}体${BL.screens.tap()}→緑のレーンに召喚（${R.sacPaid(s, sel.sac)}/${cost}）`;
      } else p = `手札を${BL.screens.tap()}して召喚。終わったらベル`;
      bt.appendChild(el("div", "prompt" + (msg ? " err" : ""), msg || p));

      // 盤の右：墓地2つ（盤とは広めに離す）・山札（下は画面外）。右端：アイテム（下から1→2→3）・自分レリック
      const ge = v.grave.e, gp = v.grave.p;
      mat.append(pile("相手の墓地", ge.length, ge[ge.length - 1], ge, "ge"), pile("自分の墓地", gp.length, gp[gp.length - 1], gp, "gp"), pile("山札", v.deck, null, null, "dk"));
      const itemBox = el("div", "items"); mat.appendChild(itemBox);
      itemBox.appendChild(el("div", "glabel", "アイテム"));
      for (let i = 3; i >= 1; i--) { // 1が一番下、手に入るたび上へ
        const full = s.jar && !items[i - 1] && s.jarSlot === i - 1; // 中身の入った標本瓶（使った枠にそのまま残す）
        const id = full ? "jar" : items[i - 1], d = data.items[id];
        const it = el(d ? "button" : "div", "itemslot" + (item === i - 1 ? " sel" : "") + (full ? " full" : "")); it.dataset.n = i; itemBox.appendChild(it);
        if (!d) continue;
        it.dataset.id = id; // 3D版が置く道具の形を選ぶのに使う（world/battle3d.js）
        it.title = full ? `標本瓶（${data.cards[s.jar].n}）：押すと割れて手札に加わる` : `${d.n}：${d.desc}`;
        it.onclick = () => clickItem(full ? "jar" : i - 1);
        if (full) { const c = el("img", "jarcard"); c.src = BL.screens.cardSrc(s.jar); c.alt = ""; it.appendChild(c); }
        const img = el("img"); img.src = `assets/items/${id}.png`; img.alt = ""; img.onerror = () => img.remove(); // 絵が来るまでは名前だけ
        it.append(img, el("span", "iname", d.n));
      }
      // 自分のテラリウム（レリック＝テラリウム。2026-11-13 遼）：貼ったラベルも小さく見せる。押すと名前と効果
      const tw = el("div", "spot relic p" + ((nav.run.terrs || []).length ? " has" : ""), (nav.run.terrs || []).length ? "" : "自分\nテラリウム"); mat.appendChild(tw);
      (nav.run.terrs || []).forEach((x) => {
        const b = el("div", "rterr"), img = el("img"); img.src = `assets/terrariums/terrarium_${data.terrariums[x.t]}.png`; img.alt = data.tribes[x.t]; b.appendChild(img);
        if (x.label) { const st = el("img", "sticker"); st.src = `assets/labels/${x.label}.png`; st.onerror = () => st.remove(); st.alt = ""; b.appendChild(st); }
        b.title = data.tribes[x.t] + "のテラリウム" + (x.label ? "：" + BL.screens.thingDesc(data, "L:" + x.label) : "（ラベルなし）");
        tw.appendChild(b);
      });

      // 手札：5枚とも同じ大きさで、角がわずかに重なる程度。上の辺はゆるい弧（左が古く右が新しい。7枚目からは詰める）。
      // PCは最初からほぼ全部見える。スマホはふだん上半分だけで、枠をタップすると盤と同じ大きさで上がり、後ろを暗くする。
      // 上げた状態でカードをタップすると選んで下ろす（盤のマスを押せるように）。外をタップでも下ろす。詳しく見るのは長押し
      if (up) { const sh = el("div", "shade"); sh.onclick = () => { up = false; render(); }; bt.appendChild(sh); }
      const fan = el("div", "fan" + (up ? " up" : "")); bt.appendChild(fan); // 名前は扇だった頃のまま（チュートリアルが .fan で探す）
      fan.style.setProperty("--n", Math.max(v.hand.length, 6));
      const mid = (v.hand.length - 1) / 2;
      v.hand.forEach((sp, idx) => {
        const c = BL.screens.spEl(data, sp, sel.hand === idx ? "sel" : ""); // 手札は強化後の値で
        const d = idx - mid;
        c.style.setProperty("--r", d * 2.5 + "deg"); c.style.setProperty("--y", d * d * 2.5 + "px");
        c.onclick = () => {
          if (s.phase !== "main" || busy) return;
          if (BL.phone && !up) { up = true; render(); return; }
          up = false; clickHand(idx);
        };
        fan.appendChild(c);
      });
      if (nav.onRender) nav.onRender(busy); // チュートリアルが覆いと案内を描き直す
    }
    // 最初のターンの出現（敵の奇襲など）も見せてから始める
    const first = s.anim || []; s.anim = null;
    replay(first);
    // ランの中の案内E：チュートリアルを済ませていない人が、初めてアイテムを持って戦う時（docs/spec/tutorial.md §4）
    if (!nav.quitTut && items.some(Boolean)) BL.screens.coach(root, nav, "item", [{ t: "右端のアイテムは、押してから対象を押すと使えます。\n1回使うとなくなります。", hl: () => root.querySelector(".items") }]);
  };
})(globalThis.BL = globalThis.BL || {});
