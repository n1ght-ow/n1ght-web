# 比萨斜塔 · 2026-12-23 构件证据核验简报

地标 `pisa-tower`。范围：2001 年结构加固后的现存钟楼单体，包括首层（Order I）与 Catino、六层外廊、内收的露天钟室和七口钟；不含广场与教堂。本轮只读资料、未改模型代码或旧研究文件。

## 1. 本轮实际读取的来源与限制

- **S01（既有）** · [ISPRS 激光扫描论文](https://www.isprs.org/proceedings/xxxiv/5-W12/proceedings/04.pdf#page=3)（刊页 17–22）· 本轮用本地副本重渲染 400 dpi，核对图 3、5、6、7 的标注；论文文字称 2001 年 5 月扫描、3 天、4 站、26 球。只读原出版方权利，未再分发。
- **S03（既有）** · [Turismo Pisa · Tower of Pisa](https://www.turismo.pisa.it/en/place/tower-of-pisa) · 原页全文已取回。可用内容为建造史和入口两侧浮雕；页内没有柱数、尺寸。
- **S04（既有）** · [Turismo Pisa · Piazza del Duomo presentation](https://www.turismo.pisa.it/index.php/en/world-heritage/piazza-del-duomo/presentation) · 原页全文已取回。只确认七钟、六层外廊、盲拱和“两同心圆筒+内部螺旋梯”。
- **S05（既有）** · [2024 年 4 月外观实景](https://commons.wikimedia.org/wiki/File:Exterior_of_the_Leaning_Tower_(Pisa)_in_April_2024.jpg)（PaestumPaestum，CC BY 4.0）· 读了既有全塔图与本地裁切，用于外观辅助判读，不作尺寸依据。
- **A01（新增）** · [Opera della Primaziale Pisana · Torre](https://www.opapisa.it/visita/torre-pendente/) · 遗产管理方官网现行“Quali sono le misure della Torre?”段：58.36 m、外径 15 m、14,453 t、柱头 207、台阶 273、七钟、最大钟 1655 年铸约 3.5 t。
- **A02（新增）** · [ICE 发布的 OPA/Consorzio Progetto Torre di Pisa 技术参考](https://www.ice.it/en/my-home/repository/vetrine/40476/1683720430.2645.pdf) · 已下载并读 pp.2–4。业主/施工联合体的工程资料，含结构剖释、基础、材料、建造分期。
- **A03（新增）** · Ranieri Grassi, *Descrizione storica e artistica di Pisa…*（Pisa: R. Prosperi, 1836），[Internet Archive 全文](https://archive.org/details/descrizionestor01grasgoog)，Parte storica pp.93–95 的 OCR 全文。**1836 年文字是历史状态**，可证柱数/拱数/钟的文献记载，不等于 2026 年逐件实测。OCR 有错字，已避开不可读处。
- **A04（新增）** · [Mathieu Chollet 2026-04 钟室内照片](https://commons.wikimedia.org/wiki/File:Bell_in_the_belfry_of_the_Leaning_Tower_of_Pisa,_Italy,_April_2026.jpg)（CC BY-SA 4.0，原 views.csv 的 V02）· 读既有比较图裁切（belfry-holdout.jpg）。仅一尊钟、一个拱的近景。
- **未取得、未采为证据**：Springer 章页（连接超时）、ScienceDirect 摘要页（403）、ScholarsMine 论文（Cloudflare 拦截）；它们只作找线索的检索摘要，未写成“已核”。

## 2. 新补的数值、布局与数量

### 2.1 柱数与柱环（已证实）

- **首层 15 根贴壁柱**：Grassi 1836 p.93 明说 “Le quindici colonne del primo ordine… appoggiano al muro”，即首层柱贴墙；同页说其上六重廊各 30 根独立柱。([A03](https://archive.org/details/descrizionestor01grasgoog), p.93)
- **上六层每层 30 根柱、六重廊**：[S04](https://www.turismo.pisa.it/index.php/en/world-heritage/piazza-del-duomo/presentation) 说 “six floors of loggias… divided by columns on which round arches rest”；[A03](https://archive.org/details/descrizionestor01grasgoog) p.93 给每层 30 根并称 “formano sei loggiati”。
- **总柱头 207 可作交叉校验**：[A01](https://www.opapisa.it/visita/torre-pendente/) 写 “Capitelli: 207”。15 + 6×30 + 12 = 207，与分项一致；但 OPA 原文是“柱头（capitelli）”，不能改写成“207 根柱”的原文引文。
- **钟室 12 柱、6 大拱 + 6 更高小拱**：Grassi p.94 “scompartito nella superficie esterna da dodici colonne, avente sei grandi arcate aperte, ed altre sei piccole più alte per uso delle campane, che son collocate nei vuoti degli archi”。([A03](https://archive.org/details/descrizionestor01grasgoog), p.94)
- 旧 components 把钟室 12 柱的证据写为 S01;S04，但这两篇本轮实际读到的文字未明载 12 柱；A03 补上了明确的文字依据（仍是 1836 年记载，不是现状测绘）。

### 2.2 六层外廊断面（图 6 标注）

- **每层步道宽（图 6 两侧尺寸标注）**：I 2.02/1.95、II 1.99/1.96、III 1.97/1.90、IV 1.98/1.98、V 1.93/1.86、VI 2.47/2.51 m，合范围 **1.86–2.51 m**。([S01](https://www.isprs.org/proceedings/xxxiv/5-W12/proceedings/04.pdf#page=3), 图 6，I–VI LOGGIA 各行)
- **图 6 各层内筒区中部标注** 7.50、7.53、7.57、7.59、7.62、7.65 m（I→VI），数字沿高度递增；图线跨内筒空心区，图注未用文字说明口径，故仅记录为图中标注、按图线试读作内筒净径，待原文文字确认。([S01](https://www.isprs.org/proceedings/xxxiv/5-W12/proceedings/04.pdf#page=3), 图 6)
- **图 6 各层环壁厚**：I 2.69（两侧）、II 2.60（两侧）、III 2.49、IV 2.51、V 2.49 m（两侧同值）；VI 只标 2.47/7.65/2.51，未给厚度。([S01](https://www.isprs.org/proceedings/xxxiv/5-W12/proceedings/04.pdf#page=3), 图 6)
- **基底环壁 4.08 m**：图 6 BASAMENTO 断面左右两侧各标 “4.08”。([S01](https://www.isprs.org/proceedings/xxxiv/5-W12/proceedings/04.pdf#page=3), 图 6) 旧 components 未列此值。
- **逐层局部倾角（图 6 右缘）**：I 4°59′35″、II 5°5′36″、III 5°14′29″、IV 4°57′48″、V 4°43′40″、VI 4°13′12″；高处另标 4°13′31″（对应层位图线未明）。([S01](https://www.isprs.org/proceedings/xxxiv/5-W12/proceedings/04.pdf#page=3), 图 6) 换算约 4.99/5.09/5.24/4.96/4.73/4.22°。
- **图 3 是“角度–高度”曲线（8 个点），不是数据表**；**图 6 另有从 “orizz. di riferimento” 向下累计的 0.53/6.30/11.96/17.72/23.56/29.51/35.36/46.98/49.88 链**。因图注没有文字说明其起算面和每值对应层位，本轮不能把旧记录 10.6/16.4/22.25/28.18/34.02/39.78 m 或中心偏移 0.78/1.29/1.87/2.45/2.87/3.24 m 一一对上。([S01](https://www.isprs.org/proceedings/xxxiv/5-W12/proceedings/04.pdf#page=3), 图 3、6、7)

### 2.3 塔体、基础、高度与材料

- **高度**：[A02](https://www.ice.it/en/my-home/repository/vetrine/40476/1683720430.2645.pdf) p.2 “58.4 m tall from the foundation level and 55 m tall from ground level”；[A01](https://www.opapisa.it/visita/torre-pendente/) 只写 “Altezza: 58,36 metri”。旧“钟室上沿约 56 m”只与 55–56 m 的量级相符，起止面未定义。
- **外径三说并存（冲突，不平均）**：[A01](https://www.opapisa.it/visita/torre-pendente/) “Diametro esterno: 15 m”；[A02](https://www.ice.it/en/my-home/repository/vetrine/40476/1683720430.2645.pdf) p.2 “The tower diameter is 15.54 metres”；S01 图 6 基底两侧 7.54 + 7.54 = 15.08 m。旧 15.3 m 在本轮读到的原页中找不到同口径依据。三源可能分别取整或取不同高度/外皮，需统一量测定义。
- **环形基础**：[A02](https://www.ice.it/en/my-home/repository/vetrine/40476/1683720430.2645.pdf) p.2：外径 19.6 m、中心孔 4.5 m、重 142 MN（14,500 t）；旧“地下底盘 19.6 m”与之一致，中心孔为新增。
- **结构**：[A02](https://www.ice.it/en/my-home/repository/vetrine/40476/1683720430.2645.pdf) p.2：八段（orders）、中空圆柱的双同心墙，环腔以砖/不规则石+石灰填成 rubble masonry；外饰 San Giuliano 大理石，内侧同石到第三层、其上浅色石灰岩。
- **建造分期**：[A02](https://www.ice.it/en/my-home/repository/vetrine/40476/1683720430.2645.pdf) p.2 记 1173 开工、1272 复建、1278 停工、1360–1370 完成钟室；p.3 记 1838 年开挖 Catino。该文亦记 1993 年倾角 5.5°，但更晚资料数字不同，不宜当现状。
- **现状小口径**：[A01](https://www.opapisa.it/visita/torre-pendente/) “inclinazione attuale circa 5,115°”、石材块 29,424、石材面 7,735 m²、台阶 273；[S04](https://www.turismo.pisa.it/index.php/en/world-heritage/piazza-del-duomo/presentation) 却写 “tilted 3.9°”，应属不同日期/口径；本轮不将其当成互相校核的同一测量。

### 2.4 钟室、钟组与栏杆

- **钟组与最大钟**：现行 7 口钟，见 [S04](https://www.turismo.pisa.it/index.php/en/world-heritage/piazza-del-duomo/presentation) “seven huge bells” 与 [A01](https://www.opapisa.it/visita/torre-pendente/) “sette campane… la più grande… fusa nel 1655… tre tonnellate e mezzo”。[A03](https://archive.org/details/descrizionestor01grasgoog) pp.94–95 也记七钟，称最大者 Assunta 铸于 1655、重逾 10,000 磅，另记 Crocifisso（1818）与 San Ranieri（1735）。
- **钟室拱口的文字形制**：[A03](https://archive.org/details/descrizionestor01grasgoog) p.94：12 柱分划，6 座大敞拱 + 6 座更高的小拱供钟，钟置于拱洞内；同页说第七层有六座大窗，第七、八层外沿有铁栏杆。这些是 1836 年描述，不能替代现状开间图。
- **钟轭的可见接合**：[A04](https://commons.wikimedia.org/wiki/File:Bell_in_the_belfry_of_the_Leaning_Tower_of_Pisa,_Italy,_April_2026.jpg) 的单幅照片可见一尊铜钟由木轭横跨，两端支承在两侧石壁上，木轭带铁箍/铁件。仅此一尊钟、一个拱，不能证明其余六钟一致，也没有尺寸。
- **顶层饰带（照片判读，估算）**：[S05](https://commons.wikimedia.org/wiki/File:Exterior_of_the_Leaning_Tower_(Pisa)_in_April_2024.jpg) 顶部可辨一圈小盲拱/细柱饰带；模型中 6 块条纹屏遮旧高窗的做法只是近似（见 §4）。它与 A03 的“六座更高小拱”是否同一层，尚无图纸可定。

### 2.5 入口与浮雕

- **首层 1 个外入口**：[A03](https://archive.org/details/descrizionestor01grasgoog) p.93 “Una è la porta che dà accesso all’interno”；[S03](https://www.turismo.pisa.it/en/place/tower-of-pisa) 只谈入口两侧浮雕，没有直接写“唯一”。
- **入口两侧/门上的浮雕位置**：[S03](https://www.turismo.pisa.it/en/place/tower-of-pisa) “The strange reliefs” 段：门左为熊–蛇龙–羊，门右为熊–蛇龙–牛；“Above, to the right of the entrance door” 另有归港两船与塔楼。[A03](https://archive.org/details/descrizionestor01grasgoog) p.93 有对应的动物题材。页面的圣母/复活期寓意解读是作者假设，本轮不引为定论。
- **门洞尺寸与材料分层**：本轮读到的 S01、A03、S03 都没有给出；旧记录“石框、门楣、月牙龛、门槛与木门分层”未获逐项文字支持，列“未确认”。需要首层展开图、入口立面大样或保护测绘。

## 3. 修正、冲突与关系

- **修正（步道宽）**：旧“约 1.85–2.03 m”只覆盖下五层的一部分；图 6 的全部 I–VI 标注是 **1.86–2.51 m**，主要差别在 VI 层 2.47/2.51 m。([S01](https://www.isprs.org/proceedings/xxxiv/5-W12/proceedings/04.pdf#page=3), 图 6)
- **冲突（首层外径）**：旧 15.3 m 无原页同口径支持；官方 15 m、ICE 15.54 m、S01 图 6 的 15.08 m 三说并列，不平均。([A01](https://www.opapisa.it/visita/torre-pendente/)；[A02](https://www.ice.it/en/my-home/repository/vetrine/40476/1683720430.2645.pdf) p.2；S01 图 6)
- **补齐（柱数/柱头）**：旧已有 15/6×30/12 的分项，本轮补上 A03 的文字页次和 A01 的 207 柱头总数；并说明 OPA 的 207 是“柱头”而非“柱”的原文。
- **补齐（材料/基础/建造史）**：新增 A02 的 4.08 m 基壁、4.5 m 基础中心孔、双墙夹芯、San Giuliano 大理石/上部石灰岩和分期。
- **保留未知**：旧记录逐层标高、逐层中心偏移仍无法与 S01 图对上；旧“顶部约 3.16°”在本轮读到的图 6 角度标注中未见（图中有 4°13′12″/4°13′31″，不能直接当同一口径）。
- **谨慎**：A03 是 1836 年志书，A01/A02 是 2001/未标日期的机构资料；现状（2001 加固后）应以最新测绘为准，不能用旧文替代逐件现状。

## 4. 仍不能证实的具体字段（以及所需资料）

- **逐层标高 10.6/16.4/22.25/28.18/34.02/39.78 m 与中心偏移 0.78/1.29/1.87/2.45/2.87/3.24 m**：S01 图 3 只是曲线，图 6 链无层位文字；需要原始激光扫描剖面表、图 6 的 CAD/尺寸说明，或逐层测量报告。
- **首层入口门洞宽高、门翼、门楣/门槛、月牙龛尺寸**：需要首层展开图、入口立面大样、门槛/门框剖面，至少一张带标尺的正射。
- **入口材料分层与木门构造**：需要木门现状测绘/修复报告；单张透视照片不够。
- **钟室 12 柱的单层/双层关系，六座“更高小拱”的高程与是否内层**：需要钟室立面展开图 + 平面/剖面；A03 只能证明“12 柱、6 大拱、6 小拱”的文字。最大钟 Assunta 的中央位置也未读到原文，需钟室平面图。
- **柱的直径、柱高、柱距、柱头式样与逐根替换**：需要柱网/柱头测绘或 OPA 保护报告；[A03](https://archive.org/details/descrizionestor01grasgoog) p.93 只给首层柱高 “braccia 13 e mezzo”（旧尺度，不能直接换算成模型值）。
- **七口钟的名称、重量、摆位、口径**：A01/S04 只给总数和最大钟约数；A03 给部分名称/年代/重量；需要 OPA 钟铭、钟室现状测绘图。
- **装饰与审计新增项的精确值**：首层 4 扇小拱窗/壁龛、15 朵八瓣花饰、4 根灰色替换柱的跨位、每层 60 齿饰、Order III 的 5×2 铁栅、Order VII 的 60 根栏杆立柱、顶沿/露台 72 个球头、顶部小盲拱饰带——只有外观照片或前轮照片判读；除“存在/形态可辨”外，数量、轴位、尺寸均未确认，分别需要带标尺近景正射、柱头/檐口大样或保护测绘。
- **“钟室上沿约 56 m”**：需明确是“铺地/檐口/栏杆顶”的哪一个面，并用 A01 的 58.36 m（基底起）和 A02 的 55 m（地面起）各自说明起止面。

## 5. 模型当前最明显但不能证实的近似（只记录，不改）

- 只读 builder：`src/components/landmarks/pisaTower.ts` 中 `UNIT = 8`、`+Z` 为门洞侧、`+X` 为南倾方向；`LEVELS` 用 0/10.6/16.4/…/56 m 与 4.65° 等作插值框架。这些是建模坐标与旧读数，不是本轮新增证据。
- `BASE_RADIUS = m(7.65)`、`LOGGIA_RADIUS = m(7.88)`、`CROWN_RADIUS = m(5.64)` 与图 6 的 7.50–7.65/内筒尺寸并非同一口径；半径/外挑量与 15/15.54/15.08 m 的冲突尚未统一。
- 首层 4 扇小拱窗（i=3/12 高、6/10 低）、15 朵八瓣花饰、4 根灰色替换柱（i=2/5/9/13）、每层 60 齿饰、Order III 的 5 竖+2 横铁栅、Order VII 60 根栏杆立柱、72 个球头——均无可追溯测绘，属照片估读/建模简化。
- 钟室 6 个宽券各悬一钟、中央 1 口 Assunta 的是旧模型与照片的组合判断；Assunta 的 `(-.16, .01)` 平面位置与钟尺寸没有原文依据。六块外层条纹屏封旧高窗，是“单层壳 + 遮挡”的折衷，不是“鼓座六窗 + 外侧六组对柱”的双层复原；本轮不能证实具体层数与尺寸。
- 入口木门、门框、月牙龛和门楣分层的几何（模型中有门扇、门楣、门槛、月牙十字等）是造型近似；无尺寸来源。旗杆/旗帜/风向标只由实景照片支持“存在”，高度、杆径和旗面尺寸未证。

## 6. 三文件口径与基本校验

- 本目录新增 `sources-20261223.csv`（A01–A04）、`verification-20261223.csv`（34 行）与本报。**旧 README/components.csv/sources.csv/views.csv 未改**；未改模型代码、未 commit/push、未启动服务器。
- `verification` 的 `evidence_ids` 同时可对旧 `sources.csv`（S01–S05）与本目录 `sources-20261223.csv`（A01–A04）；`source_url` 取每行的主来源原页。
- 34 行状态：**已证实 22、估算 2、未确认 10**；关系：一致 11、补齐 8、新增 3、修正 1、冲突 1、保留未知 10。`metric` 用位置 5、尺寸 8、数量 12、排列 4、接合 2、材料 3（未用“范围”）。
- `已证实` = 来源正文可直接读到，或（仅 S01）在已重新渲染的原图尺寸线上读到；`估算` = 只由外观照片/旧审计照片判读；`未确认` = 本轮实际读到的原页中没有依据，并写明所查位置。S01 图 6 的 4.08/2.69 等按图线读；图注没有文字说明的地方已在 notes 中标明“图线判读”。
- 新来源许可：A01/A02 为原出版方权利、未确认再分发；A03 为 1836 年出版物（数字化条款未核）；A04 CC BY-SA 4.0（署名 Mathieu Chollet，改编/再分发需同许可）。未下载或转载受限图版入产物，仅引用事实与链接。
