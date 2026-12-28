# 世界建筑单栋深度重做工作流（v2）

本流程适用于 `#landmarks` 展区。**核心目标只有一件事：把大部分 AI 消耗集中在读实景图、理解真实构造与修改 Three.js 模型上，让单栋建筑从小细节到大体结构都尽可能还原现实。**

- 取消 169 机位盲拍、逐机位 `inspected` 填表、CSV 行号指纹绑死以及“改一点就要重开新轮次重拍修前”的低效流程。
- 改为 **16 个基础高价值机位（10 宏观 + 2 区域 + 交互热点）+ 按需 4–8 个实景同向/盲区特写**。
- 改为 **自动几何体检（`diagnose.ts`）+ 极轻内环快拍（`iter`/`iter-white`）+ 实景并排/三联拼图（`compare-real.jpg`）+ 极简独立视觉复核（`review.json`）**。

## 0. 默认闭环（不需用户再提醒）

```text
阶段 0：参考包与基线
  spec.md + 本地实景图(refs.json) + diagnose.json + 16 机位 before 截图
        ↓
阶段 1：内环快速迭代（主力阶段，同一 LANDMARK_RUN 目录内直接覆盖）
  Pass 1 宏观白模剪影与比例 → Pass 2 中景结构/洞口退深/零悬浮 → Pass 3 细节与材质光影
  [改代码 → diagnose → iter / iter-white 快拍 → 看 compare-real.jpg 纠偏 → 继续改]
        ↓ 自检满意
阶段 2：外环收口与独立视觉复核
  diagnose.json + after 全拍 + compare-real.jpg / compare-macro.jpg
  → 干净上下文 Reviewer 挑刺 → 有 openDefects 就回阶段 1 修完覆盖重拍 after
        ↓ openDefects = [] 且 review.py accept ok: true
阶段 3：测试、构建与预览交付
```

- **大结构优先**：Pass 1 的整体长宽高比、体块进退、朝向、屋顶曲线和基座高差未与实景对齐前，**不得跳过进入细节阶段，也不得把大结构差异随意拖延**。
- **不以中间产物充当完成**：只有 `review.py accept --landmark <id>` 返回 `ok: true` 且受影响测试、构建和浏览器检查通过，才算该栋完成。
- **暂停**：只有用户明确要求暂停/停止时才可在轮次目录写 `STATUS.md`（标 `paused`、已完成与下一步）。

## 1. 准备与基线（阶段 0）

在项目根目录运行，确认 Vite 实时预览 [http://127.0.0.1:3000/#landmarks](http://127.0.0.1:3000/#landmarks) 已可用。每栋重做使用一个清晰的轮次名，**返工直接留在该轮次目录覆盖重拍，不再开 `r01..r05`**：

```powershell
$env:LANDMARK_RUN = 'hagia-rebuild-v2'
$id = 'hagia-sophia'
$dir = "artifacts/landmarks/local/$env:LANDMARK_RUN"

# 1. 生成 v2 精简机位（schema 3：10 个 macro + 基座/冠部 + 交互热点，约 16 个）
npm run landmarks:views -- $id

# 2. 跑一次修前几何体检 + 修前基线截图（仅约 16 张，十余秒）
npm run landmarks:diagnose -- $id --json "$dir/$id/diagnose-before.json"
python -X utf8 artifacts/landmarks/matrix/capture.py --landmark $id --phase before
python -X utf8 artifacts/landmarks/matrix/sheets.py --landmark $id --phases before
```

### 准备单栋参考包（`spec.md` + `refs.json`）

在 `$dir/$id/` 下写两个极简文件，**开工前一次备好，之后改模型不再反复翻研究表格**：

1. **`spec.md`**（建议 1 页以内，写清）：
   - **目标年代与边界**：建哪个时期/哪部分，明确不含什么；
   - **朝向与基准面**：模型 `+Z` 对应现实哪一面（北/南/东/西），`y = 0` 对应什么标高，单位换算比例（如 `1 unit = 20 m`）；
   - **硬尺寸与数量清单**（按从大到小排列）：总长宽厚/高、层高/跨度/退台、柱数/开间/拱数/窗列、主要塔冠或附属体量，标注权威来源或照片估算口径；
   - **最容易做错的现实特征**（3–5 条）：如哪侧不对称、哪处必须透空/有退深、哪些屋面曲线或扶壁关系最决定辨识度。

   > 仓库已有 `artifacts/landmarks/research/<id>/` 中的 `README.md`、`views.csv`、`components.csv` 可直接当作线索起点，必要时补充官方测绘、建筑图或 Wikimedia 高清实景原图（下载到 `$dir/$id/refs/`，仅放本地 `local/` 目录，**禁止打进公开构建产物**）。

2. **`refs.json`**（供 `sheets.py` 自动生成实景并排/三联对照图）：

```json
[
  { "label": "西立面实景", "ref": "refs/west.jpg", "view": "M-front", "note": "核对主穹顶与双前厅比例" },
  { "label": "西北转角", "ref": "refs/nw.jpg", "view": "M-iso-bl", "note": "核对扶壁、山墙与宣礼塔" }
]
```

> 若实景图角度与默认机位差距较大，在 `$dir/$id/extra-views.json` 补 **4–8 个** 实景同向或盲区特写（如拱底、悬挑底、背面、深窗洞），重新运行 `capture.py` 时会自动带上。每条 `extra-views.json` 字段：
> `[{"id":"E-nw-photo","label":"西北实景同向","purpose":"对照西北转角扶壁与穹顶轮廓","eye":[...],"target":[...],"fovDeg":40}]`

## 2. 内环快速迭代（阶段 1 · 精力重心）

**把大部分时间花在这一步。** 在同一个 `$env:LANDMARK_RUN` 内反复覆盖拍摄，不用写 `decisions.json`、不用重拍 `before`、不用跑 46 栋全馆回归。

按从大到小三个 Pass 推进：

### Pass 1｜宏观骨架与白模剪影（Macro）
- 检查与重构：总长宽高比、主次体块位置与高差、朝向轴线、落地/地形基座、屋顶/穹顶/塔身收分曲线、左右及前后不对称关系。
- 验证：用白模排除材质干扰，直接对照 `compare-real.jpg` 和 `sheet-iter-white-macro.jpg`。
- **过关标准**：四个立面、四个 3/4 轴测、正俯视和贴地仰视的剪影比例与真实建筑明显一致；若重构后包围盒大变，先运行 `npm run landmarks:views -- $id --force` 更新机位。

### Pass 2｜中景空间与受力结构（Meso）
- 检查与重构：真实洞口与退深（避免窗/门贴片）、柱廊/拱券/扶壁/桁架/飞扶壁的准确数量与落地承托、檐底/桥底/悬挑底、楼梯台阶与栏杆连接。
- 验证：先跑 `npm run landmarks:diagnose -- $id`，直接按报告修复所有悬浮件、明显穿插、越界和热点遮挡。
- **过关标准**：`nonFinite = 0`、`floating = 0`（确实因展陈需要分离的构件极少数例外需记入 `waivedDiagnostics`）、`4 <= meshCount <= 160`、真实构件从侧面和底面看厚度与承托成立。

### Pass 3｜细部、遗存与材质光影（Micro）
- 检查与重构：窗棂、栏板、斗拱/脊兽/徽章轮廓、局部残损或后期补石、真实 PBR 颜色/粗糙度/金属度/透明感，同步检查并更新 `src/data/landmarks.ts` 中受影响的热点 `markerPos`/`cameraPos`/`lookTarget` 及文案。
- 验证：复查实体模式及按需加拍 `--phase golden`、`--phase night`、`--phase wireframe`、`--phase explode`。

### 内环快拍命令

```powershell
# 改完代码后秒级体检
npm run landmarks:diagnose -- $id

# 只拍快速迭代图（iter 默认允许覆盖，不校验 before）
python -X utf8 artifacts/landmarks/matrix/capture.py --landmark $id --phase iter
python -X utf8 artifacts/landmarks/matrix/capture.py --landmark $id --phase iter-white
python -X utf8 artifacts/landmarks/matrix/sheets.py --landmark $id --phases iter,iter-white

# 若只想盯某几个改动机位，用 --filter 更快：
python -X utf8 artifacts/landmarks/matrix/capture.py --landmark $id --phase iter --filter E-
```

本栋单元测试随时按需跑：

```powershell
npx --yes tsx --test src/components/landmarks/<相关测试文件>.test.ts
```

> **关于旧测试**：旧断言若与可信实景/测绘证据冲突（例如把旧错误高度或内部拆分数量写死），依据现实证据同步更新为**针对真实变换后几何的断言**，并在提交/交付说明中列明旧值、新口径与依据；禁止为了凑过旧测试而保留错误造型。

## 3. 外环收口与独立视觉复核（阶段 2）

内环自检满意后，只执行一次完整收口：

```powershell
# 1. 生成最新几何体检（accept 会校验 sourceRevision）
npm run landmarks:diagnose -- $id --json "$dir/$id/diagnose.json"

# 2. 拍摄最终 after（如有复核返工，加 --overwrite 覆盖重拍即可，不必开新轮次）
python -X utf8 artifacts/landmarks/matrix/capture.py --landmark $id --phase after --overwrite
python -X utf8 artifacts/landmarks/matrix/verify.py --landmark $id
python -X utf8 artifacts/landmarks/matrix/sheets.py --landmark $id --phases before,after

# 3. 如有材质/光影/拆解大改，按需补拍专项（可选）
python -X utf8 artifacts/landmarks/matrix/capture.py --landmark $id --phase white --overwrite
python -X utf8 artifacts/landmarks/matrix/capture.py --landmark $id --phase wireframe --overwrite
python -X utf8 artifacts/landmarks/matrix/capture.py --landmark $id --phase golden --overwrite
python -X utf8 artifacts/landmarks/matrix/capture.py --landmark $id --phase night --overwrite
python -X utf8 artifacts/landmarks/matrix/capture.py --landmark $id --phase explode --overwrite

# 4. 生成极简 review.json 模板
python -X utf8 artifacts/landmarks/matrix/review.py init --landmark $id
```

### 独立视觉复核（干净上下文）

把以下**最小输入**交给独立复核者（不要灌输长篇建模自我辩护）：
- `$dir/$id/spec.md`
- `$dir/$id/diagnose.json`
- `$dir/$id/sheets/compare-real.jpg`（实景对照三联图/并排图）
- `$dir/$id/sheets/sheet-after-macro.jpg`、`sheet-after-detail.jpg`（以及若有 `compare-macro.jpg` / `compare-detail.jpg`）
- 必要时打开单张原图（`$dir/$id/after/shots/*.png`）

复核者只回答一个核心问题：**从大结构到小细节，有哪些肉眼可见与现实不符、穿帮、悬浮、比例失调或破面的地方？**

填写精简版 `$dir/$id/review.json`（仅约 25 行）：
- `author` / `reviewer`：必须不同（独立复核）；
- `eraAndScope`：复核所依据的年代与范围；
- `comparisonImages`：至少一张真实存在的实景对照图（默认 `["sheets/compare-real.jpg", "sheets/compare-macro.jpg"]`）；
- `macroVerdict` / `mesoVerdict` / `microVerdict`：分别给出宏观骨架、中景结构、细部材质的简短实看结论；
- `controlsAndTests`：记录受影响测试、构建和浏览器控件验证结果；
- `waivedDiagnostics`：若 `diagnose.json` 仍有悬浮项，必须逐条说明合理原因（或用 `all: ...` 统一说明）；
- `openDefects`：所有未修缺陷列表；**非空就退回阶段 1 修复 → 重拍 `after --overwrite` → 重跑 `diagnose` → 再复核**；
- `verdict`：仅当 `openDefects == []` 且真实度达标时改为 `"accepted"`。

最后运行门禁与汇总：

```powershell
python -X utf8 artifacts/landmarks/matrix/review.py accept --landmark $id
python -X utf8 artifacts/landmarks/matrix/summarize.py
```

`accept` 返回 `"ok": true` 即通过。

## 4. 验证与交付（阶段 3）

单栋完成前必跑：

```powershell
npm test
npx --yes tsx --test src/components/landmarks/<本栋测试>.test.ts
npm run lint
npm run build
```

并在浏览器中实际确认该栋：
- 桌面（`1440×900`）与窄屏（`390×844` / `320×700`）无报错、无横向溢出、实际 WebGL 绘制正常；
- 三种材质模式（标准 / 白模 / 线框）、三档光照（日照 / 黄昏 / 夜色）、拆解/复位、热点点击聚焦均正常。

**全馆回归节奏**：
- 单栋深度重做时至少确保 `npm test`、`lint`、`build` 和本栋测试通过；
- 全量 `npm run test:landmarks` 与 46 栋生产子路径回归（`python artifacts/landmarks/matrix/browser-verify.py`）在**每完成 3–5 栋**或准备发布/合入时统一批量跑一次即可（避免每次小改动都消耗大量时间）。

交付时简洁汇报：
- 地标 ID、目标年代与主要修正（按 Macro / Meso / Micro 三层）；
- `diagnose.json` 前后关键指标（mesh 数、三角面、悬浮数、高宽比）；
- `compare-real.jpg` 与预览地址（`http://127.0.0.1:3000/#landmarks`）；
- `review.py accept` 结果、测试/构建状态与仍因缺资料保留的局部简化。

## 5. 工具速查

| 工具 | 作用 |
| --- | --- |
| `npm run landmarks:diagnose -- <id> [--json <path>]` | 秒级几何体检：包围盒、比例、mesh/三角面预算、非有限顶点、退化面、接地与悬浮、热点射线遮挡 |
| `npm run landmarks:views -- <id> [--force] [--legacy]` | 生成 v2 精简机位（10 宏观 + 基座/冠部 + 热点）；`--force` 在包围盒大改后更新 |
| `artifacts/landmarks/matrix/capture.py` | `--phase iter` / `iter-white` 快拍覆盖；`--phase before` / `after --overwrite` 外环配对 |
| `artifacts/landmarks/matrix/sheets.py` | 输出高清拼图 `sheet-*-macro.jpg`、`sheet-*-detail.jpg`、对照图及实景并排/三联图 `compare-real.jpg` |
| `artifacts/landmarks/matrix/verify.py` | 校验相机、渲染状态、非空与像素差分（`changedViews`） |
| `artifacts/landmarks/matrix/review.py` | 精简验收门禁：`init` 生成模板，`accept` 校验 `spec.md` + `diagnose.json` + 实景图 + 独立 `review.json` |
| `artifacts/landmarks/matrix/summarize.py` | 汇总轮次内已执行地标的验收状态到 `summary.json` |
