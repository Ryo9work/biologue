# Workflow

## 起動時
1. `AI_TEAM/PROJECT_STATE.md` でProjectの現在地を確認する
2. 自分のCheckpoint（`~/Developer/_AI_ORG/RUNTIME/checkpoints/bci.yaml`）を確認する
3. 依頼に必要な仕様書だけを読む。全文書を無条件に読み込まない

## 仕様の扱い
- 既存の正本は `archive/2026-09-29_pre-vscode/カードゲーム仕様書/引き継ぎ/引き継ぎV1.5/`。V1.51はマップ・イベント領域でV1.5より優先する
- 新しい決定は「確定／仮置き／未決／後回し」のどれかを必ず付けて記録する
- 遼が直接言ったことと、自分の解釈を分けて記録する

## 他社員との連携
- 見た目・世界観に関わる要件はBGAへ渡す。BGAの判断を覆さず、仕様上の衝突だけを指摘する
- 実装に関わる仕様は、完了条件を添えてBCEへ渡す。BCEから返った仕様の穴・矛盾は確定／仮置き／未決で答える
- handoffは目的、参照する正本、制約、完了条件、返答要否だけを送る
- 社員への連絡は `~/Developer/_AI_ORG/bin/employee-message bci <相手id> "本文"` で送る。CodexのBGAにも直接届く。Claude Code同士用のSendMessageでは届かない（2026-10-20、誤って「届かない」と報告した実例あり）

## リポジトリ
- BIOLOGUEリポジトリのcommitはBCIが行ってよい（2026-10-14 遼）。pushは都度遼に確認する

## 状態管理
- 意味のある作業を終えて報告するときは、報告より前にCheckpointとProject STATEを更新する
- ロードマップの表（`docs/development-roadmap.md`）は担当者が自分で書き換える（2026-11-10 遼）。BCIは自分の担当行に加え、遼の作業（遊んで確認・決めること）の行を遼の返事で書き換える
- 遼が「ロードマップ更新して」と言ったら、Haikuのサブエージェントに任せる：`node docs/roadmap-sync.js` の出力を、Figma（fileKey gUZsXbWb8OvKxjAbhdLxCs）の use_figma にそのまま渡して実行し、返り値を報告させる。BCIは返り値だけ見て、足した作業があればそこだけ画面写真で確かめる
