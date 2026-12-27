# 林肯纪念堂（lincoln-memorial）构件证据核验简报（2026-12-23）

**目标年代与范围**：Henry Bacon 设计、1915–1922 年建造、1922-05-30 落成的林肯纪念堂主体（含台地、柱廊、阁楼、内殿、坐像与屋面天窗）。不把后世修缮、场地周边（倒影池、环形广场）纳入本轮。关键日期见 [A01](https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-building-statistics.htm) 的 Memorial Basics 与 [A11](https://cdn.loc.gov/master/pnp/habshaer/dc/dc0400/dc0472/data/dc0472data.pdf) 的 DATE OF CONSTRUCTION。

**旧资料缺口与基线**：本轮开始时 `artifacts/landmarks/research/lincoln-memorial/` 不存在，没有 `README.md`、`components.csv`、`sources.csv`、`views.csv`。故以 `src/data/landmarks.ts` 卡片、`src/components/landmarks/lincolnMemorial.ts`（由 `architectureBuilders.ts` 的 `case 'lincoln-memorial'` 调用）和 `artifacts/landmarks/local/fidelity-20261218/lincoln-memorial/audit.md` 为现状基线；没有改模型、旧研究或共享文件。台账 component_id 因此全部用 `lincoln-memorial-audit-nn-…`，不是旧 components.csv 行 ID（旧文件不存在，无法沿用）。

## 1. 实际读取的原始来源与限制

- **A01 NPS《Building Statistics》**：实际读到全文与材料表、内外统计数字。页面显示 last updated 2021-04-27。NPS 直连在本机代理下 TLS 失败，实际经 Wayback 快照文本读取；原页为 <https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-building-statistics.htm>。
- **A02 NPS《Exterior Features》**：读到全文（The Approachway、Monumental urns、Columns、Frieze and Cornice）；2026-06-02 Wayback 快照，页面 last updated 2026-05-28。用于36+2柱、12块鼓石、三足礼器与檐部装饰。
- **A03 NPS《Lincoln Statue》**：读到正文；2025-01-08 快照，last updated 2021-03-29。用于坐像19 ft、28块、175 tons、基座与平台尺寸。
- **A04 NPS《Inscriptions》**、**A05 NPS《Design and Symbolism》**：读到全文（2024-12-30、2024-12-31 快照）；用于三处铭文与两幅 Guerin 壁画、三厅划分。A04 只说两篇演说在北/南墙、第二次就职在北墙；葛底斯堡在南墙是按排除法推得。
- **A06–A10、A12 HABS DC-3 图纸**：实际读工作区已存的扫描 `artifacts/landmarks/local/lincoln-habs/13-large.png`、`14-large.png`、`15-large.png`、`16-large.png`、`12-large.png`、`18-large.png`；原页为 LOC resource `hhh.dc0472.sheet/?sp=13…16/12/18`。Sheet 13 的竖向尺寸另放大裁切确认。四立面州名与柱数、屋面三井宽度是逐面读图所得。
- **A11 HABS DC-3 文字数据**：经 Wayback 读 `dc0472data.pdf` 的7页文字（Architectural Data Form 记1915–1922、188'×118'、入口2柱等）；原 cdn.loc.gov 直连代理下失败。
- **未用检索摘要当证据**：web_search 只用于定位 LOC 条目（HABS 编号确为 DC-3、resource 路径），没有把摘要写成已读图版。未下载转载受限媒体或照片。

## 2. 已确认或新补的数值、布局、数量（按判读优先级）

- **总高**：99 ft（30.18 m）为台地墙脚处地面至女儿墙顶；自基础顶79'10"；含基础总高169–192 ft，取决于基岩面。模型 TOTAL_H=30.2 m 属同一口径的取整。[A01](https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-building-statistics.htm)，Exterior Statistics 的 Height of building / Total height including foundation。
- **HABS 标高链**：台地墙顶→stylobate顶10'-9 3/8"；→额枋底44'-2 1/2"；→檐口顶13'-8 1/2"；→女儿墙顶20'-11 1/2"；合计89'-7 7/8"。四段与模型 0.3285+0.4180+0.6388+1.3470 m 闭合。[A06](https://www.loc.gov/resource/hhh.dc0472.sheet/?sp=13)，Sheet 13 右侧尺寸链。
- **柱列**：外柱36根+入口内柱2根，四面12/8/12/8；逐面从 HABS 13–16 数得；先说 A01 的“36 plus 2 at entrance”。[A01](https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-building-statistics.htm) Doric colonnade；[A06](https://www.loc.gov/resource/hhh.dc0472.sheet/?sp=13) 至 [A09](https://www.loc.gov/resource/hhh.dc0472.sheet/?sp=16) 各立面柱列。
- **柱身**：底径7'5"（2.26 m）；每柱20槽；NPS取整柱高44 ft，HABS 精确为44'-2 1/2"（13.47 m，stylobate顶至额枋底）。模型 colRBot、20槽、13.47 m 都对应。[A01](https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-building-statistics.htm) Doric colonnade；[A06](https://www.loc.gov/resource/hhh.dc0472.sheet/?sp=13)。
- **三级柱基**：高8 ft（2.44 m）分三级，底步201'10"×132'（61.52×40.23 m）；模型三级各0.0813 u、总0.244 u、底6.152×4.023 u 与此相符。同时这组数也是 NPS 的“最宽点/最深点”。[A01](https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-building-statistics.htm) Platform under colonnade 与 Total width/depth。
- **礼器**：2座，台阶两侧石墩上，11 ft（3.35 m）高，粉色田纳西大理石；中央柱+三条支腿，雕狮、鹰、松果、谷物。模型 pinkMarble、3足、11 ft 相符。[A01](https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-building-statistics.htm) Tripod(s) height / Materials；[A02](https://www.nps.gov/linc/learn/historyculture/exterior-features.htm) The Approachway、Monumental urns。
- **内殿**：中央厅60×74 ft，侧厅各38×63 ft；净高60 ft（18.29 m，地面到天花）。模型 cellaH=1.83 u 与60 ft相符。[A01](https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-building-statistics.htm) Interior Statistics。
- **爱奥尼柱**：8根，高50 ft（15.24 m），底径5'6"（1.676 m），每柱24槽，鼓石9段（不含柱头柱础）。模型8根、15.24 m、24槽、userData 1.68 m 相符。[A01](https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-building-statistics.htm) Ionic columns。
- **坐像与基座**：坐像高19 ft、最宽19 ft、分28块，若站立28 ft；基座高10 ft、宽16 ft、深17 ft（Tennessee pink marble），其下平台34'5"×28'1"×6"，基座与坐像之间另有1'7"（0.48 m）plinth；地面到像顶30'7"（=10 + 1'7" + 19 ft）。模型像高19 ft对，但基座 stack 与 plinth 不完整（见§4）。[A01](https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-building-statistics.htm) Interior Statistics；[A03](https://www.nps.gov/linc/learn/historyculture/statue.htm) The statue 段。
- **檐部与阁楼铭文**：檐部36州名，四面11/7/7/11；阁楼48州名，四面15/9/9/15。逐面读 HABS 13–16 的州名取得，与模型 FRIEZE_STATES、ATTIC_STATES 及 faceCounts 相符；A02 说阁楼是落成时48州。[A06](https://www.loc.gov/resource/hhh.dc0472.sheet/?sp=13)、[A07](https://www.loc.gov/resource/hhh.dc0472.sheet/?sp=14)、[A08](https://www.loc.gov/resource/hhh.dc0472.sheet/?sp=15)、[A09](https://www.loc.gov/resource/hhh.dc0472.sheet/?sp=16)；[A02](https://www.nps.gov/linc/learn/historyculture/exterior-features.htm) Frieze and Cornice。
- **双花环徽章**：A02 明确州名由 double wreath medallions 分隔；四立面逐柱轴数得12/8/12/8=36，每徽两环→72环，与模型36徽/72环相符。总数36来自 HABS 图面计数，NPS 文字没给总数。[A02](https://www.nps.gov/linc/learn/historyculture/exterior-features.htm)、[A06](https://www.loc.gov/resource/hhh.dc0472.sheet/?sp=13) 至 [A09](https://www.loc.gov/resource/hhh.dc0472.sheet/?sp=16)。
- **阁楼高**：HABS 东立面檐口顶→女儿墙顶20'-11 1/2"（6.39 m），与模型 atticHeightMetres=6.39 一致。[A06](https://www.loc.gov/resource/hhh.dc0472.sheet/?sp=13)。
- **屋面天窗**：3座矩形采光井；中井宽58'-10 3/8"（17.94 m），两侧井各宽38'-5 3/4"（11.72 m）。HABS 屋面平面东西向尺寸链逐井可读；模型3井、17.94 m、11.72 m 一致。[A10](https://www.loc.gov/resource/hhh.dc0472.sheet/?sp=12) Sheet 12 ROOF PLAN。
- **材料**：外墙、檐部、阁楼饰带、多立克柱、上层台阶为 Colorado Yule marble；礼器粉色 Tennessee marble；下层台阶与台地墙为 pink Milford, Massachusetts granite；内墙与爱奥尼柱为 Indiana limestone；坐像与 plinth 为 Georgia white marble；基座与内殿地面为 Tennessee pink marble；天花镶板为 Alabama marble 浸融蜂蜡；天花梁为铜合金；壁画为油画颜料+白蜡+煤油于帆布。[A01](https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-building-statistics.htm) Materials 全文。
- **铭文位置**：像后“IN THIS TEMPLE…”；Second Inaugural 明记北墙，Gettysburg 为南墙（由两篇分列南北墙排除得出）。[A04](https://www.nps.gov/linc/learn/historyculture/inscriptions.htm)、[A05](https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-design-and-symbolism.htm)。

## 3. 修正的旧口径与来源内冲突（并列保存，不擅自平均）

- **柱廊 57.8×36.2 m 并非 NPS 数值**：A01 原值188'4"×118'6"=57.40×36.12 m；模型及旧注释写57.8×36.2 m（=189'8"×118'9"），却称它等于188'4"×118'6"，换算有误。A11 文字数据另记约188'×118'。应回查57.8×36.2的原始出处，或改标 NPS 口径。[A01](https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-building-statistics.htm) Doric colonnade；[A11](https://cdn.loc.gov/master/pnp/habshaer/dc/dc0400/dc0472/data/dc0472data.pdf) SHAPE AND DIMENSIONS。
- **台地挡土墙**：A01 给高14 ft（4.27 m）、257×187 ft；模型 c01 平面7.83×5.70 m 对，但 TERRACE_H仅0.24 m（2.4 m），没有14 ft挡土墙高。旧审计§5已承认台地与周边未建。[A01](https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-building-statistics.htm) Retaining wall。
- **内殿三厅合计尺寸**：60+38+38=136 ft（41.45 m），深74 ft（22.56 m）；模型 cellaW=4.46 u（44.6 m=146.3 ft）、cellaD=2.46 u（24.6 m=80.7 ft）比 NPS 合计大3.15 m、2.04 m。较像外包近似，不是净尺寸。[A01](https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-building-statistics.htm) Central chamber / Side chambers。
- **基座与 plinth 不完整**：模型 pedestal 最下层1.04×0.85 m其实是NPS的34'×28'平台尺度；其上0.68×0.62、0.64×0.58 m，都不足16×17 ft基座主体；也没建1'7" plinth。故模型地面到像顶仅29'8"（0.315+0.591=0.906 u），比NPS 30'7"少约0.26 m。[A01](https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-building-statistics.htm) Pedestal / Plinth / Chamber floor to top of statue；[A03](https://www.nps.gov/linc/learn/historyculture/statue.htm)。
- **鼓石数冲突**：A01 记“11包括柱头”，A02 记“12块独立鼓石”。两个现行 NPS 页面互相冲突，可能因是否计柱头或分件方式不同，保留两说。[A01](https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-building-statistics.htm) Drums in column；[A02](https://www.nps.gov/linc/learn/historyculture/exterior-features.htm) Columns。
- **坐像重量冲突**：A01 记120 tons（不含基座）、175 tons（含基座）；A03 记雕像本身175 tons。不能判定谁错了，不平均。[A01](https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-building-statistics.htm)、[A03](https://www.nps.gov/linc/learn/historyculture/statue.htm)。

## 4. 仍不能证实的具体字段 + 需要什么资料

1. **大台阶18级+下12级**：模型 upperSteps=18、lowerSteps=12。NPS 统计页无踏步数；HABS Sheet 13 与18只给台阶总高差/标高，没有可读的逐级数。需要 HABS 楼梯详图（08/09平面或18放大段）或保护/施工图中标注的踏步数、平台位置。[A06](https://www.loc.gov/resource/hhh.dc0472.sheet/?sp=13)、[A12](https://www.loc.gov/resource/hhh.dc0472.sheet/?sp=18)。
2. **柱身内倾量**：A02 只说“slant slightly inward”，未给角度/偏移。模型 inwardLean=0.12 m、四角最大，为无来源估计。需要原设计/施工图或测绘的柱轴倾斜角与柱顶偏移。[A02](https://www.nps.gov/linc/learn/historyculture/exterior-features.htm) Columns。
3. **阁楼48跨垂花、48鹰、96飘带**：A02 只述垂花由飘带、掌叶与鹰翼承托，未给总数；本次未在 HABS 逐跨点算。需要 HABS 13–16 高分辨率逐跨标号或原雕饰施工图。[A02](https://www.nps.gov/linc/learn/historyculture/exterior-features.htm) Frieze and Cornice。
4. **36个狮首、110个棕榈叶顶饰**：A02 只记有狮首、卷草、棕榈饰，未给数量或间距；模型的每柱一狮首、间距0.185 u是生成值。需要 HABS 檐口详图计数/放样尺寸。[A02](https://www.nps.gov/linc/learn/historyculture/exterior-features.htm)。
5. **天窗井南北深17.8 m**：HABS Sheet 12 只读到三井东西向宽度链，本次未读/未量南北长边；模型 wellDepth=17.8 m、depthMetres=17.8 不能当实测。需要屋面详图、原设计采光图或按图比例尺量取并给误差。[A10](https://www.loc.gov/resource/hhh.dc0472.sheet/?sp=12)。
6. **内殿爱奥尼柱身底径**：模型 userData 写1.68 m，但几何柱身 rBot=0.079 u→底径约1.58 m；两者不等，需确认1.68 m是否含柱础口径。A01 原文仅给“Diameter at base—5 feet 6 inches”。[A01](https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-building-statistics.htm) Ionic columns。
7. **本次未复核**：HABS 08/09 主层/台地平面、25/27 内墙与柱头详图；铜门、坐像面部/衣褶、屋面分缝；旧四件套的视图/来源 ID（本来不存在）。

## 5. 模型当前最明显但不能证实的近似（只记录，不改）

- 1. 坐像基座 stack、缺1'7" plinth、基座16×17 ft主体未见（§3）；像面/手/衣褶是程序化雕塑。
- 2. 内殿三厅的平面外包被放大到4.46×2.46 u；缺少真正分隔三厅的墙/屏风，侧厅只见8根爱奥尼柱；Guerin两幅壁画未建。[A01](https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-building-statistics.htm) Interior Statistics；[A05](https://www.nps.gov/linc/learn/historyculture/lincoln-memorial-design-and-symbolism.htm) The Murals。
- 3. 台地仅0.24 m顶板，未建14 ft挡土墙；大台阶仅中段简化，踏步18/12未核。
- 4. 檐部狮首36、棕榈110、阁楼垂花48/鹰48/飘带96、柱倾斜0.12 m、天窗深17.8 m 均是模型生成值（§4）。
- 5. 所有铭文字形用Georgia衬线代替Wendell原刻罗马大写；州名/年份文本按 HABS 可读顺序输入，不是原刻拓片校读。旧审计§5已列。

## 6. 三文件口径与统计

- `sources-20261223.csv`：12条（A01–A12），表头严格按 brief；`view_level` 全部为`原页全文`（A01–A05、A11）或`原页图版`（A06–A10、A12）。A01–A05 的实际读取经 Wayback 文本快照，A11经Wayback PDF，HABS 原页图版读本地已存扫描；均在 reuse_notes 写明。原 URL 一律填实际读到内容的原页地址。许可：NPS/HABS 多为美国政府作品，页内照片有第三方署名；未转载。
- `verification-20261223.csv`：39行，32条`已证实`、7条`未确认`、0条`估算`；relation：一致23、补齐4、修正3、冲突2、保留未知7；metric：尺寸17、数量12、材料4、范围4、位置1、排列1。无`新增`。每组 audit-nn 对应：01 建筑外廓/标高；02 多立克柱；03 台地/柱基/台阶；04 三足礼器；05 内殿/爱奥尼柱；06 坐像/基座；07 檐部/阁楼；08 屋面天窗；09 材料；10 铭文/范围。
- 口径：所有 ft/in、m 并列；高度注明起算面（grade at foot of terrace wall、foundation top、stylobate顶、chamber floor）；数量区分外柱/入口柱、徽章/单环、州名/分面；冲突（鼓石11 vs 12、像重120 vs 175）并列原文不平均。直接由 NPS 图/文与 HABS 标注得到的为`已证实`；模型自带值无原始依据的一律`未确认`（未用其反充证据）。`evidence_ids` 均可对上 `sources-20261223.csv`；`source_url` 为该行证据原页。

## 7. 快速复核路径（按证据强度）

- 先看 **A01 Exterior/Interior Statistics**：99 ft、柱 44 ft/7'5"/20 槽、平台 8 ft 三级、底步 201'10"×132"、内殿 60/74/38/63 ft、爱奥尼 8 根、坐像 19 ft/基座10 ft、天窗无数据（A01未记天窗）。
- 再对 **HABS 图版**：Sheet 13 东立面标高校验（20'-11 1/2"、13'-8 1/2"、44'-2 1/2"、10'-9 3/8"）；Sheet 13–16 逐面州名 11/7/7/11 与15/9/9/15、柱数12/8/12/8、花环12/8/12/8；Sheet 12 三井宽度58'-10 3/8"/38'-5 3/4"。
- 再对 **A02/A03**：三足礼器2座×11 ft、每柱12鼓石、36州名双花环、坐像28块/175 tons、基座16×17 ft、平台34'5"×28'1"×6"、plinth 1'7"。
- 最后看 **`verification-20261223.csv` 的未确认7行**：它们明确列出缺什么资料，不要把模型值当成依据。`sources-20261223.csv` 的 reuse_notes 写明访问途径与未转载限制。
