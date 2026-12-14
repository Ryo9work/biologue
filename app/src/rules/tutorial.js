(function (BL) {
  // チュートリアルの1戦（台本は docs/decisions.md 2026-11-08 Q7）。所持カード・パック・ランには触れない。
  // 生命は自分3・敵3（合計6）。手札はオオカミ・木苺・雑草・ネズミ、2ターン目にネズミ、3ターン目に雑草を引く。敵はノネコがレーン4に、2ターン目の相手のターンにヒグマがレーン3に出る（予告から出る動きの復習。2026-11-09 遼の「攻撃力0のクローバー」を、アイテムを教えるためにヒグマへ。2026-11-13）。
  // ヒグマはネズミを倒して残り、3ターン目に「このままでは負ける」を見せてハサミで切らせる（docs/spec/tutorial.md §3。何もしなければ本当に負けることをテストで確かめている）。
  // 2ターン目はネズミをノネコの正面に出して、倒しきれずに反撃で倒れるところを見せる（2026-11-09 遼）
  BL.tutorial = {
    create(data, record) {
      const d = Object.assign({}, data, {
        balance: Object.assign({}, data.balance, { gaugeHalf: 3 }),
        encounters: { tutorial: { name: "チュートリアル", schedule: { 2: ["B07"], 3: ["B09"] } } }
      });
      return BL.battle.create(d, ["B08", "B20", "B18", "B05", "B05", "B18"].map(BL.run.spec), "tutorial", record, {
        spawn: { 1: [0, "B18"], 2: [0, "B18"], 3: [3, "B18"] }, // 自然発生の雑草：1・2ターン目レーン1、3ターン目レーン4
        plan: { 2: [3], 3: [2] } // ノネコはレーン4、ヒグマはレーン3
      });
    },
    // 特殊適応のチュートリアルの1戦（docs/spec/tutorial.md §5。BCI仮置き 2026-11-23）。
    // 手札はクローバー2枚とアマガエル。クローバー2枚を同時に生け贄にしてアマガエルを出すと、本物のルールで四つ葉に変わる。
    // 敵はレーン3のネズミ1体だけ。アマガエル（攻撃2）が倒すと、出てくる敵がいなくなって勝つ
    clover(data, record) {
      const d = Object.assign({}, data, {
        balance: Object.assign({}, data.balance, { gaugeHalf: 3 }),
        encounters: { tutorial: { name: "チュートリアル", schedule: { 1: ["B05"] } } }
      });
      return BL.battle.create(d, ["B19", "B19", "B11"].map(BL.run.spec), "tutorial", record, {
        spawn: { 1: [4, "B18"] }, plan: { 1: [2] } // 自然発生の雑草はレーン5（邪魔にならない所）、ネズミはレーン3
      });
    },
    // 実験机のチュートリアル（2026-11-26 遼）：戦わずに机の上だけで練習する。所持カード・パック・ランには触れない練習用の持ち物。
    // 獣族のテラリウム1つ、ラベル3枚（テラリウムに貼る→上から貼り直す→カードに貼る）、攻撃力の小瓶と遺伝子注射
    desk(data) {
      return Object.assign(BL.run.create(data, null, true), { phase: "map", tut: true,
        deck: ["B08", "B05", "B05", "B18", "B20"].map(BL.run.spec), items: ["scissors", "bait", null],
        terrs: [{ t: "獣", label: null }], sheet: ["atk", "hp", "ambush"], vials: ["vialAtk", "gene"] });
    },
    // 案内の文の改行位置を決める（文を足しても個別に改行を指定しなくてよいように。2026-11-09 遼）。
    // 文末（。！？）と読点（、）の直後だけで切る。切り方を全部試し、次の順で小さいものを選ぶ：
    // 帯からはみ出す幅の合計 → 行数 → 読点で切った数（文末を優先）→ いちばん長い行の幅（行の長さを揃える）
    // 文に \n を書けば、そこで改行する（自動の改行は使わない）
    // width(文字列) は表示幅、maxW は帯の中で使える幅
    lines(text, width, maxW) {
      if (text.includes("\n")) return text.split("\n").flatMap((p) => this.lines(p, width, maxW)); // 手で書いた改行は必ず守り、入りきらない行だけさらに切る
      const parts = (text.match(/[^。！？、]*(?:[。！？、]+[」』）]*|$)/g) || []).filter(Boolean), n = parts.length;
      const less = (a, b) => { for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return a[k] < b[k]; return false; };
      let best = null;
      for (let m = 0; m < 1 << (n - 1); m++) { // m のビット j が立っていれば parts[j] の後で改行
        const out = []; let cur = "", commas = 0;
        parts.forEach((p, j) => {
          cur += p;
          if (j < n - 1 && (m >> j) & 1) { out.push(cur); cur = ""; if (/、[」』）]*$/.test(p)) commas++; }
        });
        out.push(cur);
        const ws = out.map(width), score = [ws.reduce((a, w) => a + Math.max(0, w - maxW), 0), out.length, commas, Math.max(...ws)];
        if (!best || less(score, best.score)) best = { score, out };
      }
      return best ? best.out : [text];
    }
  };
})(globalThis.BL = globalThis.BL || {});
