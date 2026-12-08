# 灵梦母版 · 原版技能包（冻结副本）

创建于 2026-12-08。这里保存的是**替换母版之前**的技能包状态，母版仍是随包自带的灵梦四视图。

## 内容

- `chibi-character-sheet/`：出四视图技能，含 `assets/style-master.png`（灵梦母版）与 `assets/outfit-example.png`（灵梦换装示例）
- `character-sheet-to-voxel/`：四视图转体素建模流程，`references/sheet/assets/` 下是同一套母版与示例

两份母版与示例的哈希与技能包出厂时一致：

- `style-master.png` → `dff60879bfbdf1a74b0c9f006fad2302d8ca8ed5d744cd369660f9116cbe3550`
- `outfit-example.png` → `3d89ad4f2f1623cdf2fbb43e3e2cff1de0c6dac0f4f2e4086790dc9d85660309`

## 用途

用它生成以灵梦四视图为参考的人物，画面基准仍是原来的红白巫女母版：深蓝底、四列等距、脚底基线一致、双手空置。

## 与现役包的区别

`Downloads/像素小人模型/` 下的同名目录已经换成新母版：

- 母版 = 白色刺绣西装四视图（sha `d9b51548…`）
- 换装示例 = 紫开衫牛仔裤四视图（sha `49e14839…`）
- 原图仍备份在各自目录的 `style-master-reimu-v1.png` 与 `outfit-example-reimu-v1.png`

## 怎么切回灵梦母版

把本目录下任一 `assets/` 里的 `style-master.png`、`outfit-example.png` 复制回现役包同名位置即可；`profile.json` 里的 `sha256` 需要一并改回上面的值，否则记录与图片对不上。

注意：本目录是冻结副本，改动不会影响现役包，反之亦然。