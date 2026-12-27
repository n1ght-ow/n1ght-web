# 罗马斗兽场 Colosseum · 构件证据核验（2026-12-23）

**目标年代与范围**：以现状遗址为基准，同时区分三类对象——弗拉维期原建外环、看台与地下结构（A05 记 Vespasian 始建、Titus 80 年落成、Domitian 补 ad clipea）；19 世纪两端扶壁（A02）；2026 年南侧 ambulatory 修复铺面（A01）。本次只做研究与记录：未改模型、`src/`、既有研究文件，未提交、未推送、未启动服务器。

## 一、实际读取的来源与限制

- **A01**：[Colosseum: Enhancement and Revitalization of the Southern Ambulatory Areas（技术说明，英文 PDF，6 页）](https://colosseo.it/sito/wp-content/uploads/2026/03/SCHEDA-TECNICA-STEFANO-BOERI-INTERIORS-ENGLISH.pdf)，Parco archeologico del Colosseo / Stefano Boeri Interiors，2026-03。读全文：南侧拱号范围、crepidine 台阶、铺面、印记、考古窗、编号板。
- **A02**：[Colosseo（官方 restauri 页）](https://colosseo.it/restauri/colosseo/)，官方，页脚 ©2026。读全文：扶壁归属与年代、北侧上部标高 30–48.5 m、用材。
- **A03**：[La vita nel Colosseo durante il Medioevo. #1](https://colosseo.it/opere/la-vita-nel-colosseo-durante-il-medioevo-1-le-domus-e-le-cryptae/)，官方，2021-03-13。读全文：北侧现存 33 跨。
- **A04**：[La Cavea del Colosseo e la Terrazza del Belvedere](https://colosseo.it/mirabilia/la-cavea-del-colosseo-e-la-terrazza-del-belvedere/)，官方，2018-12-05。读全文：76 个带编号拱门、北侧仍见 29 个、五级看台分区。
- **A05**：[Amphitheatrum Flavium（Platner & Ashby, 1929，LacusCurtius 转录）](http://penelope.uchicago.edu/Thayer/E/Gazetteer/Places/Europe/Italy/Lazio/Roma/Rome/_Texts/PLATOP*/Amphitheatrum_Flavium.html)。读 pp.7–9：外轮廓、拱与墩尺寸、阁层窗/盾、托座、墙距、cavea、arena、地下石墙等。
- **A06**：[Noemie M. Prevost，Il velario negli anfiteatri romani，GUP 2025，pp.159–206](https://gup.unige.it/sites/gup.unige.it/files/2025-12/Studi_e_ricerche_di_architettura_ebook_0.pdf)。读 p.191：240 托座、540 m 周长（转述 Cozzo 1931）。
- **A07**：[Al Colosseo apre un nuovo settore espositivo negli ipogei（新闻稿）](https://colosseo.it/sito/wp-content/uploads/2025/07/Ipogei_mostra-spettatori_cartella-stampa-1.pdf)，官方，2025-07-16。读全文：东/西地下展区、观众 5 万余人。

**访问限制（如实记录）**：本机代理 7897 可用，但 `colosseo.it` 直连时 TLS 握手失败（curl 35、Python SSL EOF）。因此 A01 用 Wayback Machine 的 2026-03-18 存档 PDF 读取，A02–A04、A07 用 r.jina.ai 文本代理读取，A06 由 GUP 官网下载，A05 由 LacusCurtius 原页读取；逐条写在 `sources-20261223.csv` 的 `reuse_notes`。`view_level` 记「原页全文」，不是搜索摘要。旧 S01–S03 失效入口本次未复测；S04–S06 是非官方/百科、只作线索；S07 未重读。

**证据性质**：A05 是 1929 年的学术工具书，量测属当时口径，不是现代实测；A06 为同行评议论文集，但 240/540 m 是转述 Cozzo（1931），该原文未直接读；A01 是项目设计/修复说明，不是测绘报告。未取得逐跨实测图、结构剖面、19 世纪工程图或现代激光扫描。

## 二、新补的数值、布局与数量（按影响排序）

1. **北侧残存外环 = 33 跨**。A03：「delle 80 arcate originarie esterne, solo 33 del versante settentrionale」；北侧是唯一保持原结构的立面，南侧两条最外环廊全失。旧 c05 的「现存跨数未确认」可改。另 A04：原编号拱门 76 个（4 个主轴入口不编号），北侧至今仍见 **29 个**拱号；A05 p.7 记 4 个主轴入口 unnumbered、其余 76 个 numbered（CIL VI.1796f）。33 跨、29 个可见编号是不同口径，不矛盾。
2. **阁层节奏与 240 个托座**。A05 p.8：第三道拱廊上方 2.10 m 高的阁层「每第二拱开小方窗」，其上是带科林斯壁柱的实墙，「每第二对壁柱间一窗」；窗上方每对壁柱间 **3 个**托座，托座有桅杆插槽并穿孔穿过檐口。A06 p.191 明说檐口一圈 **240 个 mensole**（托座）承同样多的木桅，并记周长 **540 m**。由此 c04 的 240 从模型估算升为有文献依据。
3. **三层拱廊的成套尺寸**（A05 pp.7–8，统一值、非逐跨）：底层拱净高 **7.05 m** × 宽 **4.20 m**；柱墩宽 **2.40 m** × 深 **2.70 m**；一层檐部高 **2.35 m**；二层拱高 **6.45 m**，二三层间阁层 **1.95 m**；三层拱高 **6.40 m**，其上阁层 **2.10 m**。底、二、三层柱式为多立克、爱奥尼、科林斯；二、三层拱内设雕像。
4. **2026 南侧 ambulatory 修复**（A01）：范围 **拱号 60–76（Valadier 侧）与 1–18（Stern 侧）＝35 跨**；恢复「双级 perimeter step」crepidine，**每级竖向 19 cm、踏面 38 cm**；铺面约 **3,130 m²**，放射网格加补偿条带，Cava del Barco 石灰华、沿层理切；**44 个 40 cm 高凸出印记**（兼座凳）+ **8 个齐平印记**；**65–71 跨之间**设考古窗，挖至 **+21.32 m a.s.l.**；新刻地面拱号字高约 40 cm，刻于 **120×60 cm** 石灰华板。
5. **两端扶壁的归属与年代**（A02 末段）：东端 **Raffaele Stern，1805–1807**；西端 **Giuseppe Valadier，1822–1827**；与旧「西 Valadier、东 Stern」方向一致。A01 p.1 再次以拱号定位两侧（60–76 / 1–18）。
6. **内外圈墙距与放射墙数**（A05 p.8）：外墙内侧 **5.80 m** 为第二道墙，再内 **4.50 m** 为第三道墙；放射墙数与底层拱廊柱墩数相同（即 **80 道**），每道分三段、留两道环廊。这支持 c08 的 80 道放射墙。
7. **arena 与看台**（A05 p.9）：arena **86×54 m**；podium 高出 arena **约 4 m**；maenianum primum 约 **20 排**、maenianum secundum（上+下）约 **16 排**；vomitoria 成组按 **4 个**布置；地下支撑墙高 **5.50–6.08 m**，立于砖铺面，走向一部分沿椭圆弧、一部分平行长轴。
8. **外圈铺石与界石**（A05 p.7）：台基外 travertine 铺石宽 **17.50 m**、环绕全建筑，外缘有一排石 cippi；1929 年东侧 **5 个**仍在原位。**用材**（A05 p.7）：外墙大块 travertine；内部受压骨架 travertine 至第二层，其余 peperino/concrete（部分贴砖），下部内墙有 tufa/sperone。

## 三、修正或冲突的旧说法

- **c05 北侧跨数**：旧「未确认」→ A03 的 **33 跨**（修正）。A05 1929 年写北侧编号 XXIII–LIV（32 个号），系不同年代/不同口径，保留并列。
- **c04 托座数**：旧「240 为模型值、数量不是已证实」→ A05 的 3 个/跨 + A06 的 240 个互证（修正；保留「二手转述 Cozzo」限定）。
- **c08 放射墙**：旧「估算、约 80 道」→ A05 明说其数等于底层柱墩数（修正）。
- **c03 方窗/盾饰 40+40**：旧写「已证实」；本次只找到「每第二跨开窗」「剩余隔间置 clipea」的排列依据（A05 p.8 及 n.6），**40 是由 80 跨÷2 推算**，改为「估算」；窗/盾先后相位也无原文，模型 `i%2===0` 的相位无据。
- **c09 座排数冲突**：旧 S04 的 podium 4 / primum 8 / 顶层木座 11 排，A01–A07 均未见；A05 记 primum≈20 排、secundum≈16 排（原文 about）。两者口径可能不同（是否含 podium、是否合并两级），**并列、不平均**；旧值降为「未确认」。
- **外部尺寸冲突**：A05 p.7 为 **188×156 m**，旧采用 189×156 m（另旧 S04 为 188×156×52）；长轴 1 m 之差保留并列，短轴一致。没有做平均。
- **2026 南侧范围的模型偏差**（只记录）：旧 c13 的 `2026-southern-ambulatory-paving` 在 builder 取 **47 跨**（i=77…123，mod 80），官方为 35 跨（60–76 与 1–18）；模型 `pierBases` 47×2=**94 个**，官方印记为 **44+8**。旧 c13 所称 arena 东侧平台约 1/3 仍未获来源。
- **c06 扶壁年代**：旧无年代，本次补 1805–1807 / 1822–1827；旧把扶壁归因于 S02/S07，本次由 A02 官方页直证。

## 四、仍不能证实的字段 + 需要什么资料

| 构件 | 未确认字段 | 需要的图号/资料类型 |
| --- | --- | --- |
| c01 | cippi 总数（A05 仅东侧原位 5 个） | 广场考古测绘图/逐段照片 |
| c02 | 逐跨开间宽、三层各自总层高（旧称约 10–12 m） | 逐跨立面实测/点云 |
| c03 | 方窗、盾饰具体尺寸 | 测得立面详图 |
| c04 | 托座、插孔尺寸 | 檐口大样测绘图；Cozzo 1931 原文 |
| c05 | 北侧逐跨残高、四档分级 | 北立面逐跨剖面或激光扫描 |
| c06 | 扶壁基底宽、退台数、堵拱数 | 19 世纪工程图（Stern/Valadier） |
| c07 | 内环现存连续开间数 | 现状测绘图/点云逐跨统计 |
| c08 | 放射墙厚度、环廊净宽 | 结构剖面实测 |
| c09 | 各区排数与容量（旧 4/8/11 排无据） | 原始座位平面、Arval 铭刻、现代测绘 |
| c10 | vomitoria 总数 | 门洞编号图/发掘平面 |
| c11 | 地下层数、通道数（模型 7×2+中脊） | Rea 等发掘平面/剖面 |
| c12 | 南侧断口中段起止跨、逐跨退台与残高 | 现状剖面图/点云 |
| c13 | arena 东侧平台覆盖比例、材料 | 官方现状图/保护工程说明 |
| c02/c03 | 顶层檐口以上残高与保存完好的分跨 | 北侧逐跨残高实测 |

## 五、模型当前最明显但未证实（或与证据不符）的近似（仅记录，未改）

- **33 跨外环**（`outerStart=44, outerEnd=76`）与 A03 的 33 跨一致，是少见的对得上；但第四层按 `((i-44)*5)%23` 相位分四档、南侧内环两段一层缺口，均无测绘依据（c05/c12）。
- **2026 南铺**：47 跨、94 个 `pierFootprints`，与官方 35 跨、44+8 印记不符（c13）；模型把「圆形/方形印记」简化为两块矩形柱脚。
- **cippi 12 个**（南弧 16°–164°）无来源；A05 只说有一排、1929 东侧原位 5 个。
- **vomitoria 10 个**（`i%8===4`）无来源；A05 只说「成组四个」，未给总数。
- **hypogeum**：模型 7 条/侧×2 + 中脊、30 余个 openings/crossing walls 的具体安排，无发掘平面支持；A07 只说明东/西展区。
- **顶层盾饰未建实体**：代码在偶数跨开窗、奇数跨只做实墙 relief，`blankBays` 计数但无盾饰几何（读 builder 所见）。
- **c08 旧台账写「模型仅 36 扇区」**：当前 builder 的放射墙循环为 80 次、每跨 1 道；旧台账与当前代码不一致，仅记录。
- **arena 东侧平台** 的 `deckSide: east` 与覆盖弧无来源；c13 旧「约 1/3」为模型措辞。

## 六、三文件口径与统计

- 新来源 **7 条（A01–A07）**，未沿用/冲突原有 S01–S07，均按 `sources-20261223.csv` 指定表头。`view_level` 全部为「原页全文」；未取得许可的一律写「未确认」/原出版方权利，未下载转载受限媒体。
- `verification-20261223.csv` **46 行**，覆盖全部 13 个 `component_id`；`status`：已证实 29、估算 4、未确认 13；`relation_to_existing`：补齐 12、保留未知 12、一致 7、新增 7、修正 5、冲突 3。每行给出对象、口径、起止面、证据定位与原页 URL；同一结论多源时 `evidence_ids` 分号并列。
- 三份文件的表头沿用 brief 的严格写法；`evidence_locator` 定位到页/节/注（A05 的 p.7–9 为原书页码，A06 的 p.191 为 PDF 页眉页码）。`claim_value` 中的「估算」均由来源文字换算（如 40=80÷2），并已在 `notes` 说明方法。
- 本次只写三个新文件：`sources-20261223.csv`、`verification-20261223.csv`、本报告；旧 README / components / sources / views 与任何代码均未改。
