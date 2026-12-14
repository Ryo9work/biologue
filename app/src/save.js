(function (BL) {
  // 所持カード・パック数・出会ったカード（図鑑用）・デバッグモードを保存する（ラン途中は保存しない）。
  // file:// は全HTMLで保存場所を共有するため、名前に biologue-alpha. を付ける
  const KEY = "biologue-alpha.collection", LOGS = "biologue-alpha.logs";
  // あとから初期所持に足したカード。前から遊んでいる保存にも1回だけ配る（gift＝配り済みの数）
  const GIFTS = ["B01", "B18", "B18"]; // 働きアリ（2026-11-07 遼）、雑草2枚（2026-11-10 遼）
  // 保存の形式の番号（アプリの版とは別。docs/spec/product-3d.md §6.5）。番号の無い保存は0（α）で、下の読み方がそのまま1へ直す。
  // 形式を変える時は番号を上げ、古い番号から直す処理を load に足す
  const SCHEMA = 1;

  BL.save = {
    // 保存が無い・壊れている・ブラウザが保存を拒む時は、初期の所持カードから始める
    load(data) {
      try {
        const v = JSON.parse(localStorage.getItem(KEY));
        if (v && v.collection) {
          GIFTS.slice(v.gift || 0).forEach((id) => { v.collection[id] = (v.collection[id] || 0) + 1; });
          // tutAsked：初回のチュートリアル案内を出したか。この項目より前からの保存は、遊んだことがある人なので出さない
          // packs：種類ごとの未開封の数。0.3.53 までは数1つ（全部通常のパック）だったので、通常として引き継ぐ
          const packs = Object.assign({ starter: 0, rare: 0, normal: 0 }, typeof v.packs === "number" ? { normal: v.packs } : v.packs);
          // starterGiven：はじめのパックを配ったか（チュートリアルを終えるか飛ばした時に1回だけ）。cloverGiven：特殊適応のチュートリアルの四つ葉を渡したか
          // newer：このアプリより新しい形式の保存（古いアプリで開いた）。読める所だけ使い、上書きはしない
          return { collection: v.collection, packs, seen: v.seen || {}, debug: !!v.debug, tutAsked: v.tutAsked !== false, starterGiven: !!v.starterGiven, cloverGiven: !!v.cloverGiven, prev: v.version || "0.0.0", newer: (v.schema || 0) > SCHEMA };
        }
      } catch (e) { /* 初期状態へ */ }
      const collection = {};
      data.balance.startCollection.forEach((id) => { collection[id] = (collection[id] || 0) + 1; });
      return { collection, packs: { starter: 0, rare: 0, normal: 0 }, seen: {}, debug: false, tutAsked: false, starterGiven: false, cloverGiven: false };
    },
    // プレイログ：ランごとに自動で保存し、設定からいつでもコピーできる（2026-11-07 遼）
    // ponytail: 最新20ラン・ブラウザ内だけ。他の人のログを集めるにはサーバーが要る（段階6以降）
    logs() {
      try { return JSON.parse(localStorage.getItem(LOGS)) || []; } catch (e) { return []; }
    },
    putLog(id, text) {
      let a = BL.save.logs().filter((x) => x.id !== id);
      a.unshift({ id, text }); a = a.slice(0, 20);
      // 容量いっぱいなら古いものから捨てる
      while (a.length) { try { localStorage.setItem(LOGS, JSON.stringify(a)); return; } catch (e) { a.pop(); } }
    },
    store(st) {
      if (st.newer) return;
      try { localStorage.setItem(KEY, JSON.stringify({ schema: SCHEMA, version: st.prev || BL.version, // prev：更新のお知らせをまだ見ていない時の、前に開いた版
         collection: st.collection, packs: st.packs, seen: st.seen, debug: st.debug, tutAsked: st.tutAsked, starterGiven: st.starterGiven, cloverGiven: st.cloverGiven, gift: GIFTS.length })); } catch (e) { /* 保存できなくても遊べる */ }
    }
  };
})(globalThis.BL = globalThis.BL || {});
