# 独立厅 Independence Hall · 逐栋构件证据核验（2026-12-23）

## 0. 摘要与起点

- 本栋无旧 `README.md`、`components.csv`、`sources.csv`、`views.csv`，也无 `optimization-20261223/independence-hall/audit.md`；按简报以 `src/data/landmarks.ts`、实际 builder `src/components/landmarks/independenceHall.ts` 及 `fidelity-20261218/independence-hall/audit.md` 为现状起点，未改任何旧文件。
- 台账覆盖 builder 中 26 个 `add(...)` mesh 分组件、55 条核查。`status`：已证实 29、估算 9、未确认 17；`relation_to_existing`：一致 31、保留未知 18、修正 4、冲突 1、补齐 1。
- 最有价值的发现：总高 168 ft 7¼ in、十级分层、砖塔/木尖塔分工和 1828 年重建均有官方原文；主楼“decked gable roof”、现钟亭悬 1876 Centennial Bell（不是 Liberty Bell）、连廊每侧三拱，均指向旧记录或模型的具体偏差；主块长度 107 ft 与 105 ft、烟囱座数、现状钟盘直径仍未闭合。

## 1. 目标年代与范围

- 主楼 1732 年开工，无塔部分 1748 年完工；砖塔 1750–1753 年，1828 年 William Strickland 建现木尖塔；现翼楼与两连廊是 1896–1898 年仿 18 世纪外观重建，替换 1812 年 Mills 办公楼。目标为这一**现状外观**（1828 尖塔 + 1898 复原翼廊）。
- 不纳入：1750s 约 120 ft 初代尖塔（1781 已拆）、1776 年翼楼外木棚、1812 年办公楼、室内十层空间细部。塔基三层 + 木尖塔的现状分层依 A04。

## 2. 实际读取的原始来源及限制

- **A01** [Steeple of Independence Hall](https://www.nps.gov/places/steeple-of-independence-hall.htm)（NPS，2022-08-12 更新）：Quick Facts 与 Original/Strickland 两段。原文读的是文字，未复制图版。
- **A02** [Architecture of Independence Hall](https://www.nps.gov/inde/learn/historyculture/places-independencehall-architecture.htm)（NPS，2021-12-01）：Exterior、Tower and Steeple 两节。
- **A03** [Tower and Steeple FAQs](https://www.nps.gov/inde/learn/historyculture/tower-faqs.htm)（NPS，2022-08-12）：高度、10 级、砖塔/木尖塔年代。
- **A04** [Independence Hall: International Symbol of Freedom](https://www.nps.gov/articles/independence-hall-international-symbol-of-freedom.htm)（NPS Teaching with Historic Places，2007）：Reading 2 与 Visual Evidence Photo 1 caption。
- **A05** [Cultural Landscapes Inventory 2023: Independence Square](https://irma.nps.gov/DataStore/DownloadFile/699211)（NPS，2023，112 页）：Existing Conditions 第 80 页段与 Criterion C（引 NR draft 2023 Sec.7）。
- **A06** [The Bells and Clocks of Independence Hall](https://www.nps.gov/articles/000/bells-and-clocks.htm)（NPS，未注日期）：Liberty Bell、Isaiah Lukens Clock、Centennial Bell and Thomas Clock 三段。
- **A07** [Independence Hall: Architecture Change Over Time](https://www.nps.gov/inde/learn/historyculture/places-independencehall-architecture-changeovertime.htm)（NPS）：1898 节及插图说明。
- **A08** [Independence Mall Cultural Landscape Report, Appendix D](http://www.nps.gov/parkhistory/online_books/inde/independence_mall_clr.pdf)（NPS，1993）：仅 web_search 检索摘要，未读原 PDF。
- **A09** [The Independence Hall Group in Philadelphia](https://www.archive.org/download/sim_architectural-record_1913-07_34_1/sim_architectural-record_1913-07_34_1.pdf)（The Architectural Record，1913-07）：仅检索摘要，未读原 PDF。

限制：NPS/LOC 原域在本机代理下 TLS 握手失败，A01–A07 经 `r.jina.ai` 文本网关读取原页文字；未复制图版。A08/A09 仅为检索摘要级线索，相关行已如实限定。HABS PA-1430 本地文本只有 73 行封面/收录信息、无尺寸；本轮经网关取 tile.loc.gov PDF 也仅得约 1,835 字符封面，未取得测绘图或说明，故未作为尺寸证据。

## 3. 新补的数值 / 布局 / 数量（按优先级）

- **总高与分层**：168 ft 7¼ in = 51.390 m（模型 51.4 m 一致）；塔与尖塔共 10 级，依次 Tower Stairhall、Pendulum Room and Caretaker's Apartment、Clock Room、Steeple Beginning、Dial Room、Observation Landing、Cupola、Roof of the Cupola、Lantern、Spire。（A01/A03）
- **材料分工**：塔身砖（1750–1753），尖塔木构（1828）；`The tower is brick; the steeple is the wooden part`。（A01/A03）
- **平面/立面尺寸**：主块“two-story, nine-bay Georgian brick structure measuring 107 feet by 45 feet”（A05 引 NR draft 2023 Sec.7）；同批 NPS 建筑页/教学文又写“105-foot long main block, two covered arcades, and two 50-foot long wing buildings”（A02/A04）。两说并列，不平均。
- **北立面细部**：每窗上方有一块大理石墨拱心石；一二层之间有 marble panels；有雕花木檐口；屋顶木栏杆横跨烟囱之间。（A02/A04）
- **南立面**：有一扇 Venetian/Palladian 大窗；立面装饰较北面简；砖塔居南立面正中，上为 wooden steeple + three-story brick base。（A02/A04/A05）
- **建筑群**：两条有顶连廊、两座各 50 ft（15.24 m）长翼楼，五段式平面；连廊为 open triple-arch arcades（每侧3拱，共6拱）。（A02/A04/A08）
- **重建年代**：1896–1898 年市政府以仿18世纪翼楼、连廊替换 1812 年 Mills 办公楼；今日外观基本为 1898 年所见。（A07）
- **钟**：四面各一钟面（four faces）；1828 年 Lukens 钟为四面铜盘，每面直径 8 ft（2.44 m）；1876 年起为 Seth Thomas 钟（6,000 lb，1926 年加电动上弦）。（A01/A04/A06）
- **钟**：现亭内是 1876 Centennial Bell，重 13,000 lb，Meneely-Kimberly 铸，返炉重铸后放回至今报时（A06）。Liberty Bell 1753 年悬于初代尖塔，1781 后移至砖塔顶层，1846 裂、1852 取下（A06）。

## 4. 修正或冲突的旧说法

1. **主楼屋顶形制**：A05 引 NR draft 为“decked gable roof and balustrade”，A09 亦说每个 gable end；模型对象名 `c04-main-hipped-slate-roof` 及 `hippedGeorgianRoof` 是四坡顶 → 应记 **修正**。翼楼仍为 low, hip-roofed（A09），不冲突。
2. **钟亭里的钟**：模型 `c06-belfry-liberty-bell` 把 Liberty Bell 放入 1828 年八角钟亭，与 A06 冲突；该处自 1876 年为 **Centennial Bell**（1 座，13,000 lb）。Liberty Bell 已在 1852 年取下。应 **修正** 名称与历史叙述；形体可留作近似。
3. **连廊拱数**：旧共享文案写“五孔”，模型 `ARCADE_ARCHES=3` 已对；A08 说 open triple-arch arcades（每侧3拱，共6拱），记 **修正**，并提醒共享数据文案仍待改（本轮不改）。
4. **主块长度**：NR draft 引文 107 ft 对 NPS 页 105 ft；旧审计/模型取 107×45 ft 换算，故只对 A05 一致，对 A02/A04 是 **冲突**，未判定。
5. **端部烟囱**：模型每端1座、共2座；1913 年检索摘要称 `triple chimneys with arch-joined tops at each gable end`（按字面每端3座）。官方页只说“between the chimneys”（复数），不能定案 → **保留未知**，需测绘图。
6. **钟盘直径**：8 ft 只适用于 1828–1876 年的 Lukens 铜盘；现用 Seth Thomas 盘径/材质无原文。模型盘半径 0.165u（直径3.3 m）不能用旧盘 8 ft 校正 → **保留未知**。
7. **初代尖塔**：约120 ft、1750–1753 初建、1781 拆，且无钟；模型取 168 ft 7¼ in 的 1828 尖塔与现状口径一致，勿与初代混用。

## 5. 仍不能证实的具体字段 + 需要的资料类型

- 主块 107×45 ft 与 105 ft 之争：需 HABS PA-1430 的 **北/南立面、平面、剖面测绘图**核对量测起止面。
- 砖塔平面/高度（模型 0.98u 见方、2.08u 高、上层 0.80u）、三层层高：需 **南立面、塔身平面及塔剖面测绘图**。
- 烟囱座数/排列：需 **屋顶平面图** 或高分辨率正投影照片；1913 文字不足以定每端1或3座。
- 现状四面钟盘直径、盘面材质、小时刻/指针数：需 **NPS 保护报告/钟表博物馆藏品记录/钟面大样**；8 ft 是旧盘数字。
- 栏杆柱数（模型每长边56根）、北立面17块窗拱心石与9块饰板、翼楼每角8皮角石、12拱心石+16垫石、66樘普通窗、4樘翼楼门：均需 **门窗/栏杆/石饰大样或逐面立面图**；现多为照片估算或模型值。
- 门洞、窗洞净宽高：需 **HABS 门窗大样或实测图**；A02/A04 无论文数字，旧审计 2.6 m 是比例估算。
- 主楼屋面覆盖板材、尖塔屋面材质、翼楼是否板岩、檐口线脚：需 **保护工程报告、材料检测、施工说明或清晰近照**。
- 广场铺地、北入口台阶与铁扶手：属景观/入口小件，A05 为景观专册但本轮未读其铺地细节，记未确认。

## 6. 模型当前最明显但不能证实的近似（只记录，不改）

- 主块 32.6×13.6 m（接近 107×45 ft 换算的 32.61×13.72 m，但 NPS 105 ft 也给 32.00 m 一说）；端墙 4 扇上部窗、翼楼 18 樘/翼窗等由代码自记。
- 砖塔 towW=0.98u（9.8 m）、brickTowH=2.08u（20.8 m）、上层 0.80u（8.0 m）；钟案 clkW=0.74u（7.4 m）、高 0.78u（7.8 m）——均无已找到的文字/图纸直接支撑。
- 钟亭半径 belfryR=0.335u（直径约6.7 m）、高 0.62u（6.2 m）、8 面每面一拱；文字证实八角，未证实8拱数与尺寸。
- 钟盘半径 0.165u（直径3.3 m）、12 个时刻、浅色盘面；无现状文字依据（旧盘8 ft，盘面铜）。
- 屋顶栏杆每长边56根、每端5根，ridgeLen=2.64u（26.4 m）；红砖/石/木/板岩/铜/金的色相与粗糙度是材质分层近似；檐口齿饰数也未证实。
- 翼楼 15.4×11.6×8.8 m（A02/A04 只给50 ft长）、5 开间、底层4窗+中门、4 门；塔顶圆瞳窗（8辐射窗棂）、山花券窗、钟台四角瓮、8拱亭、12拱心石+16垫石、9饰板、北门平头双扇等均属照片判读或形体近似。

## 7. 三文件口径说明

- 目录无旧 `components.csv`，故台账 `component_id` 统一为 `independence-hall-` + builder 的 mesh ID（如 `independence-hall-c02-central-georgian-brick-hall`），共 26 个，与 builder 一一对应；无额外 `<id>-audit-nn` 行。
- `sources-20261223.csv` 序号为 A01–A09（无旧 sources.csv，不存在 Sxx 冲突）；`view_level` 分别为原页全文（A01–A07）与检索摘要（A08–A09）。`accessed_date` 均为 2026-12-23。
- `verification-20261223.csv` 只用 位置/尺寸/数量/排列/接合/材料/范围 中的 位置、尺寸、数量、排列、材料、范围（本轮无可靠接合证据）；status 只用 已证实/估算/未确认，relation 只用 一致/修正/补齐/保留未知/冲突/新增。照片计数、比较换算写 估算；无来源的模型常数写 未确认，不伪装精度。
- 本阶段只新增上述三份文件；未改 `src/`、模型、旧研究/旧审计文件，未提交、未推送、未启动服务器。
