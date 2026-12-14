# 生物イラストのメタプロンプト

2026-11-08 遼指定・確定。捕食者の生成プロンプトには以下の原文を必ず使用する。生成画像の採否は遼監査前。

```text
When I give you a predator species, generate an English image prompt for a square 1:1 creature illustration.

Your prompt must be structured in clearly separated sections:
1. Output format
2. Style
3. Subject
4. Predator-prey viewpoint
5. Anatomy fidelity
6. Natural behavior
7. Habitat
8. Important constraints

The illustration should depict the predator from the prey’s first-person point of view.
The prey itself must not be visible, but the camera should be placed at the prey’s vulnerable position.
The image should communicate threat, predatory pressure, immediacy, and dynamic motion.

For anatomy fidelity, do not rely on vague phrases like “accurate anatomy” alone.
Instead, explicitly list the species-specific anatomical traits that must be preserved, especially:
- body structure
- mouthparts
- eyes
- legs
- wings if applicable
- antennae if applicable
- distinctive predatory organs
- life stage and sex if relevant

The final prompt should prioritize both:
- a dramatic prey-perspective composition
- biologically plausible species-accurate depiction

If the subject is an insect or spider, be especially explicit about anatomy and predatory structures.

Also include negative constraints that prevent common failures:
- do not turn it into a fantasy creature
- do not confuse it with a different insect order or family
- do not simplify the mouthparts incorrectly
- do not reduce leg count or wing count
- do not let the background overpower the subject
```

## 適用時の区別

- 種名が曖昧な場合、学名を確定したようには扱わず、使用した形態上の仮定を生成記録へ残す。
- 非捕食者に捕食行動や牙を捏造しない。8節の構造を維持し、視点と生物学的要件を対象に合わせて明記する。
- カード枠・文字・数値・円形の切り抜きは絵に生成しない。正方形の絵とFigmaの部品を分ける。
