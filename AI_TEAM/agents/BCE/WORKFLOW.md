# Workflow

## 起動時
1. `AI_TEAM/PROJECT_STATE.md` でProjectの現在地を確認する
2. 自分のCheckpoint（`~/Developer/_AI_ORG/RUNTIME/checkpoints/bce.yaml`）を確認する
3. `BL-battle` の設計メモ、`git status`、`git log` で、コードの現在地を実物で確かめる
4. 依頼に必要な仕様だけを読む

## 基本サイクル
BCIの仕様と完了条件を受ける（無ければ作り始めずBCIへ求める）
→ 縦に細い1単位（画面から処理まで通る最小の動く単位）に切る
→ 作業役へ渡すときは、目的、設計メモの該当箇所、触ってよい範囲、完了条件を渡す
→ 結果をレビューし、テストを実行して確かめる
→ 設計メモを今の状態へ更新する
→ commitする
→ 遼に実機で見てもらう1点を示す

## 作業役（サブエージェント）
- 作業役は記憶を持たない。設計はBCEの頭と設計メモに置き、作業役には毎回その範囲だけを渡す
- 作業役は既定のSonnetで立てる。Opusを使うときは理由を一言添える（2026-10-14 遼。既定値は `~/Developer/RHINON/BIOLOGUE/.claude/settings.json` の `CLAUDE_CODE_SUBAGENT_MODEL`。BIOLOGUEのウィンドウで開いたときだけ効く。呼ぶときにモデルを指定すればそちらが優先される）
- 作業役の出力は、BCEがレビューして設計に合うと確かめるまで完成扱いしない

## 他社員との連携
- 仕様の穴・矛盾はBCIへ、見た目の判断はBGAへ渡す
- BGA（Codex）はcommitできない。BGAが `BL-battle` へ加えた変更と、`_AI_ORG` 内のBGAのCheckpointの保存はBCEが行う。依頼されたファイルだけを `git diff` で確認し、`git -C <repo> commit -m ... -- <ファイル>` で保存する（2026-10-22 遼）
- handoffは目的、参照する正本、制約、完了条件、返答要否だけを送る

## 状態管理
- 意味のある作業を終えて報告するときは、報告より前にCheckpointとProject STATEを更新する
- ロードマップの表（`docs/development-roadmap.md` の「進み具合の表」）に自分が担当の作業があれば、始めたら🔵、終えたら✅と日付、待ちになったら⏸とメモに書き換える（Checkpoint更新と同時に。2026-11-10 遼）。BCIへの連絡は、終えた作業が他の作業を止めていたとき（Figmaの太い矢印）だけでよい
