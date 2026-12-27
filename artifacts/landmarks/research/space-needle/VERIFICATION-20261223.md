# 太空针塔 · 构件证据核验（2026-12-23）

## 1. 范围、旧研究文件缺口与结论概览

- 对象为 `space-needle`。主参照时点是 1962 年开放的初建主塔、2000 年 5 月开放的玻璃展馆与 2018 年 Century Project 完成后的顶部观景系统；不把 2025 年电梯翻新自动写入 2018 年状态。
- 本栋原来**没有** `README.md`、`components.csv`、`sources.csv`、`views.csv`（目录本身不存在，已用文件检索确认）。按 brief 的已知缺口条款，以 `src/data/landmarks.ts`、`src/components/landmarks/spaceNeedle.ts`、`src/components/landmarks/fidelity/space-needle.test.ts`、[2026-12-18 详细审计](../../local/fidelity-20261218/space-needle/audit.md) 和实际下载的 PDF 为起点，未停工，也未补造旧四件套。`optimization-20261223/space-needle/audit.md` 不存在。
- 因无旧 `components.csv`，本表用 12 个新核查组 `space-needle-audit-01`—`12`（不冒充旧构件 ID），并在本报告第 6 节说明它们与现有材质的对应。`relation_to_existing` 因此是**相对当前模型/旧审计**的关系，不是对缺失旧表的增删。
- 本轮仅新建本目录三份文件。未改 `src/`、模型、测试或旧研究；未提交、未推送、未启动服务器。外网访问均经工作区代理（`HTTP_PROXY/HTTPS_PROXY` 环境 / 工具代理，端口 7897）。
- 共 **8 条来源、49 条核查**：已证实 30、估算 2、未确认 17；关系为一致 9、补齐 18、修正 1、新增 4、保留未知 16、冲突 1。统计从 CSV 重算，统计的不是“已核模型件数”。

## 2. 实际读取的原始来源及限制

- **[A01 官方《Renovation Construction》事实表](https://www.spaceneedle.com/wp-content/uploads/2018/08/Fact-Sheet-Renovation-Construction.pdf)**：2018-08，4 页 PDF；读 GLASS、REVOLVING GLASS FLOOR、STEEL、WORD KEY 全部条目。是 2018 年改造数量/尺寸的主要一手文件；没有围栏外倾角、底部半径、长椅尺寸或竣工坐标。
- **[A02 官方 Century Project 项目页](https://www.spaceneedle.com/renovation/)**：读 PROJECT OVERVIEW、520-foot level、500-foot level 与 Materials and Process。确认外倾围栏/交替长椅/原有三处门加倍/12 台滚筒电机等，**未写倾角数值**。
- **[A03 官方 About 页](https://www.spaceneedle.com/about)**：读首段及 1962—2025 时间线。605 ft 总高、520 ft top house；2023 起电梯现代化、2025 年 Skyliner 全玻璃双层电梯是当前官网信息。它未给 138 ft 飞碟直径。
- **[A04 官方 History 页](https://www.spaceneedle.com/history)**：读 1961、1961-12、2017 等段。基坑 30 ft 深×120 ft across、467 辆搅拌车、1962 年四色命名与 2018 完成后体验；不能用它证实 2023 年屋面刷白。
- **[A05 NISEE 伯克利工程幻灯片图注](https://nisee.berkeley.edu/elibrary/getpkg?id=GoddenF13-15)**：读 Image-GoddenF14 文字，明确“每条腿由 2 根三面管，每管 3 根 36 in 深宽翼缘梁沿翼缘对焊”。是教学档案图注，非施工图；未用缩略图量尺。
- **[A06 ASCE 2024-07-01《Engineers and steel took Seattle’s Space Needle skyward》](https://www.asce.org/publications-and-news/civil-engineering-source/civil-engineering-magazine/issues/magazine-issue/article/2024/07/engineers-and-steel-took-seattles-space-needle-skyward)**：读基础/柱段/核心段（全文 HTML，引用 1962 年 *Special Report* 与 Harold Mansfield）。新增 36 in 宽翼缘梁、90 ft 柱段、A36、三桁架六边形核心、11 ft 空心核心、核心独立基础 24 根锚栓等关键证据。
- **[A07 AISC《Modern Steel Construction》2002-01《Renovating the Space Needle》](https://www.aisc.org/globalassets/modern-steel/archives/2002/01/2002v01_space_needle.pdf)**：读印刷页 24–26 / PDF 页 24–26。15,000 sq ft 两层展馆、1:22 恒坡、内半径 57′-9″、1 in 屋面斜杆、外壁下倾/内壁截锥/独立深灰钢。读的是仓库原有 AISC 原始 PDF；该 URL 复核时返回 403（Cloudflare），所以只按已读 PDF 记录，不把登录/挑战页当正文。
- **[A08 HistoryLink 2013-03-31《Century 21 World's Fair — Structural Engineering》](https://historylink.org/File/10363)**：读 The Space Needle 节；其“72 根 30 ft 锚栓”与 A06 的 31.5 ft 冲突。页面文本许可 CC BY-NC-ND 4.0（不含其图片），只在冲突行使用。
- 另检索到 1962 年 *Pacific Architect & Builder* 的“Space Needle, No. 47”摘要（含 832 阶、3 部电梯、约 500 ft 塔身等）及 2005 年百科快照（25 根避雷针）。**只看到检索摘要，未取得可读全文**；未列为来源、未用其补“已证实”数字。1962 原施工图和 2000/2018 竣工测绘图未取得，是本轮最大限制。

## 3. 新补的数值、布局与数量（按判读优先级）

### 3.1 2000 年玻璃展馆与入口环道
- 官方工程文献确认：**15,000 sq ft（约 1,393.5 m²）的两层玻璃展馆**，2000 年 5 月开放，结构独立于针塔；外壁底部向外倾、内壁为向中心斜的截锥；玻璃/金属屋面，钢构涂深灰（[A07 p.24–26](https://www.aisc.org/globalassets/modern-steel/archives/2002/01/2002v01_space_needle.pdf)）。结构与针塔分离，不是把原三条腿包成承重墙。
- 螺旋坡道**恒坡 1:22、内半径 57 ft-9 in = 17.602 m**，外半径沿程连续变化；屋面有 **1 in（25.4 mm）** 直径斜杆，焊在坡道梁顶作形式支撑（A07 p.25–26）。原文未给圈数、总升程、杆根数、竖梃数或展馆直径。
- 模型 `c01` 的 52.5 m 外径不能由 15,000 sq ft 环带面积反推（环形内外径是两个未知数）；48×2 竖梃、24 根屋杆、72 段一圈坡道仍无原文数量支持。

### 3.2 三根曲线主柱是“18 根梁”而不是实心白柱
- **3 条曲线主柱；每条 2 根三面管；每管 3 根宽翼缘梁**（沿翼缘对焊成三面管并以横隔板加劲）→ **6 根三面管、18 根梁**；每根梁 **36 in 深（914.4 mm）**，材质 **ASTM A36**（[A05](https://nisee.berkeley.edu/elibrary/getpkg?id=GoddenF13-15)、[A06](https://www.asce.org/publications-and-news/civil-engineering-source/civil-engineering-magazine/issues/magazine-issue/article/2024/07/engineers-and-steel-took-seattles-space-needle-skyward)）。
- 柱段**单段 90 ft（27.432 m）、最重 90,000 lb（约 40.8 t）**；每根主柱在**两处**与基础连接（A06）。这比模型“每片腿 44 段等分”更粗；44 段是外观采样，不是施工分段。
- 1962 年最终把腿刷 **Astronaut White**；同次核心 **Orbital Olive**、光环 **Re-entry Red**、sunburst 与 pagoda roof **Galaxy Gold**（[A04](https://www.spaceneedle.com/history)）。这是 1962 原色，不是 2018/2023 全白证据。

### 3.3 中央核心筒与三部电梯
- 不是“六根独立柱”：中央轴筒由 **3 条竖向钢桁架**、用短横杆连接成**六边形**，每一条桁架各运行一部**向外**的电梯；A36 钢，**11 ft（3.353 m）中空核心**（A06）。模型 `coreColumnCount=6` 只能当“平面六角”理解，不能当六根独立钢柱。
- 据此确认的是**3 部外挂玻璃电梯/3 条桁架**的对应；原平面 120°、三部高度错开、轿厢尺寸并未由已读文本给出，仍为模型安排。当前官网另记 2023 开始现代化、2025 年 Skyliner 全玻璃双层电梯——晚于本轮 2018 主参照期（[A03](https://www.spaceneedle.com/about)）。

### 3.4 基础锚栓（最关键的新增/冲突）
- 三主柱基础**共 72 根锚栓，直径 4 in（101.6 mm）、长 31.5 ft（9.601 m）**（A06）。模型总数 72 与 4 in/31.5 ft 同；“每柱 24 根”只是 72÷3 的**估算**，原文未逐柱列数。
- 新增：**中央核心筒的第四个独立基础另有 24 根 3 in×10 ft 锚栓**（A06）。若把两类合称，锚栓共 **96 根**，但直径、长度、基础对象不同，不能把“72 根腿脚螺栓”改成同型 96 根。
- 冲突：HistoryLink 写 **72 根 30 ft 长**（A08）；A06 与 1962 档案转引（旧审计记 31½ ft）一致支持 **31.5 ft**。当前不平均，长度冲突保留到原施工图/订料单。
- 基础坑 **30 ft 深、Y 形三臂各对应一柱**；官方 History 写坑 30 ft 深、120 ft across；每柱在两处连基础（A06、A04）。120 ft 是坑的横向跨度，不是单柱基础直径。

### 3.5 顶部 2018 玻璃系统与 Loupe
- 官方公布总高 **605 ft = 184.404 m**（A03）；顶部 top house **520 ft = 158.496 m**，The Loupe **500 ft = 152.4 m**（A03、A01、A02）。各页未把 605 ft 端点写成“避雷针尖”还是结构顶，模型的“灯顶 184.4 m”口径仍需原立面说明。
- 围栏：**48 块**外摆玻璃，每块 **7 ft 宽×11 ft 高×2.5 in 厚**（2.134×3.353×0.0635 m）、2300 lb；无框，向外倾以贴合塔体；24 张 **Skyriser** 固定在*交替的*围栏上、位于 520 ft 露天层（A01、A02）。**11°** 不在已读官方/工程原文，不能标已证实。
- 若 48×7 ft 做整圈无缝隙圆环反算，底半径 336/(2π)=**53.48 ft≈16.30 m**；这是几何假设下的估算（模型用 0.775R / 16.30 m），不是官方半径。板有圆角、缝或弦弧差时不同。
- The Loupe：**总 10 层玻璃 = 旋转部分 6 层（含可换 scuff 层）+ 下腹 soffit 4 层**，37 t；**12 台 1/4 hp 电机、48 个滚轮**；公开运营 **45 min/圈**，可调 20–90 min/圈。下腹玻璃外表面有 frit 釉纹，由内可透视、由外/地面仰视不透明（[A01](https://www.spaceneedle.com/wp-content/uploads/2018/08/Fact-Sheet-Renovation-Construction.pdf)）。

## 4. 修正的旧说法 / 冲突

1. **核心筒“6 根柱”应改为“3 条竖向桁架+短横杆组成六边形”**；模型 `coreColumnCount=6` 可保留为角数，但描述不应叫六根独立柱（A06，[核查台账](verification-20261223.csv)）。
2. **三对腿（6 根三面管）每个是 3 梁焊成的空心三面管，不是 6 根长方实腹条**；6 是“管数”不是“梁数”，梁总数为 18（A05、A06）。模型的外形与用量级数值仍可读成“双肢”，但截面构造未建。
3. **“6 条外露纵向焊缝”未证实**：三梁沿翼缘对焊+横隔板是结构事实，不等于每条管只有一条外露纵缝。模型 6 条是拟合（A05、A06）。
4. **锚栓长度 30 ft（A08） vs 31.5 ft（A06）并存**；主表的已证实采用 31.5 ft，冲突另立未确认行，不四舍五入成“30 ft”。
5. **42.1 m 飞碟直径未由本轮已读官方/工程来源证实**；不应把它继续当一手测绘值。11°外倾、2023 全白返涂也不由已读官方页证实。
6. 旧审计记的 48 根放射肋、25 根避雷针、16 鼓室窗、24 栏杆柱来自照片/百科；本轮查不到 A01—A08 的配套数量，均改列未确认，不冒充已证实（[见台账](verification-20261223.csv)）。

## 5. 仍未确认的具体字段 + 需要的图号/资料类型

- **飞碟最大直径 42.1 m/138 ft、下腹盘/檐口/光环碗/鼓室的半径、标高与剖面**：需 1961–62 设计立面/剖面，或 2018 改造竣工测绘点云；A01/A03 只给 520/500 ft 层名，不能反推直径。
- **收腰 113.7 m、腿分叉 126.5 m、透镜槽 126–151 m、腰宽约 9.6 m、飞碟下约 18.3 m**：旧值来自单张远景照片；需 Pacific Car & Foundry 柱几何图、施工校正图或正射立面。A05 仅说“约 2/3 高度最窄”。
- **展馆外径 52.5 m、每层 48 竖梃、24 根屋杆、一圈/72 段坡道**：A07 未给；需 KPFF/Callison 的 2000 年施工图、幕墙分格图、坡道展开图或现状测绘。已证实的只有 15,000 sq ft 两层、1:22、内半径 57′-9″、1 in 杆。
- **48 根放射肋、16 格鼓室、24 根屋顶栏杆立柱、25 根避雷针**：需 1962 原顶部结构与 2018 改造竣工图/加工清单；现仅可数照片可见面，不能认全周或总数。
- **围栏 11°、长椅单件尺寸、底环 53.5 ft**：需玻璃幕墙/家具厂家施工详图或现场全站仪测量；53.5 ft 只能按“48×7 ft 整圈无缝”估算。
- **2023 年屋面复白**：已读官方 History/About 未记载，需 2023-05 官方新闻稿、涂装招标记录或同期多向实景；不要把 1962 的 Re-entry Red/Galaxy Gold 或 2018 的现状混作 2023。
- **2025 电梯改造后的状态**：A03 只给“全玻璃双层”；若研究目标延伸到 2025，需另查电梯工程页与竣工记录，不能沿用 2018 的三单层轿厢细节。
- 优先取得资料顺序：① 1961–62 原设计图/柱与基础施工图；② 2000 KPFF/Callison 展馆竣工图；③ 2018 Olson Kundig/Hoffman 玻璃与屋面放样图；④ 现状正射照片/点云；然后再决定模型参数。

## 6. 模型当前最明显但不能证实的近似（只记录，不改）

- `spaceNeedle.ts` 用 `legRadiusAtY`、`legPairHalfAngleAtY`、`LEG_FORK_Y=126.5` 和三段幂函数控制腿形；44 段、曲率/分叉、锥形收腰是从照片拟合。它把 6 根三面管画成 6 根实腹矩形条，且为它们各加 6 条“外露纵缝”；不能当历史制作图（[模型源码](../../../../src/components/landmarks/spaceNeedle.ts)）。
- `coreFloors=16`、每层 6 角柱/环梁/连续 X 撑、3 条双轨与 3 轿厢高度错开，是把“3 条桁架六边形+11 ft 空洞+3 外挂电梯”的具体化；原文没有 16 层或等高/错层约定。
- `UNDERBELLY_RIB_COUNT=48`、`LIGHTNING_ROD_COUNT=25`、鼓室 16 梃、屋顶 24 柱、坡道 72 段、屋杆 24 根、竖梃 48×2，是代码或近照清点/等分，不在本轮原始文字依据里。
- `BARRIER_BASE_R` 由 48×7 ft 周长反算并写为 0.775R；`BARRIER_TILT_DEG=11`、`SAUCER_R=42.1/2`、`WAIST_Y=113.7`、`DECK_Y=158.5` 中仅 520/500 ft 标高有 A01–A03 支持，42.1/113.7/11°仍缺原始图。
- 模型把主要壳/腿/光环涂成同一白漆并设 `whiteRoofSince='2023-05'`；本轮只读到 1962 原色和 2018 玻璃系统，未读到 2023 复白文件，应保留为待核实。

## 7. 三文件口径与复核说明

- [sources-20261223.csv](sources-20261223.csv)：8 条来源 A01–A08；因无旧来源表，编号从 A01 起，无 Sxx 可沿用。全部 `accessed_date=2026-12-23`；读取程度为 `原页全文`（A07 为仓库内下载的原版 PDF，403 已在 reuse_notes 说明）。A08 是 CC BY-NC-ND 4.0 文本，其余许可不明，保留原出版方权利，未下载转载受限图版。
- [verification-20261223.csv](verification-20261223.csv)：49 行；`metric` 仅用七值；`status` 仅 已证实/估算/未确认（30/2/17）；`evidence_ids` 均为来源表内 ID，`source_url` 均对应表内 URL；数值都写单位/起算或回算口径和定位。组件 `space-needle-audit-01`—`12` 为 12 个核查组，对应：01 展馆、02 展馆坡道/屋杆/幕墙分格、03 核心筒、04 电梯、05 钢腿/焊缝/涂装、06 锚栓与基础、07 飞碟/Loupe、08 2018 围栏、09 Skyriser、10 鼓室/屋顶栏杆/1962 屋色、11 避雷针、12 尖塔。
- `已证实`只指“来源正文明确且可定位”，不代表本轮自行测绘到 mm；`估算`只有 48×7 ft 反算半径与每柱 24 根均分两项；其余不能从已读原文闭合的均以 `未确认` 明示。此报告和台账供主代理复核，**不构成改模型授权**。
