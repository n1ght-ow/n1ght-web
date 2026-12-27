# 世界建筑逐栋建模与验收

本流程适用于 `#landmarks`。先按[建筑专项要求](../../../LANDMARKS-OPTIMIZATION-PROMPT.md)定义目标范围，再按下面的顺序逐栋执行。历史机位与照片保留在原轮次。新工作由建模者和独立复核者共同完成。

## 0. 默认强制闭环（不需要用户再提醒）

以下闭环适用于本展区**任何可见改动**：加细节、升级整体造型、改材质、灯光、相机或热点。不要等到用户说“返工”或“再验一下”才做。

```text
证据复核 → 决策/差异表 → 修前基线 → 修改 → 修后同机位复拍 → verify 配对与告警
      ↑                                                               ↓
      └── 返工：改模型 → 新轮次重拍修前/修后 ←── 实景对照超容差 / 告警未解释 / openDefects 非空
                                                                      ↓ 全部一致且 openDefects=[]
                                            review.py accept（ok:true）→ summary.json accepted:true
```

- **不得用中间产物充当完成**：拍了前后图、写了 `audit.md`/`result.json`、在 `remaining` 里记了差异，都还不算完成。只有 `review.py accept` 返回 `ok: true`（`review.json` 的 `verdict: accepted` 且 `openDefects: []`）并在 `summary.json` 中 `accepted: true` 才算。
- **实景对照是必经关**：每项 `change` 至少一张“实景／修前／修后”三联图，并记录年代、视向、同名点/配准、实测值、残差与容差。同机位前后图只证明改动生效，不能证明改得对；`verify` 只验机位、渲染与配对，不代替实景比对。**超出容差或画面仍不一致 → 返工。**
- **返工要开新轮次**：新的 `LANDMARK_RUN`，先以上一轮修后（即本次修改前）的状态重拍修前，再改、再拍修后；机位沿用同一计划（含 `extra-views.json`），旧轮次原样保留。工具拒绝在同一轮次覆盖不同 revision 的截图，不要绕过。
- **暂停**：只有用户明确要求暂停／停止才可停在中间态；在轮次目录写 `STATUS.md` 标 `paused`、已完成与下一步。没有用户指示时，未通过就继续返工，不得自行收尾。

## 1. 准备一次可复拍的工作

在项目根目录使用 Node 22.12 以上、Python 3、Pillow、Playwright 和本机 Chrome。先确认 [Vite 预览](http://127.0.0.1:3000/#landmarks)实际可用。复用本机服务，记录当前版本、未提交改动、预览地址和设备。为能补拍的旧版本保存含当前修改的源码副本和锁文件，避免仅依赖提交号。所有角色使用同一轮次名。每次新建模或更换机位选新目录。

```powershell
$env:LANDMARK_RUN = 'temple-review-01'
$id = 'temple-of-heaven'
$dir = "artifacts/landmarks/local/$env:LANDMARK_RUN"
$m = 'artifacts/landmarks/matrix'
python -X utf8 artifacts/landmarks/research/validate_verification_20261223.py --landmark $id --inventory --output "$dir/evidence.json"
npm run landmarks:views -- $id
python "$m/verify.py" --landmark $id --plan-only
```

省略地标 ID 时生成全部 46 栋。已有机位文件会保留。**每个新轮次必须先显式设置新的 `LANDMARK_RUN`**（未设置时工具直接报错，不会沿用旧轮次）。所有本地文件在 `local/<轮次>/` 下。资料校验默认严格执行，`--inventory` 只允许在保留问题清单的前提下继续调查。研究资料有缺口时按栋处理。不要把历史索引的“已证实”直接当施工尺寸。

## 2. 先找证据，再定目标

从 `LANDMARKS` 和构建入口追到实际建模函数。读本栋核验简报、来源和主张表，补读原页、图纸、带出处的实景。先标出目标年代、建筑边界、正向、测量起点和单位换算。逐项确认编号、原页位置、能证明的具体字段。不同年代或基准的数值不能直接平均。核实前保留原始记录，新增证据另记来源和复读日期。

按实景和模型建立对应点。先用主体轴线、檐口、柱脚和门洞找同方向并校准视点，再比对局部轮廓、宽高比、构件间距、遮挡与接合。记录图像日期、朝向、镜头畸变和遮挡。透视图只在能说明尺度和参照平面时量取比例，优先用同平面至少三个可辨点，另用独立视角核对。变换后的几何、独立图纸与实景图提供不同证据。每项精度单独标注。

- 原页正文或图版明确支持目标年代的事实，才可作直接依据。可见数量不推成全栋数量，局部构件不推成重复件。只有摘要、失效链接或引用错位时列待查项。
- 对原始测绘尺寸用同起止点量测。对估算注明参照、取点、方法和误差区间。冲突逐条记录差别和取舍。证据不足时保留简化并说明需要的原图或图号。
- 先处理轮廓、相对位置、数量及承托，再处理连接、开口、材料和装饰。无明确差异可以保留现状。不要为凑改动数添加细节。

## 3. 机位与补拍

每栋默认 169 个机位，近景占 96 个。全馆默认 7,774 个机位，前后各一张共 15,548 张。机位数量是覆盖起点，目标是否可读须逐项判断。

| 范围 | 数量 | 用途 |
| --- | ---: | --- |
| 远景 | 49 | 2.5°、15°、30°、45°、60°、75°、90° 分别取 12、12、8、8、4、4、1 个方位。相邻环错开，俯视固定朝向。核对全貌、落地和相邻体量。 |
| 中景 | 24 | 基座、立面、冠部各 8 个方向，核对开间、转角、退台及相邻构件关系。 |
| 近景 | 96 | 全部热点加实际几何表面候选，共 32 组。各组有定位、侧向进深、接合处仰视或俯视三种观察方向，组内两两夹角至少 18°。 |

生成器在变换后的三角面取样，按方向和高度筛选，优先分散构件和观察接合部。候选目标可能仍被遮挡。逐栋核对真实主立面与局部坐标，+Z 为 0°，+X 为 90°。远景仰角相对底座水平面，近景仰角相对目标点。默认画布 1060×836，桌面视口 1440×900，DPR 1，垂直视野 40°。

**按建筑追加专项近景。** 每项修正至少两张读得清的局部图，既交代位置又能看清进深、接触或反面。桥底、悬挑、深拱、檐下须看底面，长桥与长城分段，庭院和塔群看内外侧，高楼核对幕墙和退台。重点实景尽量还原摄影方向。角度偏差会改变结论时补同向机位。疑似闪烁或穿插沿相邻方向加密至 7.5°，必要时连续环绕。

在修前拍摄前将补充视角保存到 `$dir/$id/extra-views.json`。坐标为当地模型坐标，下面仅示范字段。用真实几何及来源校正坐标。

```json
[{"id":"E-stairs-east","label":"东阶栏板","purpose":"检查阶口与栏板断口","evidence":"temple-of-heaven:11","eye":[6.3,0.78,0.4],"target":[5.17,0.18,0],"fovDeg":40}]
```

```powershell
python "$m/review.py" init --landmark $id
python "$m/capture.py" --landmark $id --phase before
python "$m/verify.py" --landmark $id --before-only
python "$m/sheets.py" --landmark $id --phases before
```

检查每圈和各组画面，回看原图。目标被挡、主件落在画外、相机在实体中或无法看清接合的机位应调整或补拍。将对应原因、补拍 ID 和复验结果写入审计。新机位应在同一修前版本和修后版本下配对。机位变更时使用新轮次。`--resume` 仅用于相同源码、地址、机位和阶段的中断恢复，复用前检查图片摘要。`--filter`、`--limit` 适合试拍或附加模式，不能代替完整矩阵。

## 4. 逐条建模决策

初始化生成 `claims.json` 和 `decisions.json`。键为地标 ID 加核验 CSV 行号，指纹绑定行内容及引用来源。先填写 `period`、`scope`、`datum`、`builder`（建模文件名）、`author`。所有修正、冲突与来源违规行均要有决定，其他实际改动也要补入对应行。保留指纹，重新取证后在新轮次复核。

- `defer` 填 `reason` 与 `needed`，说明缺口或待处理事项，不能据此修改模型。
- `keep` 或 `change` 填 `reason`、直接来源编号 `source`、页图定位 `locator`、构件 `part`、实测 `before`、目标 `target`、量测方法及单位 `measurement`、允许误差 `tolerance`、至少两张局部图的 `views`。冲突填 `resolution`，估算填 `method` 与 `uncertainty`。数量与尺寸使用数字，已证实数量的公差为零。
- `change` 再填 `reference`，其中 `url` 是实景或图纸原页，`period` 为年代，`direction` 为视向，`anchors` 为配准点，`limits` 为限制。`test` 填仓库相对路径 `file` 与准确测试名 `name`。先写断言，确认旧模型能暴露差异，再修改模型。旧断言对错误口径或内部拆分有硬编码时，先独立核实依据，再同步改为对实际几何关系的测试。

```powershell
python "$m/review.py" prepare --landmark $id
```

通过后按已核定项建模。先改结构与连接，复核反面和遮挡，再补材质。记录复测的 `after`，包括落点、单位和误差。变更须兼顾落地、法线、剖面、白模、线框、拆解和资源释放。不要把照片直接贴到模型上。合批、拆分或重命名后复验实际几何及交互。

## 5. 复拍、测试与独立复核

```powershell
python "$m/capture.py" --landmark $id --phase after
python "$m/verify.py" --landmark $id
python "$m/sheets.py" --landmark $id
python "$m/review.py" tests --landmark $id
npm test
npm run test:landmarks
npm run lint
npm run build
python artifacts/landmarks/verify-catalogue.py --browser-only --production http://127.0.0.1:4187/night-web/ --output "$dir/production-verification.json"
python "$m/review.py" inspect --landmark $id
```

使用实际构建产物提供生产子路径。单栋试跑可在浏览器命令追加 `--landmark $id`，集成回归覆盖全部 46 栋。浏览器检查三个视口的绘制、横向溢出、错误和桌面三种材质切换后的像素变化。另用真实控件复验热点、环绕、缩放、拆解、复位和受影响的键盘操作。涉及材质与光照时用 `--phase white`、`wireframe`、`golden`、`night`、`explode` 配合 `--filter` 复查重点机位。性能用同环境比较构建时间、首帧、稳态与阴影帧，记录异常和复测结果。纯复验无改动时跳过逐条 `tests`，保留全量回归。

截图脚本使用正常页面和浏览器内取景探针。机器检查计划、实际相机、视口、镜头、渲染状态、文件完整性和前后配对。中心射线首次命中、透明边缘及遮挡只提供排查线索。相同版本复拍也会出现细微像素噪声。逐张核对原图，按实景、修前、修后比对构件，记录角度和变化。缺少对应实景的角度只能评价渲染和几何。

独立复核者先看原始依据和修后图，自己记录结论，再阅读建模者的解释。`inspect` 生成待填写的 `review.json`。写入独立身份 `reviewer`、先行观察 `independentObservation`、控件与性能记录 `controls`、`performance`，逐机位填写 `inspected`，逐条填写 `checked`，逐个核实 `warnings`。有遮挡时写清补拍和证据，未解决的问题列入 `openDefects`。只有复核完成且无未处理缺陷时才填写 `verdict: accepted`。脚本检查记录一致性，身份与现场观察仍由项目负责人复核。

对近处遮挡告警，在 `replacements` 中将原机位 ID 映射到同轮另一张无遮挡、夹角至少 18° 的局部机位。优先选同组有效角度，若仍无法看清同一构件则新增专项机位并重拍。复核者应在 `warnings` 中写明替代图为什么足以判断。

`review.json` 还包含 `comparisons`：每个 `action: change` 的决策必须填入本轮的三联图路径（“实景／修前／修后”，相对仓库或轮次目录），文件不存在或留空时 `accept` 不通过。三联图只存在于本地档案，不得打进公开产物。逐项实景对照超出容差、告警解释不清或 `openDefects` 非空，都回到修改与复拍返工；不得带着未处理缺陷填写 `accepted`。

建模者保留 `audit.md`、`result.json`，后者至少包含 `id`、`decisionDigest`、变更和遗留项。用 `inspect` 输出的摘要绑定本次文件。数据、源码、测试或图片变化后重新复验。最终运行：

```powershell
python "$m/review.py" accept --landmark $id
python "$m/summarize.py"
```

汇总重新读取磁盘文件，分别报告计划数、有效配对、告警、独立验收及待补证据。只有逐栋验收通过才能标记本次范围完成。资料未确认项仍应如实列出。全量历史卡片检查通过 `python artifacts/landmarks/verify-catalogue.py --research-only` 单独执行。历史卡片缺口不应阻断实际浏览器回归。

## 6. 状态、暂停与接续

- 轮次状态写到 `artifacts/landmarks/local/<轮次>/STATUS.md`：`in-loop` / `paused` / `accepted`。逐栋验收后再跑 `summarize.py`，以 `summary.json` 的 `accepted` 为准；`in-loop`／`paused` 都不是完成。
- 只有用户明确要求暂停／停止才可写 `paused`：写暂停日期、完成的阶段、未完成阶段和下一步。暂停不等于完成，不得计入 `accepted`。
- 证据缺口按 `defer` + `needed` 记录（缺哪张原图、图号或哪个方向），不阻断其它可核实修正；**已证实应改而未改**算未完成，不能记成 `remaining` 就交付。
- 恢复同一轮次：仅在源码、机位、阶段都未变时用 `capture.py --resume`。源码改过、机位改过或已出过修后图之后的返工，一律开新的 `LANDMARK_RUN`：以上一轮修后状态为修前基线，重拍修前／修后，完整重做对照与复核。
