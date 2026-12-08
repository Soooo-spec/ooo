# 跨部件共面重叠检测报告

生成时间：2026-12-08
检测对象：blue-braid-chibi / model/character/model.mjs → createCharacter()
检测脚本：model/zfight-check.mjs（可重复运行：`node zfight-check.mjs`）

## 方法

遍历全部网格，把三角形变换到世界坐标，找出**不同部件之间**满足以下条件的三角形对：

- 法线夹角余弦 > 0.999（平行）
- 平面偏移差 < 0.002
- 投影到该平面后二维多边形相交

命中的三角形对在同一深度互相覆盖，渲染时深度值相同，按绘制顺序随机胜出，表现为闪烁。

## 结果

三角形总数 3,770，冲突对 69 组、命中三角形若干。按命中数排序的前 22 组：

| 命中 | 部件对 | 采样位置 |
| --- | --- | --- |
| 102 | Bow × Collar | -0.382, 2.210, 0.382 |
| 83 | Cap × Hair | -0.892, 2.465, -0.382 |
| 66 | Braid_L × Braid_R | -0.892, 2.295, 0.298 |
| 64 | Fringe × Hair | -0.808, 2.295, -0.553 |
| 54 | Cap × CapBand | -0.892, 3.485, -0.468 |
| 42 | Cap × Cowlick | -0.127, 3.995, 0.298 |
| 38 | Bodice × Collar | -0.382, 1.785, -0.298 |
| 32 | Sleeve_L × Sleeve_R | -0.278, 2.118, -0.134 |
| 32 | Leg_L × Leg_R | -0.340, 0.090, -0.116 |
| 29 | Badge × Hair | 0.637, 2.465, -0.637 |
| 22 | Bag × Bodice | -0.468, 1.105, -0.382 |
| 20 | CapBand × Fringe | -0.468, 3.315, 0.723 |
| 20 | Hem × Shorts | -0.382, 1.020, -0.298 |
| 19 | Collar × Hood | -0.213, 2.125, 0.298 |
| 18 | Braid_R × Head | -0.723, 2.380, -0.382 |
| 18 | Braid_L × Head | -0.723, 2.380, -0.382 |
| 18 | Bodice × BowTail_L | -0.382, 1.530, -0.382 |
| 18 | Bodice × BowTail_R | -0.382, 1.530, -0.382 |
| 15 | Braid_R × Fringe | -0.808, 2.465, 0.213 |
| 15 | Bow × BowTail_R | -0.043, 1.955, 0.382 |
| 14 | Bow × BowTail_L | -0.043, 1.955, 0.382 |
| 12 | BowTail_L × BowTail_R | -0.382, 1.615, 0.382 |

## 分类处理建议

**A. 左右同名部件互相重叠（Sleeve_L × Sleeve_R、Leg_L × Leg_R、Braid_L × Braid_R）**
不是贴面问题，是两份几何占据同一空间。先查镜像生成时是否漏了符号翻转或 x 偏移，这类必须从生成逻辑修，不能靠偏移掩盖。

**B. 层级贴面（Bow × Collar、Cap × Hair、Fringe × Hair、Cap × CapBand、Bodice × Collar、Hem × Shorts）**
不同部件表面完全重合。改为相交 1 个体素（0.085）而不是面相贴；同部件内部已被剔除的面不要重新生成。

**C. 装饰贴片（Badge × Hair、Badge × Cap、CapBand × Fringe、Bow × BowTail）**
贴片与母体共面。贴片沿其法线外移 0.004–0.006，并设 depthWrite=false、独立 renderOrder。

## 验收口径

修完后重新运行本脚本，A 类必须归零；B、C 类不得高于 0（允许 0.001 级抖动容差需单独说明理由）。
另需正/侧/背三视角近远距离各截一张图，均无闪烁。