# 花仙子 · 紫藤花语

依据用户提供的角色插画，使用 `character-sheet-to-voxel` 和 `voxel-chibi-character` 制作的体素 Q 版模型。先通过内置 imagegen 完成概念四视图和母版换装，再制作实际几何；`模型四视图.png` 来自 GLB 的真实渲染。

## 先打开哪个文件

- `花仙子.html`：完整离线游乐场。内嵌模型、Three.js、八表情、眨眼与本角色的花藤／袖缘动态，支持旋转查看、单人测试、原地跑动、保存集合。
- `花仙子-dynamics.html`：专用动态页，保留更直接的视角、虹膜色、表情和轻推控件。
- `model/character/flower-fairy-rigged.glb`：骨骼模型，含 Idle 和 Rig_Test 两个基础动画片段。
- `model/character/flower-fairy.glb`：无骨骼的静态绑定姿态模型，手臂为 T-pose。
- `模型四视图.png`：正面、侧面、背面、斜视的同版模型截图。
- `design/sheet-v1.png`：AI 生成的建模四视图参考；与模型截图分别保存。

离线 HTML 可用支持 WebGL 的现代浏览器打开，全部模型与运行依赖已内嵌。表情、自然眨眼和花藤／袖缘弹簧在 HTML 中运行；导入其他软件时，GLB 自带骨架和两个基础动画，表情与附加动态需要另行接入所附源码。

## 当前模型

| 项目 | 数值或范围 |
|---|---|
| 三角面 | 8,820 |
| 顶点 | 17,640 |
| 网格 | 28 |
| 骨骼 | 28：20 基础骨 + 6 花藤骨 + 2 袖缘骨 |
| 材质 | 1 个顶点色材质，无外部纹理 |
| 表情 | Normal、Happy、Angry、Crying、Scared、Confused、Hungry、Closed |
| 眨眼 | Normal 下自然眨眼，暂停时冻结 |
| 附加动态 | 三组花藤与两侧袖缘，固定步进、阻尼、限角和恢复复位 |

保留棕色蓬松短发、暖棕眼睛、淡紫开襟外套、白色交叠领内搭、喇叭袖、三处兰花状花饰、粉紫垂落花藤、紫色阔腿裤和白鞋。按技能默认规则使用无嘴脸部。后发、衣服背面和简单白鞋依据可见设计作最少推定，未把生成图当作原作真实背面的证据。

## 已执行的检查

- 实际 GLB 载入、索引范围、有限数值、硬边法线、蒙皮权重、静态／绑定姿态一致性。
- 实际模型正、侧、背、斜视的轮廓、衣物分层、袖口、花饰连接、手部和无嘴检查。
- 八表情、颜色隔离、表情挂接，以及 30／60／144 FPS 下的眨眼生命周期。
- Idle／Rig_Test 的播放、循环、暂停与恢复。
- 同一实际模型上的完整原地跑动周期；左右肘腕留在躯干各自外侧，膝盖保持正确屈曲方向。
- 花藤和袖缘的可见轻推响应、停止收敛，以及 30／60／144 FPS、关闭／重启、瞬移、长帧恢复。
- 离线游乐场单人／大厅切换、全局物理开关、批量导入两个同角色测试实例。三个实例均保留本角色物理模块和表情；保存的 HTML 重开后恢复小花园场景、三个实例和全部物理模块。

结果见 `model/character/validation-report.json`、`expression-verification.json`、`browser-integration-validation.json` 和 `visual-review.json`。技术与视觉自检已完成；用户对造型的最终认可仍保留为待评审。

附加动态属于轻量摆动，不包含完整布料自碰撞、任意动作的全身碰撞保证或足底 IK。原地跑动是预览演示；其他引擎接入与大规模多人性能未验收。游乐场的通用掉落按钮属于模板功能，本角色没有进行完整强扰动掉落专项。

## 继续修改与重建

源码和 Three.js 0.180.0 已随 `model/` 提供。进入 `model/` 后：

```sh
npm run build
npm test
npm start
```

预览地址为 `http://localhost:4173/character/rig.html`。`character/model.mjs` 管理几何和语义配色；`rig-export.mjs` 管理绑定与基础动画；`hair-physics.mjs` 管理本角色花藤与袖缘；`expressions.mjs` 保留技能 v5 模板。工程当前版本和需求记录在 `character-spec.json`。

重打包离线页面：

```sh
python3 scripts/build_html.py --project . --output ../花仙子.html --title 花仙子·紫藤花语
```

## 参考图和来源

原插画保存在 `design/source.jpg`；概念稿和标准四视图分别为 `concept-v1.png` 和 `sheet-v1.png`。生成使用内置 imagegen，两阶段实际提示词保存在 `design/prompts.txt`；输入评审和设计交接也随同保存。

模板软件来源：@Douglath 的 `voxel-chibi-character`。已保留 Apache-2.0 `LICENSE`、`NOTICE`、适用范围说明和 Three.js 许可，并在修改源码中注明变化。角色和原插画权利归相应权利人；这些软件许可不替代角色或图片的权利依据。

## 本轮表情深度修复

头顶怒气、汗滴、饥饿闪光已改为从实际头发三角形求覆盖区最大深度，再增加 0.02。图案 x/y、尺寸、描边和眼型／虹膜调色不变；沿用原共享材质，符号绘制时关闭深度写入，绘制后恢复，保留深度测试。

构建与表情回归已通过，静态／骨骼 GLB 与修复前逐字节相同。离线 HTML 和完整包已同步更新。[九图及逐条验收说明](evidence/expression-depth/验收说明.md) 包含三状态各三个要求的视角，另加背面证据。

**纯侧面完整可见这一项未通过**：仅改深度不会改变平面在纯侧面变成侧缘的几何事实。当前保持该限制，没有擅自添加 billboard 或侧向图案。
