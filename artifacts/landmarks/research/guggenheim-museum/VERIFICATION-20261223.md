# 古根海姆博物馆（guggenheim-museum）· 构件证据核验

日期：2026-12-24（任务批次 2026-12-23）· 只读现实资料，未改模型、网页、测试或依赖

## 0. 范围与旧资料缺口

- 对象：纽约第五大道 1071 号 Solomon R. Guggenheim Museum。主馆 1943 年委托、1956 年动工、1959-10-21 开放；1992 年由 Gwathmey Siegel 加建并修复的十层石灰岩附楼（A01、A05）。核验以赖特原馆和 1992 加建为范围，不把 1992 年后的临时展陈构造计入。
- 任务开始时，本栋旧四件套（`README.md`、`components.csv`、`sources.csv`、`views.csv`）**不存在**，因此没有伪造旧行号或旧来源 ID；按 brief 用 `guggenheim-museum-audit-01`…`-audit-11` 新建构件核查号，并保留 `audit-01` 等与原 builder 网格的映射（见 §6）。
- 现况读取：`src/data/landmarks.ts` 的 guggenheim-museum 卡片（2802–2828 行起）、`src/components/landmarks/guggenheimMuseum.ts` 全文件、`architectureBuilders.ts` 的 dispatch、`local/fidelity-20261218/guggenheim-museum/audit.md`（只作模型现状线索，不作现实证据）；`local/optimization-20261223/guggenheim-museum/` 不存在。

## 1. 实际读取的来源与限制

| ID | 来源与原页链接 | 读到什么 / 限制 |
| --- | --- | --- |
| A01 | [Frank Lloyd Wright and the Guggenheim New York](https://www.guggenheim.org/about-us/architecture/frank-lloyd-wright-and-the-guggenheim)，业主官网 | 页面为脚本渲染，读其内嵌 JSON 正文；确认 1943 委托、1956 动工、1959-10-21 开放、inverted-ziggurat、spiral ramp rising to a domed skylight；**没有定量尺寸** |
| A02 | [Shine On: The History and Vision behind the Guggenheim’s Iconic Skylight](https://www.guggenheim.org/articles/checklist/shine-on-the-history-and-vision-behind-the-guggenheims-iconic-skylight)，业主官网 2014-10-03（2024-05-13 更新） | 读 WordPress 正文第 2–3 段；天窗跨度、离地、分区、玻璃总数和层构造均在此 |
| A03 | [Threshold（Bishop Chantel Wright 语音导览文字稿）](https://www.guggenheim.org/audio/track/threshold)，业主官网 2020-09-02 | 读文字稿第 4–7 段：入口玻璃旋转门、7.5 ft 低顶、4 ft 青铜圆徽、圆厅 96 ft、1/4 英里六层坡道 |
| A04 | [Architecture of the Solomon R. Guggenheim Museum](https://artsandculture.google.com/story/architecture-of-the-solomon-r-guggenheim-museum-solomon-r-guggenheim-museum/wAUxLGZeShvfKw?hl=en)，馆方与 Google Arts & Culture | 读 “Small Rotunda” 面板：48 ft across × 48 ft high、恰为主圆厅一半、1988 年前作办公室 |
| A05 | [Architectural Record, October 1992](https://www.architecturalrecord.com/ext/resources/archives/backissues/1992-10.pdf)，本次读全刊原文 PDF | pp.102–103 Wiseman 评论；pp.104–105 **Charles Gwathmey 署名文章**；p.106 修复施工说明；p.109 新画廊说明。用于附楼、石灰岩、tartan、gunite、天窗层次；**135 ft 原句属于 1968 Taliesin 附楼，不是 1992 新楼** |

- 只记录文字与页号，未转载受限图片、PDF 页面或图纸。A02/A03/A05 的许可均未确认开放；来源表逐条写明版权归属。
- 政府档案本轮**未成功打开**，故未写入 `proves` 或任何已证实数值：LPC 1990 指定报告（LP-1774 等）在代理链上 TLS 握手失败，Jina 只回空白 iframe；NPS 2005 提名（NRHP 05000443）的 S3 链接 403，NRHP 文本入口仅为“尚未数字化”占位页。它们仍是下一步最该补的图。
- 旧审计引用的 1994 年《Arquitectura》n300（pp.107–123）COAM PDF 本次已打开：17 页是 “The modern movement and beyond” 等其他文章，未找到 Guggenheim 文章，故**不采信**旧审计据其写下的 2 ft/6 ft 细分、4 列/12 列/17 皮、4 条横窗与 5×8 幕墙。未把这些数字当已证实。

## 2. 新补的数值、布局和数量（按重要性）

1. **主圆厅高度与内部坡道**：A03 第 6–7 段明确 “skylight, or oculus, 96 feet above us”“quarter-mile concrete ramp in a widening six-floor spiral coiling up to the skylight”。96 ft=29.26 m，与模型 2.93 u（1 u=10 m）取整一致；六层和约 402 m 是原文口径，**不是**外立面的五道带或 5.2 圈。
2. **天窗**：A02 第 2 段：Over 90 ft above the rotunda floor、spanning 58 ft（17.68 m）；`twelve sections`，共 `169 sections of glass`，每 pie slice 14 片再加 `one polygonal cap`。每区 4/4/3/3 的 4 排细分原文未提，不能把 14 的分配当来源事实。其结构为 `concrete structural supports … extend down through the building as web walls along the perimeter`，不是模型所用的深色金属肋。
3. **玻璃层构造**：A02 第 3 段为金属框、外两层玻璃、内一层玻璃；A05 p.106 补 1992 替换：双层夹层玻璃（clear + textured、UV/低辐射中间膜）与单层 textured lay-light，中间 **18 in** 空气层并置气候控制。Fisher Skylights 于 1956–59 安装（A02）。
4. **小圆厅 Monitor**：A04 明确 “exactly half the size of the main rotunda—**48 feet across by 48 feet high**”；A05 p.105 称 four-story small rotunda，说明其为赖特原设计、1988 年前作办公室。A05 p.105 还确认**小圆厅北立面玻璃墙**俯瞰原馆形体；A05 p.109 只提小圆厅弧形窗被替换。
5. **1992 石灰岩附楼**：A05 p.102 称 ten-story "background" slab，1992 年夏开放；p.104–105 说原址是场地东北角的 1968 Taliesin 附楼，新楼**沿用其柱与基脚**；p.109 称新画廊是 **35-foot by 100-foot building**，二层与五层各设两层通高展厅，合计约 **30,000 sq ft**，旧混凝土柱穿过新展厅。外皮为石灰岩与 tartan 图案，母题来自赖特的 4 ft/8 ft 网格（pp.102–105）。
6. **入口与地面徽章**：A03 第 4 段入口门是 **glass revolving door**，前厅顶 **7.5 ft**；第 5 段入口地面青铜圆徽 **4 ft 宽**，铭文 “Let each man exercise the art he knows—Aristophanes” 并带地球浮雕。这些是该馆现况可用的一手描述，模型没有对应细节。
7. **1992 修复工艺**：A05 p.106 圆厅墙为 **gunite sprays on plywood forms**，1992 年除旧面层、加泡沫玻璃保温与新抹灰；并揭开当年因封闭第七层坡道而封板的周边天窗（plural，但未给数量与坐标）。

## 3. 修正的旧说法 / 与当前模型的冲突

- **附楼宽度**：原文 p.109 明写新画廊楼为 **35 ft 宽**；代码 `annexW=0.98 u` 即 9.8 m≈32.15 ft，且 `widthFeet:32`。台账记 `已证实 / 冲突`。旧审计称 NPS 提名给 32 ft，本轮没打开该文，不合并口径。
- **135 ft 高度不能直接算给 1992 新楼**：A05 p.104–105 的原句是 1968 Taliesin 附楼 “wider … than the Wright design by 10 feet (35 feet versus 25 feet), but equal in length (100 feet) and height (135 feet)”。本轮没有读到新楼 135 ft 的原文；因此模型 `bodyHeightFeet:135`、`41.15 m`、`42.5 m` 总高均为 `未确认 / 保留未知`，需 2005 NPS 提名、DOB 竣工图或正确版 1994 文章补证。
- **承重网墙材料**：A02 是 concrete structural supports；模型把该组做深色金属（wroughtIron）并标 webWalls。若取混凝土本意，应记 `已证实 / 修正`，不能把模型深色肋当现实材料。
- **入口门型**：A03 说玻璃旋转门；模型是 4 个玻璃滑动门开间。记 `已证实 / 修正`；但未取得门扇数量图纸，不能直接把模型改为“1 扇旋转门”。
- **旧 1994《Arquitectura》引用不可用**：该 PDF 本次读到的是其他文章；此前写下的 2 ft+6 ft、4/12 列、17 皮、4 条横窗与 5×8 幕墙在此轮无法确认，台账全部记 `未确认 / 保留未知`，不删除旧记录、不改旧文件，只在本轮明确不采信。

## 4. 仍不能证实的字段与需要补的图

- **主圆厅立面**：外立面可见 5 道白带、总 5.2 螺旋转、白带 2.64 m、凹窗约 0.9 m、底/顶半径 12.2/16.6 m——官方文字均未给；需 **LPC 1990 指定报告（LP-1774）的立面/剖面页、原始施工图或实测展开立面**。官方仅给六层内部坡道与 1/4 英里，不能换算 5.2 圈。
- **径向结构细部**：30°等分、12 道 exact 计数、36 根细钢梃、12+24 分法未证；需 **天窗结构图/竣工剖面**。A02 只足以支撑“约 12 个分区由下延混凝土 web walls 承接”。
- **天窗轮廓**：模型穹顶高 1.9 m、五段折线剖面与同心环分排未证；需 **天窗原设计剖面或测绘**（跨度 58 ft 已证）。
- **屋台三块小天窗**：模型 3 块未证；A05 只说复数 perimeter skylights 重开。需 LPC/NPS 的屋顶平面与小屋台照片；数量、位置和尺寸目前只能保留未知。
- **小圆厅上两层**：是否悬挑、第三层 16 个 scallop 窗瓣、第四层 24 根竖梃、1.42 u 方形露台旋转 45°、六角碟顶、24 瓣檐底、六角楼梯井是否到 48 ft，均未证；需 **1992 官网竣工立面/屋顶平面与 LPC 描述**。48 ft × 48 ft 与四层已证，但不能用它们推出这些分格。
- **附楼窗与网格**：西立面 4 条横缝窗（每窗 5 梃）、南北 2 幅 5×8 玻璃幕墙在 8–10 层、8 ft 网格内 2+6 ft 细分及 4/12 列/17 皮，均未证；需 **原 1994 文章、经确认的 NPS 2005 提名（含持续页号）和 DOB/竣工立面**。A05 仅补“北向网格玻璃墙存在”。
- **入口与基座**：桥下凹入 2.6 m、门洞宽度、四扇滑动门、4 盏筒灯、雨棚与桥前高、基座西南 5 樘两分格窗及角度均未证；需 **入口层平面/剖面、西南弧墙展开立面**。A03 可补旋转门、7.5 ft 前厅和 4 ft 圆徽。
- **前庭与文字**：前庭 3 组同心圆金属环、2 道弧形种植池/铜扶手、桥面 27 个金属字母、红方块签名和 4 行铭牌均未从所读来源得到；需 **LPC 景观/艺术品条项、入口高清正射照片或馆方档案**。不要把室内 4 ft 圆徽当作铺地圆环证据。

## 5. 模型当前最明显但不能证实的近似（只记录，未改）

- `SPIRAL_TURNS=5.2`、`visibleBands:5`、`SPIRAL_BAND_H=0.264`、`turnRise=0.358`、底/顶半径 1.22/1.58 u（加外挑 0.068 u）、`ROTUNDA_H=2.93`：高度 96 ft 有依据；**圈数、白带数与带宽是作者对实景的近似**。
- `DOME_RADIUS=0.884`（58 ft）有依据；`domeProfile` 的高度/曲线、`oculusRows=[4,4,3,3]`、36 段同心环与 12 根主肋的分段细节无来源；3 块 `terraceSkylight` 的数量无来源。
- Monitor 的 `MONITOR_RADIUS=0.56`、`MONITOR_ROOF_R=0.8`（约 16 m 檐口）、`monitorArcBays=16`、24 根四层竖梃、`BoxGeometry(1.42).rotateY(π/4)`、24 瓣 soffit、六角屋顶与 `sill/height` 分层都是模型近似；已证只有 48 ft 宽×高、四层和原设计用途。
- `annexW=0.98` 与 `widthFeet:32` 和 1992 原文 35 ft 冲突；`annexD=3.0`（30 m，约 98.4 ft）接近 100 ft；`annexCourses/frontColumns/sideColumns` 为按 8 ft 模块的数组取整，属模型几何结果，未证；`ANNEX_BODY_H=4.115`、`ANNEX_H=4.25` 的总高依据不足；屋顶设备屏、4 条横窗的 5 梃、5×8 幕墙等是外观近似。
- 入口 `entranceRecessDepth:0.26`、`entryBays=4`、4 盏筒灯、`medallions` 3 组、两道 arc planters、`frieze` 27 字母与 444 小块、红方块签名和铭牌只在旧审计/代码里存在，本轮无现实来源；入口旋转门与 7.5 ft 前厅则正好说明模型把入口处理成四扇滑动门的近似不可靠。

## 6. 三份文件口径与构件映射

- `sources-20261223.csv`：5 条新来源 A01–A05，全部 `view_level=原页全文`（A01 读内嵌正文；A05 读原 PDF 文本层）；无 `检索摘要`、无失效链接入表。`accessed_date=2026-12-24`，许可未确认，不转载图版。A05 的 `page_figure` 使用原刊页码并同时注 PDF 页。
- `verification-20261223.csv`：**42 条数据行（另加表头）**，分 11 个 `guggenheim-museum-audit-nn` 组件组：`已证实 24`、`估算 1`、`未确认 17`。关系：一致 13、补齐 4、新增 3、修正 2、冲突 1、保留未知 19。`metric` 仅用 `位置/尺寸/数量/排列/接合/材料/范围` 中的实际值（本表用到 位置、尺寸、数量、排列、材料）；`evidence_ids` 全部可在来源表对上；每条未确认都写明查过哪里、模型假设值和缺什么图。
- 构件号不是旧 `components.csv` 行号（旧表缺失），仅是本次按 brief 的 `<id>-audit-nn` 新编，禁止当旧 ID 引用：
  - `audit-01` 主圆厅：`c03-inverted-ziggurat-spiral-rotunda`、`c03-spiral-expansion-joints`；
  - `audit-02` 高窗带与结构：`c04-continuous-clerestory-ribbons`、`c04-radial-structural-webs`；
  - `audit-03` 穹顶天窗：`c05-oculus-dome-skylight`、`c05-twelve-spoke-oculus-ribs`、`c05-oculus-secondary-mullions`；
  - `audit-04` 屋顶平台：`c05-oculus-roof-terrace`、`c05-oculus-three-terrace-skylights`；
  - `audit-05` 小圆厅：`c06-monitor-small-rotunda`、`c06-monitor-ribbon-windows`、`c06-monitor-scalloped-semicircle-panes`、`c06-monitor-window-mullions`；
  - `audit-06` 小圆厅屋顶：`c06-monitor-square-terrace`、`c06-monitor-hexagonal-saucer-roof`、`c06-monitor-lozenge-soffit`、`c06-monitor-roof-stair-shaft`；
  - `audit-07` 附楼体量：`c07-1992-limestone-annex-tower`、`c07-annex-roof-mechanical-screen`；
  - `audit-08` 附楼开口：`c07-annex-stone-grid-courses`、`c07-annex-west-slit-windows`、`c07-annex-glass-screens`、`c07-annex-window-mullions`、`c07-annex-screen-mullions`；
  - `audit-09` 入口与基座：`c01-fifth-avenue-plinth`、`c02-base-drum-and-fifth-avenue-bridge`、`c02-lobby-entrance-glazing`、`c02-entrance-vestibule-frames`、`c02-entry-soffit-downlights`、`c02-base-drum-two-pane-windows`、`c02-base-window-frames`；
  - `audit-10` 前庭构件与地面徽章：`c01-terrazzo-sidewalk-medallions`、`c02-curved-entrance-planters`、`c02-planter-bronze-handrails`；
  - `audit-11` 入口文字：`c02-fifth-avenue-frieze-lettering`、`c02-wright-cohen-signature-plaque`、`c02-wright-red-square-signature`、`c02-wright-cohen-signature-inscription`。
- 未做任何 `src/`、网页、模型、测试、依赖修改，未提交、未推送、未启动服务器。三文件之外无写入交付物；核对后只做本地语法/字段校验。
