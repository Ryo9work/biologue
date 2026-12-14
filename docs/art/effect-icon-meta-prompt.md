# 効果シンボルのメタプロンプト

2026-11-08 遼指定の共生プロンプトを汎用化。白一色・黒背景・円内に収まる構図などの共通条件は確定。個々のモチーフと生成結果はBGA制作案・遼監査前。

## 使い方

正本の英名・日本語名・効果文を読み、下の変数を具体化して英語プロンプトを作る。効果文が未決ならルールを発明せず、生物学的な概念だけを図案化した旨を残す。効果の名前だけから連想して絵を作らない。

```text
Create one white effect icon on a pure black background for the card-game effect: {ENGLISH_EFFECT_NAME}.

Japanese name: {JAPANESE_EFFECT_NAME}

Meaning:
{PLAIN_LANGUAGE_MEANING_FROM_THE_SOURCE}

Required motif:
{ONE_CONCRETE_BIOLOGICAL_MOTIF_AND_ITS_ESSENTIAL_PARTS}

Design goal:
{WHAT_THE_ICON_MUST_COMMUNICATE_WITHOUT_TEXT}

Composition requirement:
The icon must fit comfortably inside an invisible perfect circle.
Do not draw the circle.
Keep the forms centered and compact.
Leave enough margin around the whole design.

Design requirement:
- {ESSENTIAL_MOTIF_TRAIT_1}
- {ESSENTIAL_MOTIF_TRAIT_2}
- simple and balanced
- clear biological meaning
- not ornamental or decorative

Visibility requirement:
{WHAT_MUST_REMAIN_INDIVIDUALLY_READABLE_AND_HOW_THE_PARTS_RELATE}
The complete silhouette and its essential gaps must remain clear at small size.

Style requirement:
- white icon only
- pure black background only
- flat design
- no gradients
- no shadows
- no labels
- no multiple versions
- no frame
- no border
- rustic, natural, and readable

Avoid:
{MOTIF_SPECIFIC_CONFUSIONS_OR_ANATOMICAL_ERRORS}
Do not overcomplicate the design.
Do not create a comparison sheet.
```

## 制作・自己監査

1. 1効果につき1枚を生成する。外側の金リングは描かせず、既存の別部品をFigmaで重ねる。
2. 白黒・余白・中心・モチーフの意味・縮小可読性を確認する。細線や小穴に意味を依存させない。
3. 黒背景の原本を保存する。カードへ載せる際は黒を抜くFigmaのLUMINANCEマスクを使い、白図案と金リングを分離する。
4. 生成PNGをベクターと呼ばない。編集可能なベクター化は別工程で、見た目の確認前に過剰な自動トレースを行わない。

## 共生の基準例

英名 Symbiosis／日本語名 共生。互いに依存して強くなる2つの有機的な形を、各々と接続の両方が小さくても読めるように描く。恋愛・友情の記号、装飾的に絡まりすぎた形は避ける。今回のAct1効果一覧に共生はないため、カードへの追加はしない。
