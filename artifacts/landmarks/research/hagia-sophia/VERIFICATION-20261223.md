# 圣索菲亚大教堂 · 构件证据核验简报（2026-12-23）

地标 `hagia-sophia`。本批只做研究与记录：未改模型代码、网页、测试或依赖，未提交、未推送、未启动服务。仅写本目录三份新文件。

## 目标年代与范围

- 目标：532–537 查士丁尼主体；558 年主穹顶塌落后重建为更高、带 40 道肋的穹顶（S03）；四角宣礼塔为奥斯曼分期增建；并记录 2023–2026 年可核实的外部修缮结果。范围沿用 README 的“今日永久外部”：主体、双前厅、后殿、两座大半穹顶与四个侧龛半穹顶、四主墩与帆拱、南北山墙与扶壁、四座宣礼塔。室内、陵墓、喷泉与施工罩棚不在范围。
- 口径：S01 的 100 m 是“后殿至外前厅西墙外皮”；69.5 m 是南北总宽；55.60 m 是室内地面至穹顶最高点。官方英文把 31.87（N–S）／30.86（E–W）写成 “radius”，但同页又说 “diameter of approximately 32 meters”；本表只把这组数当“跨度估算”，不把原文误词直接改成已证实。

## 实际读过的来源与限制

- **S01** 土耳其文旅部 [Hagia Sophia](https://muze.gen.tr/muze-detay/ayasofya)：本轮直读原页全文。100 × 69.5 m、穹顶 55.60 m 与直径约 32 m、104 柱（下 40／上 64）、四座宣礼塔、西南／西北同组塔称 60 m、帝王门 7 m 均在原页；原页**没有**“40 窗”句。
- **S03** Archnet [Hagia Sophia](https://www.archnet.org/sites/1989)：原站本轮返回 429，经 Internet Archive 2025 快照读同一页全文；快照地址见 `sources-20261223.csv` 的 `reuse_notes`。得到 nave 73.5 × 69.5 m、两个前厅各 9 个十字拱开间、40 肋与 40 窗、穹顶基线 32.2／32.7 m 等。
- **S05** Columbia / Ousterhout [Hagia Sophia: Dome](https://projects.mcah.columbia.edu/medieval-architecture/htm/or/ma_or_discuss_hs_dome.htm)：直读全文；帆拱与东西大半穹顶、`exedrae` 侧龛。该页只有 105 tons/m² 一个数字。
- **S06** VGM [2025-11-24 修缮公告](https://www.vgm.gov.tr/news/ongoing-works-at-the-hagia-sophia-grand-mosque-continue)：原站 TLS 失败，经 Wayback 快照读全文；确认 2023 年起第二阶段更换主穹顶外铅层、临时钢构罩棚。**S08** VGM [2026-04-28 东北塔完工公告](https://www.vgm.gov.tr/news/northeast-minaret-of-the-hagia-sophia-grand-mosque-completed)：同样经快照读全文；411 块石、26 皮台阶、木构 `külah`、铜质 `alem`。
- **S07** 本地 holdout（Stegop，2010-08-15，[Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Agia_Sofia_seen_from_Northwest_51.jpg)，CC BY-SA 4.0）：本轮打开 1200 × 922 图版查看；可见主穹顶铅肋、深色鼓座窗带与一座清楚可见的单阳台宣礼塔，其余塔被遮挡，不能数全。
- **A01** GOARCH [The Church of Hagia Sophia](https://www.goarch.org/-/the-church-of-hagia-sophia)：原站 403，经 Wayback 2025 快照读全文。给出四主墩／四帆拱、40 窗、南北山墙各 12 窗（下 7＋上 5）、四角小 conchs；也给出与其他来源冲突的整体尺寸（见下）。
- **A02** Clayton DeKorne，*A Vision of the Hagia Sophia*，St. John's College 学生刊物 *Energeia*（Spring 1987），[校档 PDF](https://digitalarchives.sjc.edu/files/original/9a1bd1f4ebcf822d658d63161cff4eff.pdf)，印刷页 34（PDF 第 20 页）：本轮读全文相关页；五门四窗、5 门／5 门／9 门、内外前厅比例与帝王门比例均出自此页。属二手描述。
- 限制：Van Nice 1963《Architectural Forum》PDF（usmodernist，117 MB）本轮下载到 71.8 MB 时主动停止，**未读正文**，故未列为证据；Mainstone、Van Nice 1965 原书与 2023–2026 年修缮图纸均未取得。经 Wayback 读取的页面快照地址都记在来源表 `reuse_notes`。

## 新补的数值、布局与数量（按重要度）

1. **两道前厅与入口序列**：1987 年现状西外墙为五门四窗——中央三门、两端各一门，两对窗夹在中央门组与端门之间；外前厅到内前厅为五道**等距**门；内前厅到中殿为三组三门＝九门；内前厅宽、高约为外前厅两倍；中央帝王门宽为侧门两倍、高多三分之一。[A02 印刷页 34](https://digitalarchives.sjc.edu/files/original/9a1bd1f4ebcf822d658d63161cff4eff.pdf)
2. **前厅分格与坡道**：每个前厅有九个十字拱开间；内前厅比外前厅高且约两倍宽；内前厅南北各有坡道（cochliae）上画廊。[S03 Architecture 段](https://www.archnet.org/sites/1989)、[A01](https://www.goarch.org/-/the-church-of-hagia-sophia)（均经快照）
3. **南北山墙大窗**：每面 12 扇，两排——下 7、上 5；南北合计 24 扇。旧 components c06 的“拱窗数量未确认”已补齐。[A01 正文第 2 段](https://www.goarch.org/-/the-church-of-hagia-sophia)
4. **鼓座与穹顶**：底圈 40 扇单拱窗；558 年后重建的穹顶以 40 道肋加固，窗位于肋间。[S03](https://www.archnet.org/sites/1989)、[A01](https://www.goarch.org/-/the-church-of-hagia-sophia)。S01 在本轮原页**没有** 40 窗句，证据应改列 S03／A01。
5. **平面量级**：主殿（nave）东西长 73.5 m，含侧廊总宽 69.5 m；把 100 m 总长与 73.5 m 主殿长分开。[S03](https://www.archnet.org/sites/1989)。穹顶基线直径：纵轴 32.2 m、横轴 32.7 m；穹顶离地 56 m（取整）。[S03](https://www.archnet.org/sites/1989)
6. **结构件数**：四主墩、四帆拱、四拱；东西各一大半穹顶，四角各一侧龛 conch。[S03](https://www.archnet.org/sites/1989)、[S05](https://projects.mcah.columbia.edu/medieval-architecture/htm/or/ma_or_discuss_hs_dome.htm)、[A01](https://www.goarch.org/-/the-church-of-hagia-sophia)。A01 称每主墩基底约 100 m²（只给约略面积）。
7. **柱**：104 根，下层 40、上层 64；柱与大理石多取自古城，另有埃及 8 柱承穹顶；白／绿／粉／黄大理石产地见原文。[S01 Architecture/Dimensions 段](https://muze.gen.tr/muze-detay/ayasofya)
8. **宣礼塔**：四座；西南、西北两座相同塔称 60 m；东南为砖塔，断代为 Mehmed II–Bayezid II；Bab-ı Hümayun 侧塔“或由”Sinan 在 Selim II 时建；西南／西北由 Sinan 在 Murad III 时建。[S01 MINARETS 段](https://muze.gen.tr/muze-detay/ayasofya)。东北塔 2026 年完工公告：上部拆建 411 石＋26 皮台阶、下部加固、木构锥顶保护、铜质顶饰重涂层后原位复位。[S08](https://www.vgm.gov.tr/news/northeast-minaret-of-the-hagia-sophia-grand-mosque-completed)
9. **扶壁分期**：西北立面的飞扶壁可早到 9–10 世纪；南／东南扶壁为 Andronicus II 初 13 世纪增建，后经奥斯曼修。[S03](https://www.archnet.org/sites/1989)。S01 又说 Murad III 时由 Sinan 在两侧增建扶壁——所指部位或范围可能不同，本表记为冲突、未确认。
10. **S07 图版观察**：主穹顶为放射肋铅壳，鼓座窗带呈深色齿环；清楚可见的一座塔有一圈阳台。图版不足以逐道数肋、数窗或数全四塔阳台。[S07 图版](https://commons.wikimedia.org/wiki/File:Agia_Sofia_seen_from_Northwest_51.jpg)

## 修正的旧说法

1. **“S01 给 40 窗”不成立**：本轮直读原页未见该句。40 窗改由 S03（“forty windows, located between supporting ribs at the base”）与 A01（“forty single-arched windows”）支撑。旧 `sources.csv` 的 S01 `proves` 与相关证据归属应下修。
2. **穹顶 31.87／30.86 m**：官方原文写 `radius`，同页又给 “diameter of approximately 32 m”；按跨度解读是推断，旧行归为“已证实”过强。本轮在 verification 中记为 `估算`／`修正`，并并列 S03 的基线直径 32.2／32.7 m。
3. **中央方间“约 31 m”**：旧 components 记 `已证实`；本轮在已读来源中没有找到独立的墩间净跨实测，改为 `未确认`／`保留未知`。需要 Van Nice 平面或新的实测图。
4. **宣礼塔高度**：旧行说各塔高度待测。本轮确认西南／西北同组塔 60 m（官方紧随“SW/NW 相同”的一句）；东北、东南绝对高度仍无来源。
5. **宣礼塔顶饰“金饰”**：至少东北塔官方明确顶饰 `alem` 为铜质、修复后重涂层；锥顶 `külah` 为木构。模型统一用金色金属表现只是近似。
6. **不要采用 A01 的整体尺寸**：该页另称 77 × 79 m、穹顶 62 m、直径约 33 m，并引 Van Nice 说中殿宽 38.07 m、侧廊各 18.29 m（三段相加 74.65 m，与 69.5 m 总体宽度矛盾）。这些与 S01 冲突，本轮记为 `未确认`／`冲突`，仅作需查原书图版的线索。

## 仍不能证实（具体缺口与所需资料）

- 四主墩长宽、墩间净跨，及每墩“约 100 m²”的准确起算面——需 Van Nice 1965 平面、墩身实测剖面。
- 55.60 m 内冠之外的屋面外皮最高点与阿莱姆（alem）顶端高度——需屋顶剖面／立面实测。
- 历史“四十肋”有据，但**现状外露铅皮肋是否恰 40 道**、铅片宽与搭接——需屋面正射或逐条点云。
- 两座大半穹顶和四个侧龛半穹顶的直径、起拱高、壁厚——已读来源只有结构描述，无尺寸。
- 南北主扶壁的座数（旧审计按照片说每侧 2 座）、断面、各层级高度与年代归属——需南北立面与平剖面；S01/S03 的年代说法只能并列。
- 南北山墙以外，侧廊双层窗的总数、窗宽、窗台、间距；鼓座 40 窗的宽高与窗间肋宽——需立面测绘／正射。
- 双前厅进深、窗台高、门净宽与拱券尺寸——目前只有门的数量和比例；需实测平面与立面。
- 后殿平面半径、高度与“上下两排各 3 窗”——需东立面图或测绘。
- 104 根柱的柱高、柱径、柱距与逐柱位置——需柱列测绘。
- 东北、东南宣礼塔绝对高度；四塔是否每塔一圈阳台（照片只清楚显示一座）；四塔中心坐标——需总平面与立面测高。
- 外墙灰泥的年代、厚度和分层（目前只凭照片判读）；铅皮厚度亦无。
- 检索摘要另见“西墙现仅一窗为原构、原状或更多门”的说法（俄文综述转引 Schneider／Strube／Mainstone），本轮未打开该文，只作线索、未入台账；要确认须查 Strube 1973、Mainstone 的相关页和 Van Nice 图版。

## 模型当前最明显但不能证实的近似（只记录，不改）

- 代码把主墩间净跨做成 29.70 × 30.88 m、把中央方间说成“约 31 m”；该数值没有本轮可引的独立实测。
- 代码用 31.87 × 30.86 m 做穹顶内跨、55.60 m 做内冠，外铅壳与顶饰另有约数；外部绝对高度没有来源。
- 40 窗、40 肋、山墙 7＋5 窗的数量有据；但窗宽、窗台、间距与肋宽均为代码近似。
- 模型每侧 2 座、每座 4 级的扶壁（共 4 座主扶壁）来自旧摄影估算，本轮未能用文字直证；S01 与 S03 的修建年代也不一致。
- 四塔高度 60／60／62.6／57.9 m、各塔 x/z 坐标、20／16 面塔身与顶饰高度均为代码参数；只有西南／西北 60 m 有官方文字，其余高度与坐标未证实。
- 外墙赭粉灰泥与铅皮的分层仅由照片判读；模型材质不等于测得的材料或厚度。
- 前厅的 5／5／9 门序与 A02、S03 吻合，但门宽、窗台等仍是代码参数；104 根柱只作档案数量，README 明确逐柱布局未纳入。

## 三文件口径

- `sources-20261223.csv`：13 列表头，8 条来源——沿用 S01、S03、S05、S06、S07、S08 六个旧 ID，新增 A01、A02；所有新来源 2026-12-23 实际读取。Wayback 快照在原 `url` 的 `reuse_notes` 中注明；许可均未确认再分发，未复制受限图版。
- `verification-20261223.csv`：12 列表头，**59 行**，覆盖 c01–c11 全部 11 个旧构件。`status`：已证实 40、估算 3、未确认 16；`relation_to_existing`：一致 23、保留未知 14、新增 11、补齐 7、冲突 2、修正 2。`metric` 只用允许的六类（尺寸 21、数量 20、材料 7、范围 5、排列 4、接合 2）。
- 本文件：按“新补—修正—未解—模型近似”列证据；数值的起算面、原词与年代写在 verification 的 `unit_and_reference`、`claim_value` 和 `notes`。`已证实` 仅指已读来源明确陈述；`估算` 指来源为约数或本轮推断；`未确认` 包括来源矛盾。未改旧研究文件、模型文件、其他地标目录。
