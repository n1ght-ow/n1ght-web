# 世界建筑单栋深度重做 · 任务说明（v2）

本文件配合 [WORKFLOW.md](WORKFLOW.md) 与 [LANDMARKS-OPTIMIZATION-PROMPT.md](../../../LANDMARKS-OPTIMIZATION-PROMPT.md) 使用。

## 1. 给其他 AI 的启动指令（直接复制使用）

```text
请严格按 artifacts/landmarks/matrix/WORKFLOW.md（v2 单栋深度重做工作流）彻底重做 `<landmark-id>`。
把大部分精力集中在读实景图、分析真实建筑构造和改 Three.js 模型本身：
先对齐大结构白模剪影与比例（Pass 1），再做中景空间层次、洞口退深与零悬浮（Pass 2），最后补细部、材质光影与热点（Pass 3）。
完成后用独立视觉复核跑通 review.py accept（ok: true），跑通相关测试与构建，保持预览可访问。
```

## 2. 建模者（Builder）简报

1. **先备轻参考包，再动代码**：
   - 在 `artifacts/landmarks/local/<LANDMARK_RUN>/<id>/` 写 `spec.md`（目标年代、朝向、基准面、从大到小硬尺寸与数量、最容易做错的 3–5 个特征）；
   - 收集 4–8 张高质量实景/图件放到 `refs/`，写入 `refs.json`（关联对应机位 ID）；如有默认 16 机位看不到的盲区或经典实景角度，写入 `extra-views.json`（4–8 个即可，别堆数量）。
   - 跑一次 `npm run landmarks:diagnose -- <id>` 与 `capture.py --phase before` 留底。
2. **集中精力做三轮内环迭代**：
   - 使用 `capture.py --phase iter`、`--phase iter-white` 和 `sheets.py --phases iter,iter-white` 在同目录反复覆盖快拍；
   - **Pass 1（宏观）**：白模剪影、高宽比、退台、屋顶曲线、朝向、前后不对称。未对齐不进 Pass 2，禁止把明显大结构错误留着不做；
   - **Pass 2（中景）**：洞口真实退深、柱廊/拱券/扶壁/桁架真实数量与承托、桥底/悬挑底、台阶栏杆接合。以 `diagnose.ts` 实现零非有限顶点、零未解释悬浮、mesh 数 4–160；
   - **Pass 3（微细）**：构件轮廓、局部遗存差异、PBR 材质与日/昏/夜光照、热点 `markerPos`/`cameraPos`/`lookTarget` 校准。
3. **测试跟着现实走**：发现旧测试硬编码了错误尺寸或旧拆分，依据 `spec.md` 的权威依据同步改为对变换后真实几何的断言，并在总结中说明口径变化。
4. **收口交付**：跑 `diagnose.json`、`after --overwrite`、`verify.py`、`sheets.py` 和 `review.py init`，交给独立复核者。有缺陷直接回内环修完覆盖重拍 `after`，不要另开一堆 `r01..r05` 轮次目录。

## 3. 独立视觉复核者（Reviewer）简报

保持干净上下文，**先看图和体检数据，再看建模者文字说明**。仅需阅读：
- `spec.md`（目标年代、方向与尺寸基准）
- `diagnose.json`（预算、非有限顶点、悬浮、热点遮挡）
- `sheets/compare-real.jpg`（实景对照）
- `sheets/sheet-after-macro.jpg`、`sheets/sheet-after-detail.jpg`（及必要时的 `compare-macro.jpg` / `compare-detail.jpg` 与原尺寸 PNG）

只专注检查真实度，**不写 169 机位流水账**：
1. **Macro**：四向立面、3/4 轴测、顶视和贴地仰视的体量比例、屋顶曲线、退台、前后左右不对称是否与实景一致？
2. **Meso**：窗门是否真有退深？柱廊/拱券/扶壁/悬挑数量和受力落地是否合理？有无穿模、破面或悬浮？
3. **Micro**：细部轮廓、材质颜色/反光、热点位置是否合理？`diagnose.json` 报告的悬浮项是否真的修清或有正当理由豁免？

把缺陷直接写进精简 `review.json` 的 `openDefects` 并保持 `verdict: "pending"`；确认无肉眼可见硬伤后填好 `macroVerdict`、`mesoVerdict`、`microVerdict`、`controlsAndTests`，设 `verdict: "accepted"`，`openDefects: []`。最后由项目运行 `review.py accept --landmark <id>` 验证 `ok: true`。
