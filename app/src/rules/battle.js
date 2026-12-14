(function (BL) {
  // 乱数は必ずここ経由。テストでは BL.rng を差し替えて結果を固定する
  if (!BL.rng) BL.rng = Math.random;
  const rint = (n) => Math.floor(BL.rng() * n);

  const LANES = 5;
  const B = {};
  BL.battle = B;

  /* ---------- 状態と基本の取得 ---------- */
  function card(s, u) { return s.data.cards[u.id]; }
  // u.sp：ランの個体（強化値・継承で得たシンボル）。敵と自然発生は持たない
  // s.labels：テラリウムに貼ったラベル（種族 → キーの並び。ランが渡す）。自分の側のその種族のカード全部に効く
  // ラベルの数：テラリウム（種族全体）と、カード1枚に貼ったもの（u.sp.label。2026-11-24 遼）。同じラベルが両方にあれば2つ分
  const lab = (s, u, k) => u.owner !== "p" ? 0 : (!!s.labels && (s.labels[card(s, u).t] || []).includes(k) ? 1 : 0) + (u.sp && u.sp.label === k ? 1 : 0);
  function hasFx(s, u, k) { return !!u && (card(s, u).fx.includes(k) || (u.sp && u.sp.fx || []).includes(k) || lab(s, u, k) > 0); }
  const bonus = (s, u, k) => ((u.sp && u.sp[k]) || 0) + lab(s, u, k);
  function isPlant(s, u) { return !!u && card(s, u).t === "草"; }
  function fieldOf(s, owner) { return owner === "p" ? s.pf : s.ef; }
  function nm(s, u) { return card(s, u).n; }
  const kind = (s, u) => card(s, u).kin || u.id; // アルファはオオカミ、こぐまはヒグマの仲間として数える（2026-11-13 BCI）
  function log(s, text, cls) { s.log.push({ text, cls: cls || "" }); }
  // 演出用の記録：画面が s.anim を配列にしている時だけ、その時点の盤面と一緒に残す。
  // ルールは一瞬で決着し、画面がこれを順に再生する（テストでは何もしない）
  function anim(s, ev) { if (s.anim) s.anim.push(Object.assign(ev, { view: B.view(s) })); }
  function emptyLanes(side) { const a = []; for (let i = 0; i < LANES; i++) if (!side[i]) a.push(i); return a; }

  function newUnit(s, id, owner, sp) {
    return { uid: s.uid++, id, owner, sp, dmg: 0, hpUp: 0, huntBonus: 0, metaCount: 0,
             hidden: false, alertUsed: false, acted: false, poison: 0, atkUp: 0, kills: 0 }; // atkUp：餌などでその戦闘中だけ上がった攻撃力
  }

  function maxHp(s, u) {
    let h = card(s, u).hp + bonus(s, u, "hp") + u.hpUp; // hpUp：自然の恵み・腐土の贈り物（その戦闘中の最大体力+1。BCI仮決め）
    const f = fieldOf(s, u.owner); const i = f.indexOf(u);
    if (i >= 0) {
      const nb = [f[i - 1], f[i + 1]].filter(Boolean);
      // 共生：隣の植物1体につき自分+1、植物は隣の共生1体につき+1（BCI仮決め 2026-11-06）
      if (hasFx(s, u, "symbiosis")) h += nb.filter((x) => isPlant(s, x)).length;
      if (isPlant(s, u)) h += nb.filter((x) => hasFx(s, x, "symbiosis")).length;
    }
    return h;
  }
  function curHp(s, u) { return maxHp(s, u) - u.dmg; }
  function atkOf(s, u) {
    let a = card(s, u).atk + bonus(s, u, "atk") + u.huntBonus + u.atkUp;
    const f = fieldOf(s, u.owner), i = f.indexOf(u);
    if (hasFx(s, u, "swarm")) a += f.filter((x) => x && x !== u && kind(s, x) === kind(s, u)).length;
    if (i >= 0) if (card(s, u).t === "獣") a += [f[i - 1], f[i + 1]].filter((x) => x && hasFx(s, x, "lead")).length; // 統率：両隣の獣族の攻撃+1
    return a;
  }
  function isDead(s, u) { return curHp(s, u) <= 0; }

  /* ---------- 生命ゲージ（押し引き） ---------- */
  function dealBody(s, byOwner, dmg) {
    if (dmg <= 0) return;
    const total = s.data.balance.gaugeHalf * 2;
    if (byOwner === "p") { s.eLife = Math.max(0, s.eLife - dmg); s.pLife = Math.min(total, s.pLife + dmg); s.dealt += dmg; }
    else { s.pLife = Math.max(0, s.pLife - dmg); s.eLife = Math.min(total, s.eLife + dmg); s.taken += dmg; }
  }

  /* ---------- 死亡処理 ---------- */
  // 腐土の贈り物：残っている味方1体の体力+1（1体ごとに1回）
  function humusgift(s, u) {
    const mine = fieldOf(s, u.owner).filter(Boolean);
    if (!mine.length) return;
    const t = mine[rint(mine.length)]; t.hpUp++;
    log(s, `　└ 腐土の贈り物：${nm(s, t)} の体力+1`, "fx");
  }

  // 同時に倒れたものは全部場から外してから、倒れた時の効果を出す（倒れる仲間には配らない。2026-11-07 遼）
  function removeDead(s, side, killer) {
    const dead = [];
    for (let i = 0; i < LANES; i++) {
      const u = side[i];
      if (u && isDead(s, u)) {
        anim(s, { k: "die", u: u.uid });
        side[i] = null; s.grave[u.owner].push(u.id); dead.push(u);
        log(s, `☠ ${nm(s, u)}（${u.owner === "p" ? "自" : "敵"}）が倒れた`, u.owner === "p" ? "pl" : "en");
      }
    }
    for (const u of dead) {
      if (hasFx(s, u, "humusgift")) humusgift(s, u);
      if (hasFx(s, u, "wrath")) { // 母の怒り：残っているクマの仲間（ヒグマ・こぐま）の攻撃+2（その戦闘の間）
        const bears = side.filter((x) => x && kind(s, x) === kind(s, u));
        bears.forEach((x) => { x.atkUp += 2; });
        if (bears.length) log(s, `　└ 母の怒り：${bears.map((x) => nm(s, x)).join("・")} の攻撃力+2`, "fx");
      }
      if (hasFx(s, u, "blessing") && killer && killer.byUnit && !isDead(s, killer.byUnit)) {
        killer.byUnit.hpUp++;
        log(s, `　└ 自然の恵み：${nm(s, killer.byUnit)} の体力+1`, "fx");
      }
    }
  }

  // 毒：当たった瞬間に付ける。だから毒持ちがこの戦闘で倒れても付く（2026-11-12 遼）。毒持ちを殴った側にも付く
  function poisonTouch(s, u, target) {
    if (hasFx(s, u, "poison")) { target.poison++; log(s, `　└ 毒：${nm(s, target)} に毒（${target.poison}）`, "fx"); }
    if (hasFx(s, target, "poison")) { u.poison++; log(s, `　└ 毒：${nm(s, u)} に毒（${u.poison}）`, "fx"); }
  }

  /* ---------- 登場時・自然発生・変態 ---------- */
  function onEnter(s, u) {
    if (hasFx(s, u, "ambush")) {
      const foes = fieldOf(s, u.owner === "p" ? "e" : "p").filter(Boolean);
      if (foes.length) {
        const t = foes[s.script ? 0 : rint(foes.length)]; // 台本（チュートリアル）では左端を狙う
        anim(s, { k: "attack", a: u.uid, t: t.uid, owner: u.owner, far: true }); t.dmg += 1;
        log(s, `⚡ 奇襲：${nm(s, u)} が ${nm(s, t)} に1ダメージ`, "fx");
        poisonTouch(s, u, t); // 奇襲も「当たった」ので毒をやり取りする（2026-11-13 遼）
        removeDead(s, fieldOf(s, t.owner), { byUnit: u });
      } else { anim(s, { k: "attack", a: u.uid, t: null, owner: u.owner }); dealBody(s, u.owner, 1); log(s, `⚡ 奇襲：${nm(s, u)} が本体に1ダメージ`, "fx"); }
    }
  }

  function naturalResource(s) {
    const nr = s.data.balance.naturalResource;
    const empt = emptyLanes(s.pf);
    if (!empt.length) { log(s, "自然発生：空きマスがないため出現なし", "muted"); return; }
    let id, lane;
    const fixed = s.script && s.script.spawn[s.turn]; // 台本：[レーン, カードID]
    if (fixed) [lane, id] = fixed;
    else {
      if (s.turn === 1) id = nr.firstTurn;
      else if (BL.rng() * 100 < nr.rarePct) id = nr.rare[rint(nr.rare.length)];
      else id = nr.common[rint(nr.common.length)];
      lane = empt[rint(empt.length)];
    }
    const u = newUnit(s, id, "p"); s.pf[lane] = u;
    log(s, `🌱 自然発生：${s.data.cards[id].n} がレーン${lane + 1}に出現`, "fx");
    onEnter(s, u);
  }

  function metamorph(s, owner) {
    const f = fieldOf(s, owner);
    for (let i = 0; i < LANES; i++) {
      const u = f[i];
      if (u && hasFx(s, u, "metamorph")) {
        if (s.turn === 1) continue; // 戦闘開始から場にいる幼体は、1ターン目は幼体のまま（倒すなら今。0.3.112まで即変態していた。2026-11-24 遼）
        u.metaCount++;
        if (u.metaCount === 1 && !card(s, u).evo) { // 変わる先のないカードが継承した変態：攻撃力・体力+1だけ（その戦闘の間。2026-11-13 遼）
          u.atkUp++; u.hpUp++; log(s, `🦋 変態：${nm(s, u)} の攻撃力・体力+1`, "fx");
        } else if (u.metaCount >= 1 && card(s, u).evo) {
          const evo = card(s, u).evo;
          const nu = newUnit(s, evo, owner, u.sp); f[i] = nu; // 強化と継承は成体へ引き継ぐ
          nu.dmg = Math.max(0, Math.min(u.dmg, maxHp(s, nu) - 1)); // 受けた傷も引き継ぐ。ただし変態で死なせず体力1は残す（2026-11-07 遼）
          log(s, `🦋 変態：${card(s, u).n} → ${s.data.cards[evo].n}（${owner === "p" ? "自" : "敵"}）`, "fx");
        }
      } else if (u && hasFx(s, u, "grow") && ++u.metaCount >= 2) {
        // 成長：場で2ターン経つと変わる（こぐま→ヒグマ）。同じ個体のまま変えるので、傷・毒・母の怒りの上乗せは残る（2026-11-13 BCI）
        log(s, `🐻 成長：${nm(s, u)} → ${s.data.cards[card(s, u).evo].n}（${owner === "p" ? "自" : "敵"}）`, "fx");
        u.id = card(s, u).evo; u.metaCount = 0;
      }
    }
  }

  /* ---------- 戦闘 ---------- */
  function findTaunt(s, side) { return side.find((u) => u && hasFx(s, u, "taunt") && !u.hidden) || null; }

  function moveAdj(u, side) {
    const i = side.indexOf(u); if (i < 0) return false;
    const opts = [i - 1, i + 1].filter((j) => j >= 0 && j < LANES && !side[j]);
    if (!opts.length) return false;
    const j = opts[rint(opts.length)];
    side[j] = u; side[i] = null; return true;
  }

  function afterAttack(s, u, atkSide) {
    if (isDead(s, u)) return;
    if (hasFx(s, u, "leap")) { if (moveAdj(u, atkSide)) log(s, `🦗 跳躍：${nm(s, u)} が隣へ移動`, "fx"); }
    if (hasFx(s, u, "hidden")) { u.hidden = true; log(s, `🌙 潜伏：${nm(s, u)} が身を隠した`, "fx"); }
  }

  // 倒した時（攻撃でも反撃でも。2026-11-10 遼）：狩り、そして自分のオオカミは1回の戦闘で3体目を倒した瞬間にアルファへ（2026-11-13 BCI。数え方は狩りと同じ・仮置き）。
  // 傷と狩りの上乗せはそのまま。ランの個体も変わり、ランの後に所持へ加わる（四つ葉と同じ adapted）
  function onKill(s, k) {
    if (hasFx(s, k, "hunt")) { k.huntBonus++; log(s, `　└ 狩り：${nm(s, k)} の攻撃力+1`, "fx"); }
    const evo = card(s, k).killEvo;
    // 3体目でアルファになれる。画面ではその攻撃の後で戦闘を止めて聞き（s.ask）、答え（B.answerAdapt）を反映してから続ける。
    // 倒した後に同じ攻撃で残る処理（倒れた敵を外す・跳躍・潜伏）はオオカミでもアルファでも同じなので、倒した直後に止めるのと同じ。
    // 断ればオオカミの数値のまま（2026-11-13 遼）。画面のない試算・テストは聞かずに変わる
    if (evo && k.owner === "p" && k.sp && !k.sp.noAdapt && ++k.kills === 3) {
      const ev = { id: evo, sp: k.sp, uid: k.uid };
      if (s.anim) { s.ask = ev; anim(s, Object.assign({ k: "adapt" }, ev)); } else B.acceptAdapt(s, ev);
    }
  }

  function resolveAttack(s, u, i, atkSide, defSide) {
    if (!u || isDead(s, u)) return;
    if (atkOf(s, u) <= 0) return; // 攻撃力0は攻撃しない。だから反撃も受けない（2026-11-07 遼）
    const owner = u.owner;
    const fly = hasFx(s, u, "flying");
    let front = defSide[i];
    let target = null, direct = false;

    if (front && front.hidden) front = null; // 潜伏中は正面にいない扱い

    if (fly) {
      if (front && (hasFx(s, front, "flying") || hasFx(s, front, "reach"))) target = front;
      else { direct = true; if (front) log(s, `🪶 飛翔：${nm(s, u)} が正面を越えて本体を狙う`, "fx"); }
    } else {
      if (front) target = front; else direct = true;
    }

    if (direct && !fly) {
      const taunt = findTaunt(s, defSide);
      if (taunt && taunt !== front) { target = taunt; direct = false; log(s, `🛡 挑発：${nm(s, taunt)} が ${nm(s, u)} の攻撃を引き受ける`, "fx"); }
    }

    anim(s, { k: "attack", a: u.uid, t: direct ? null : target.uid, owner });
    if (direct) {
      const a = atkOf(s, u);
      dealBody(s, owner, a);
      log(s, `${owner === "p" ? "⚔" : "🩸"} ${nm(s, u)} が本体に${a}ダメージ`, owner === "p" ? "pl" : "en");
      afterAttack(s, u, atkSide);
      return;
    }

    // 危険察知による回避
    if (hasFx(s, target, "alert") && !target.alertUsed) {
      target.alertUsed = true;
      if (moveAdj(target, defSide)) {
        log(s, `🐇 危険察知：${nm(s, target)} が回避（${nm(s, u)}の攻撃は空振り）`, "fx");
        afterAttack(s, u, atkSide); return;
      }
    }
    target.hidden = false; // 狙われたら姿を現す

    const a = atkOf(s, u);
    target.dmg += a;
    log(s, `${owner === "p" ? "⚔" : "🩸"} ${nm(s, u)}(${a}) → ${nm(s, target)}`, owner === "p" ? "pl" : "en");
    poisonTouch(s, u, target);
    if (isDead(s, target)) {
      onKill(s, u);
      removeDead(s, defSide, { byUnit: u });
    } else {
      const ra = atkOf(s, target);
      if (ra > 0) { anim(s, { k: "attack", a: target.uid, t: u.uid, owner: target.owner }); u.dmg += ra; log(s, `　└ 反撃 ${nm(s, target)}(${ra}) → ${nm(s, u)}`, owner === "p" ? "en" : "pl"); }
      if (isDead(s, u)) {
        // 反撃で倒しても「倒した」に数える（2026-11-10 遼）
        onKill(s, target);
        removeDead(s, atkSide, { byUnit: target });
      }
    }
    afterAttack(s, u, atkSide);
  }

  // 途中で特殊適応を聞く時は、そのレーンの攻撃の後で止めて true を返す（続きは from・due を渡して呼び直す）
  function attackPhase(s, atkOwner, from = 0, due = null) {
    const atkSide = fieldOf(s, atkOwner);
    const defSide = fieldOf(s, atkOwner === "p" ? "e" : "p");
    if (!due) {
      // 毒は、付いたカードの持ち主の次のターンの終わりに効く（2026-11-12 遼）。このターンの前から付いていた分だけ数えておく（このターン中に付いた分は次へ）
      due = atkSide.filter((u) => u && u.poison).map((u) => [u.uid, u.poison]);
      atkSide.forEach((u) => { if (u) u.acted = false; });
    }
    for (let i = from; i < LANES; i++) {
      const u = atkSide[i];
      if (u && !isDead(s, u) && !u.acted) { u.acted = true; resolveAttack(s, u, i, atkSide, defSide); }
      if (s.ask) { s.ask.resume = { owner: atkOwner, i: i + 1, due }; s.phase = "ask"; return true; }
    }
    removeDead(s, atkSide, null); removeDead(s, defSide, null);
    for (const [uid, n] of due) {
      const u = atkSide.find((x) => x && x.uid === uid); if (!u) continue; // もう場にいない
      u.dmg += n; u.poison -= n; // 効いた分は消える（BCI仮置き）
      anim(s, { k: "poison", u: u.uid });
      log(s, `☠ 毒：${nm(s, u)} に${n}ダメージ`, "fx");
    }
    if (due.length) removeDead(s, atkSide, null);
  }

  /* ---------- 敵の出現 ---------- */
  function schedule(s) { return s.data.encounters[s.encounter].schedule; }

  // 出るレーンは予告列に出た時点でランダムに決める（同じターンの敵どうしは別レーン。2026-11-06 遼）。
  // s.plan[ターン] = [{ id, lane }]。予告と実際の出現が同じ位置になる
  function planTurn(s, t) {
    const ids = schedule(s)[t] || [], lanes = [0, 1, 2, 3, 4];
    for (let i = lanes.length - 1; i > 0; i--) { const j = rint(i + 1); [lanes[i], lanes[j]] = [lanes[j], lanes[i]]; }
    const fixed = s.script && s.script.plan[t]; // 台本：出るレーンの並び
    s.plan[t] = ids.map((id, i) => ({ id, lane: fixed ? fixed[i] : lanes[i % LANES] }));
  }
  const queued = (s) => s.wait.reduce((a, q) => a + q.length, 0);
  function spawnsLeft(s) {
    const sch = schedule(s); let n = queued(s);
    for (const k in sch) if (Number(k) > s.turn) n += sch[k].length; // このターンの分は前のターンの終わり（1ターン目は戦闘開始時）にもう出ている
    return n;
  }
  function enemyHasFuture(s) {
    const sch = schedule(s);
    for (const k in sch) if (Number(k) > s.turn) return true;
    return queued(s) > 0; // 待っている敵が残っていれば終わらない
  }
  function spawn(s, id, lane, note) {
    const u = newUnit(s, id, "e"); s.ef[lane] = u;
    log(s, `🐾 出現：${s.data.cards[id].n} がレーン${lane + 1}${note || ""}`, "en");
    anim(s, { k: "spawn", u: u.uid });
    onEnter(s, u);
  }
  // レーンに敵がいたら、そのレーンの後ろで待ち、レーンが空いた次のターンに出る。
  // どの戦闘も同じルール（2026-11-06 遼。消えると敵が減って易しくなるため）
  function deployEnemies(s, t) {
    s.wait.forEach((q, lane) => { if (q.length && !s.ef[lane]) spawn(s, q.shift(), lane, "（待っていた敵）"); });
    // 出た敵は予定から外す（出現の演出中に、もう出た敵が予告列に残って「まだ来る」と見えないように。2026-11-13 遼）
    const plan = s.plan[t] || [];
    while (plan.length) {
      const { id, lane } = plan.shift();
      if (!s.ef[lane]) spawn(s, id, lane);
      else { s.wait[lane].push(id); log(s, `⏳ ${s.data.cards[id].n} はレーン${lane + 1}の後ろで待つ`, "muted"); }
    }
  }

  /* ---------- ターンの流れ ---------- */
  function startRound(s) {
    log(s, `― ターン ${s.turn} ―`, "turn");
    planTurn(s, s.turn + 1); // 次の出現位置を決めて予告に出す（このターンの敵の攻撃の直前に出る）
    metamorph(s, "e");        // 前のターンまでにいた敵の幼体が成長
    metamorph(s, "p");
    naturalResource(s);
    for (let d = 0; d < s.data.balance.draw; d++) drawCard(s);
    s.phase = "main";
  }
  function drawCard(s) { if (s.deck.length) s.hand.push(s.deck.shift()); }

  function endGame(s, win, reason) { s.phase = "over"; s.result = { win, reason }; }

  function checkEnd(s) {
    if (s.eLife <= 0) { endGame(s, true, "敵の生命を押し切った"); return true; }
    if (s.pLife <= 0) { endGame(s, false, "自分の生命を押し切られた"); return true; }
    if (!enemyHasFuture(s) && s.ef.every((x) => !x)) { endGame(s, true, "出現する敵がいなくなった"); return true; }
    if (s.turn >= s.data.balance.maxTurns) { endGame(s, null, `${s.data.balance.maxTurns}ターン到達（ダレ判定）`); return true; }
    return false;
  }

  /* ---------- 公開API ---------- */
  // deck：ランの個体の並び（{ id, atk, hp, fx } など）。カードIDだけでもよい
  // script：チュートリアルの台本 { spawn: {ターン: [レーン, ID]}, plan: {ターン: [レーン...]} }。あれば山札を混ぜず、乱数の代わりに使う
  B.create = function (data, deck, encounterId, record, script) { // record：最初のターンの出現も演出として残す（画面用）
    const d = deck.map((x) => (typeof x === "string" ? { id: x } : x));
    if (!script) for (let i = d.length - 1; i > 0; i--) { const j = rint(i + 1); [d[i], d[j]] = [d[j], d[i]]; }
    const half = data.balance.gaugeHalf;
    const s = { data, encounter: encounterId,
      pf: new Array(LANES).fill(null), ef: new Array(LANES).fill(null),
      pLife: half, eLife: half, turn: 1, phase: "main",
      deck: d, hand: [], log: [], dealt: 0, taken: 0, uid: 1, result: null,
      grave: { p: [], e: [] }, anim: record ? [] : null,
      plan: {}, wait: [[], [], [], [], []], script }; // plan：出現の予定（ターン→レーン）、wait：レーンの後ろで待つ敵 // 墓地：倒れた・生け贄になったカードのID（画面に枚数と一番上を出す）
    for (let i = 0; i < data.balance.handStart; i++) drawCard(s);
    planTurn(s, 1);
    log(s, `戦闘開始：${data.encounters[encounterId].name}　生命 ${s.pLife} / ${s.eLife}`, "turn");
    deployEnemies(s, 1); // 最初の敵は戦闘開始時から場にいる
    startRound(s);
    return s;
  };

  B.summon = function (s, handIdx, sacLanes, lane) {
    if (s.phase !== "main") return { ok: false, error: "今は召喚できません" };
    const sp = s.hand[handIdx], id = sp && sp.id;
    if (!id) return { ok: false, error: "その手札はありません" };
    const cost = B.costOf(s, sp);
    // 生け贄にしたレーンは召喚時に空くので、召喚先に選べる（旧HTMLから変更。2026-11-06 遼）
    if (!(lane >= 0 && lane < LANES) || (s.pf[lane] && !sacLanes.includes(lane))) return { ok: false, error: "空きレーンか生け贄のレーンを選んでください" };
    const sacs = Array.from(new Set(sacLanes));
    if (sacs.length !== sacLanes.length || sacs.some((i) => !s.pf[i])) return { ok: false, error: "生け贄の指定が正しくありません" };
    // 株分けは1体で2体分。足りれば良く、体の数はコストまで（2026-11-11 遼）
    const paid = B.sacPaid(s, sacs);
    if (paid < cost || sacs.length > cost) return { ok: false, error: `生け贄を${cost}体分選んでください（現在${paid}体分）` };

    // 処理順：①生け贄が全部倒れる ②召喚したカードが場に出る ③生け贄の効果（2026-11-07 遼）
    const sacUnits = sacs.map((i) => s.pf[i]);
    const nu = newUnit(s, id, "p", sp);
    const grown = [], grownSp = [];
    // クローバーが四つ葉に変わる道は2つ（以後そのランでずっと。2026-11-13 遼）
    // ①普通のクローバーを2体同時に生け贄にすると、先に選んだランの1枚が変わる（四つ葉どうし・四つ葉と普通では起きない。1回の召喚で1枚）
    // ②ランの1枚が生け贄に使われた回数を数え、合計3回目で変わる（2026-11-12 遼）
    const evolve = (su) => { const evo = s.data.cards[su.id].sacEvo; su.sp.id = evo; su.sp.adapted = true; grown.push(evo); grownSp.push(su.sp); }; // adapted：ランの後に所持カードへ加える印
    const pair = sacUnits.filter((su) => s.data.cards[su.id].sacEvo);
    const lucky = pair.length >= 2 && pair.find((su) => su.sp && !su.sp.noAdapt); // noAdapt：特殊適応を断った個体（そのランではもう聞かない）
    if (lucky) evolve(lucky);
    for (const su of pair) if (su.sp && !su.sp.noAdapt && su !== lucky && (su.sp.sacs = (su.sp.sacs || 0) + 1) >= 3) evolve(su);
    // 裏のルール：獣族がアナウサギを生け贄にすると、1体ごとにウサギ肉が1つ手に入る（カードには書かない。持ち物へ入れるのは画面側。2026-11-13 遼）
    const meat = s.data.cards[id].t === "獣" ? sacUnits.filter((su) => su.id === "B06").length : 0;
    // 変わった個体は最後に墓地へ送る：変わった姿が墓地の一番上に見えるように（先に送ると、一緒に生け贄にした普通のクローバーに隠れる。2026-11-25 遼）
    for (const su of sacUnits.slice().sort((a, b) => grownSp.includes(a.sp) - grownSp.includes(b.sp))) {
      anim(s, { k: "die", u: su.uid });
      // 変わった個体は、変わった姿で墓地へ行く。記録も「生け贄→変わった」の順に出す（2026-11-24 遼：姿が変わってそのまま墓地にいると見て分かるように）
      const grew = grownSp.includes(su.sp);
      s.pf[s.pf.indexOf(su)] = null; s.grave.p.push(grew ? su.sp.id : su.id);
      log(s, `生け贄：${nm(s, su)}`, "pl");
      if (grew) log(s, `🍀 ${nm(s, su)} が ${s.data.cards[su.sp.id].n} に変わった`, "fx");
    }
    // 生け贄の演出の直後、召喚の前に割り込んで聞く（変わったクローバーはもう場にいないので、この後の処理は答えで変わらない。2026-11-13 遼）
    grownSp.forEach((sp, j) => anim(s, { k: "adapt", id: grown[j], sp }));
    s.pf[lane] = nu;
    s.hand.splice(handIdx, 1);
    log(s, `召喚：${s.data.cards[id].n} をレーン${lane + 1}`, "pl");
    for (const su of sacUnits) {
      if (hasFx(s, su, "blessing")) { nu.hpUp++; log(s, `　└ 自然の恵み：${nm(s, nu)} の体力+1`, "fx"); }
      if (hasFx(s, su, "humusgift")) humusgift(s, su);
    }
    onEnter(s, nu); // 登場時の効果は生け贄の効果の後（BCE仮置き）
    removeDead(s, s.ef, { byUnit: nu }); removeDead(s, s.pf, null);
    if (meat) log(s, `　└ 🍖 ウサギ肉が${meat}つ出た（獣族がアナウサギを生け贄にした）`, "fx");
    return { ok: true, grown, grownSp, meat };
  };

  // 戦闘用アイテムを使う（data/items.js）。使えたら true。ランの持ち物から消すのは呼んだ側
  // t：{ owner, lane }（ハサミ・餌）／{ owner, row: "f"盤|"q"予告列, lane, to }（ピンセット）／{ grave: 相手の墓地の番号 }（標本瓶）／なし（シャベル・生命のスープ）
  B.useItem = function (s, item, t) {
    const it = s.data.items[item];
    if (s.phase !== "main" || !it) return false;
    if (item === "jar") { // 瓶に入れた1枚は s.jar。試合が終わると瓶ごと無くなる（持ち越しは未決）
      const g = s.grave.e, id = g[t.grave]; if (!id || s.jar) return false; // 相手の墓地だけ。自分の墓地はシャベルの役目（2026-11-13 遼）
      g.splice(t.grave, 1); s.jar = id;
      log(s, `標本瓶：相手の墓地の ${s.data.cards[id].n} を瓶に入れた`, "fx"); return true;
    }
    if (item === "shovel") { // 自分の墓地からランダムに2枚を手札へ（墓地が1枚なら1枚）
      const g = s.grave.p; if (!g.length) return false;
      const got = [];
      for (let i = 0; i < 2 && g.length; i++) got.push(g.splice(rint(g.length), 1)[0]);
      got.forEach((id) => s.hand.push({ id, atk: 0, hp: 0, cost: 0, ups: 0, fx: [] }));
      log(s, `シャベル：自分の墓地から ${got.map((id) => s.data.cards[id].n).join("・")} を手札に`, "fx"); return true;
    }
    if (item === "soup") { // 生命のスープ：自分の生命を3回復（2026-11-13 遼）。ゲージは押し引きなので、相手側が同じだけ下がる。
      // ponytail: 回復は開始時の真ん中まで（回復で勝ちにならないように。仮置き）
      const half = s.data.balance.gaugeHalf, n = Math.min(3, half - s.pLife); if (n <= 0) return false;
      s.pLife += n; s.eLife -= n;
      log(s, `生命のスープ：自分の生命を${n}回復`, "fx"); return true;
    }
    if (item === "meat") { // ウサギ肉：味方1体の体力か自分の生命を1回復。体力は上限まで、生命はスープと同じく真ん中まで（2026-11-13 遼）
      if (t.life) { if (s.pLife >= s.data.balance.gaugeHalf) return false; s.pLife++; s.eLife--; log(s, "ウサギ肉：自分の生命を1回復", "fx"); return true; }
      const u = t.owner === "p" && s.pf[t.lane]; if (!u || !u.dmg) return false;
      u.dmg--; log(s, `ウサギ肉：${nm(s, u)} の体力を1回復`, "fx"); return true;
    }
    if (item === "tweezers") return tweezers(s, t);
    if (item === "net") { // 虫取り網：相手の盤の昆虫族1体を手札へ。倒すのではないので墓地にも行かず、死んだ時の効果も出ない（2026-11-13 遼）
      const u = t.owner === "e" && s.ef[t.lane]; if (!u || card(s, u).t !== "昆虫") return false;
      s.ef[t.lane] = null; s.hand.push({ id: u.id, atk: 0, hp: 0, cost: 0, ups: 0, fx: [] });
      log(s, `虫取り網：${nm(s, u)} を捕まえて手札に加えた`, "fx"); return true;
    }
    const { owner, lane } = t, side = fieldOf(s, owner), u = side[lane];
    if (!u || (it.target === "own" && owner !== "p")) return false;
    if (item === "scissors") {
      log(s, `✂ ハサミ：${nm(s, u)}（${owner === "p" ? "自" : "敵"}）を切った`, "fx");
      u.dmg = maxHp(s, u); removeDead(s, side, null); // 倒した相手がいないので自然の恵みは出ない。腐土の贈り物は出る
    } else if (item === "bait") {
      // その戦闘の間だけ+2/+2。戦闘中のアイテムは戦闘中だけ効き、ずっと残す強化は机で使う物の役目（2026-11-13 遼）
      u.atkUp += 2; u.hpUp += 2;
      log(s, `餌：${nm(s, u)} の攻撃力・体力+2`, "fx");
    } else return false;
    return true;
  };

  // ピンセット：同じ列の中だけで動かす。行き先にいれば入れ替え（2026-11-11 I-027。盤⇔予告列の行き来は仮に入れない）
  function tweezers(s, { owner, row, lane, to }) {
    if (lane === to || !(to >= 0 && to < LANES)) return false;
    if (row === "q") { // 予告列：次のターンに出る予定の位置を変える
      if (owner !== "e") return false;
      const plan = s.plan[s.turn + 1] || [], a = plan.find((x) => x.lane === lane), b = plan.find((x) => x.lane === to);
      if (!a || s.wait[lane].length) return false; // ponytail: 待っている敵の後ろの予定は見えていないので動かさない。待っている敵も動かすなら wait を入れ替える
      a.lane = to; if (b) b.lane = lane;
      log(s, `ピンセット：予告の ${s.data.cards[a.id].n} をレーン${to + 1}へ`, "fx"); return true;
    }
    const side = fieldOf(s, owner), u = side[lane];
    if (!u) return false;
    [side[lane], side[to]] = [side[to], side[lane]];
    log(s, `ピンセット：${nm(s, u)}（${owner === "p" ? "自" : "敵"}）をレーン${to + 1}へ`, "fx");
    removeDead(s, side, null); // 共生の隣が変わって体力が減ることがある
    return true;
  }
  // 標本瓶を割って、中の1枚を手札に加える
  B.breakJar = function (s) {
    if (s.phase !== "main" || !s.jar) return false;
    s.hand.push({ id: s.jar, atk: 0, hp: 0, cost: 0, ups: 0, fx: [] });
    log(s, `標本瓶を割った：${s.data.cards[s.jar].n} を手札に`, "fx"); s.jar = null; return true;
  };

  B.endTurn = function (s) {
    if (s.phase !== "main") return;
    log(s, "自分の攻撃", "turn"); if (!attackPhase(s, "p")) afterMine(s);
  };
  function afterMine(s) {
    if (checkEnd(s)) return;
    // 勝ちが見えたかは、自分の攻撃が終わって相手のターンに入る所でだけ判定する（自分のターンの途中では聞かない。2026-11-25 遼）。
    // ルールは先へ進め、画面は演出がここに来た時に聞く。wantOffer は画面が立てる（試しの乱数で文字版の再生がずれないように）
    if (s.wantOffer) { const win = B.sureWin(s, 5, true); if (win) anim(s, { k: "offer", win }); }
    // 予告の敵は敵の攻撃の直前に出て、そのまま攻撃に加わる（2026-11-07 遼）
    log(s, "敵の攻撃", "turn"); // 見出しは出現より前（出現も相手のターンの一部。2026-11-09 遼）
    deployEnemies(s, s.turn + 1);
    if (!attackPhase(s, "e")) afterTheirs(s);
  }
  function afterTheirs(s) {
    if (checkEnd(s)) return;
    s.turn++;
    startRound(s);
  }
  // 止めて聞いた特殊適応に答え、止めた所から続ける（また止まることもある）
  B.answerAdapt = function (s, yes) {
    const a = s.ask; if (s.phase !== "ask" || !a) return;
    s.ask = null; s.phase = "main";
    if (yes) B.acceptAdapt(s, a); else { a.sp.noAdapt = true; log(s, `　└ ${s.data.cards[a.id].n}には適応しなかった`, "fx"); }
    const r = a.resume;
    if (!attackPhase(s, r.owner, r.i, r.due)) (r.owner === "p" ? afterMine : afterTheirs)(s);
  };

  // 勝ちが見えたら切り上げる（2026-11-09 遼）。もう出てくる敵がいない時、このまま何もせずに（手札を出さずに）
  // 最後まで進めるのを tries 回試し、全部勝てば、その1回の終わりの状態を返す（そうでなければ null）。
  // 自然発生などの乱数で結果が変わるので、複数回試す。台本の戦闘（チュートリアル）では出さない
  // theirs：自分の攻撃が終わった所（相手のターンの頭）から試す
  B.sureWin = function (s, tries = 5, theirs) {
    if (s.phase !== "main" || s.script || spawnsLeft(s) > 0) return null;
    let win = null;
    for (let k = 0; k < tries; k++) {
      const c = structuredClone(Object.assign({}, s, { data: null, anim: null, wantOffer: false }));
      c.data = s.data;
      if (theirs) afterMine(c);
      while (!c.result) B.endTurn(c);
      if (c.result.win !== true) return null;
      win = win || c;
    }
    return win;
  };

  // 画面とテスト用の取得関数
  B.newUnit = newUnit;
  B.sacPaid = (s, lanes) => lanes.reduce((n, i) => n + (s.pf[i] && hasFx(s, s.pf[i], "division") ? 2 : 1), 0); // 生け贄の体数（株分けは2）
  B.costOf = (s, sp) => s.data.cards[sp.id].cost - (sp.cost || 0); // 選択圧で下がった分を引く
  B.attackPhase = attackPhase; B.removeDead = removeDead;
  B.atkOf = atkOf; B.curHp = curHp; B.maxHp = maxHp; B.hasFx = hasFx;
  B.spawnsLeft = spawnsLeft;
  // オオカミ→アルファを受ける：ランの個体と、まだ場にいればその1体を変える（傷・狩りの上乗せは残る）
  B.acceptAdapt = function (s, ev) {
    ev.sp.id = ev.id; ev.sp.adapted = true;
    const u = s.pf.find((x) => x && x.uid === ev.uid); if (u) u.id = ev.id;
    log(s, `🐺 ${s.data.cards[ev.id].n} に変わった`, "fx");
  };
  // 画面に出す盤面の写し（演出の再生にも使う）
  const vu = (s, u) => u && { uid: u.uid, id: u.id, sp: u.sp, atk: atkOf(s, u), hp: curHp(s, u), hidden: u.hidden, poison: u.poison,
    metaCount: hasFx(s, u, "metamorph") ? u.metaCount : undefined };
  B.view = (s) => ({ pf: s.pf.map((u) => vu(s, u)), ef: s.ef.map((u) => vu(s, u)), pLife: s.pLife, eLife: s.eLife, logN: s.log.length,
    turn: s.turn, dealt: s.dealt, taken: s.taken, hand: s.hand.slice(), deck: s.deck.length, fc: B.forecast(s), // 演出の途中で先の手札・ターン・予告が見えないように
    grave: { p: s.grave.p.slice(), e: s.grave.e.slice() } });
  // 予告：各レーンで次に出る敵（なければ null）。待っている敵がいればその先頭を出し続け、出られたら次の敵へ（2026-11-13 遼）。
  // plan：その枠に見えているのが次のターンの予定の敵か（ピンセットで動かせるのはこれだけ）。wait：見えている敵の後ろに並ぶ数
  B.forecast = (s) => {
    const next = new Array(LANES).fill(null);
    (s.plan[s.turn + 1] || []).forEach((x) => { next[x.lane] = x.id; });
    const lanes = s.wait.map((q, i) => q[0] || next[i]);
    return { lanes, plan: s.wait.map((q, i) => !q.length && !!next[i]), wait: s.wait.map((q, i) => q.length + (next[i] ? 1 : 0) - (lanes[i] ? 1 : 0)) };
  };
})(globalThis.BL = globalThis.BL || {});
