# 吴哥窟（angkor-wat）构件证据核验 · 2026-12-23

依据 `VERIFICATION-20261223-BRIEF.md`，本轮只做研究与记录；未改模型、网页、测试或任何旧研究文件，未提交推送，未启动服务器。范围为中心寺院及西引道（第四围廊以内），目标年代为12世纪上半叶始建、含16世纪及近现代修复后的现存状态；2025–26年 Bakan 东北角修缮不作为本轮形体依据。

**台账总计**：53 条核查行，覆盖旧 `components.csv` 的 c01–c14 全部 14 个构件。状态：已证实 37、未确认 15、估算 1；与旧记录关系：一致 18、补齐 15、保留未知 9、冲突 5、修正 4、新增 2。

## 一、本轮实际读取的来源与限制

- **S02**（Michael Falser, ICOMOS 2020）本轮重读了 [PDF 印刷 pp.13–17（PDF pp.29–33）及 Fig. Intro.9a–c](https://publ.icomos.org/publicomos/jlbSai?base=technica&file=1886.pdf&html=Bur&path=Falser_2020_AngkorWat_ToCs+Introduction.pdf)。除旧记录已列内容外，新读到：西引道约400 m长/1.5 m高、6对凸出梯台、8幅浮雕占壁一半等；其 p.15 正文称 Bakan“eight steep staircases”，但同书 p.14 的 EFEO 平面图（Nafilyan/EFEO 1969, Plan III）显示每边3道，构成本轮最重要的证据冲突。
- **A01**（JSA 2005《The Master Plan…Bayon Complex》Appendix Chapter 6）本轮下载并读全文（日/英），见 [PDF pp.8–9 / 印刷 pp.450–451，§4.1–4.2、Fig. 6.1-13](https://angkor-jsa.org/image/report/BMP/BYMP05_p.443-606.pdf)。对象是“Angkor Wat Northern Library inside the Outermost Enclosure”。含基坛41.5×25.5 m、总高10.3 m等可直接复核的实测叙述；但该报告明确 EFEO 旧图是“conjectural images”，不是现状图。
- **A02**（Jukka O. Miettinen 2008博士论文，Acta Scenica 20）本轮读 [PDF p.138 / 印刷 p.139，§4.2](https://taju.uniarts.fi/bitstream/handle/10024/6049/Acta_Scenica_20_a.pdf)：第三围廊 Large Panels 520×2 m + 角亭48 m；数百女性神像；65 m主塔（引 Roveda）。该文未给520/48 m的原始测者，不能当独立测绘。
- **A03**（William Willetts《An Angkor Roundabout》，1966–67年稿，2017年由 Kwa Chong Guan / Dawn F. Rooney 编辑出版）本轮读 [PDF 全文（印刷 pp.105–115、117–118等）](https://www.seaceramic.org.sg/wp-content/uploads/2022/02/An_Angkor_Roundabout.pdf)。属考古学家的田野导览，不是仪器测绘，但明确写出“4主轴梯 + 每角塔2梯 = 12”、42/65 m、6处那伽凸台、60 m回廊外宽等；凡与图版互证的内容才升为已证实。
- **S03**（Fletcher et al. 2015）本轮重取 Cambridge PDF 返回 HTML、解析失败（**未重读**），继续沿用2026-11-30旧记录：215×187 m、15 m宽、20/18柱等来自旧已读记录。**S04**（INDELEC）本轮重取 URL 在 TLS 握手失败，30 m/51 m/18.5 m同样沿用旧记录；需主代理复核其表I起算面。
- **A04**（中文维基百科 [oldid=81779283](https://zh.wikipedia.org/w/index.php?title=%E5%90%B4%E5%93%A5%E7%AA%9F&oldid=81779283)）与 **A05**（[Cambodianess 2023采访](https://cambodianess.com/article/the-special-engineering-behind-the-angkor-wat-staircases)检索摘要）仅作线索：A04转引 Mouhot p.298（中轴四梯宽6 m、39级）与 Albanese p.22（最高约70°）；A05只有摘要，APSARA学者称约70°。均未升格为已证实。
- 未取得：Mouhot 原书法文版、Glaize 原书、Nafilyan/EFEO 1969 原版图册（只读 Falser 的复制图版）、APSARA/GACP 的 Bakan 逐层测绘、WMF 的 CSM Gallery 保护报告；它们是下一轮优先补的图号/资料类型。

## 二、新补的数值、布局与数量（按重要性）

1. **Bakan 上台地共12道陡梯，四向每向3道**：4道中轴梯 + 四角塔每座2道（8道角梯）。依据：Falser 书内 [EFEO/Nafilyan 1969 Plan III（S02, Fig. Intro.9c，p.14）](https://publ.icomos.org/publicomos/jlbSai?base=technica&file=1886.pdf&html=Bur&path=Falser_2020_AngkorWat_ToCs+Introduction.pdf) 每边三梯；[Willetts 2017 p.109](https://www.seaceramic.org.sg/wp-content/uploads/2022/02/An_Angkor_Roundabout.pdf) 明确“one of the four main stairways, or… the corner towers, two to each tower”。**修正旧 `components.csv` c07 / README 的“8道”**；模型几何本身已建出每向 corner-pair + axial 共12道。
2. **西引道整体尺度与布置**：石铺引道长段约400 m、高出地面约1.5 m（[S02 p.13](https://publ.icomos.org/publicomos/jlbSai?base=technica&file=1886.pdf&html=Bur&path=Falser_2020_AngkorWat_ToCs+Introduction.pdf)；宽约15 m为旧 S03）；沿引道6对凸出的平台/台阶，每处两侧各1个多头那伽端头（[Willetts p.105](https://www.seaceramic.org.sg/wp-content/uploads/2022/02/An_Angkor_Roundabout.pdf)；[S02 p.13](https://publ.icomos.org/publicomos/jlbSai?base=technica&file=1886.pdf&html=Bur&path=Falser_2020_AngkorWat_ToCs+Introduction.pdf) 的 six pairs）。由6×2可得约12组端头，属算术推算（估算），不是逐件实测。
3. **两座藏经阁的可复核实测**：JSA 2005 [pp.450–451 §4.1–4.2](https://angkor-jsa.org/image/report/BMP/BYMP05_p.443-606.pdf) 记：位于最外圈内、西引道北/南成对；十字形主室 + 东西侧室 + 四向门廊、两层基坛；下基坛约41.5×25.5 m；基础砌体顶面至现存大脊上端约10.3 m；两层基础上表面差约2.1 m。与旧记录据 S04 的18.5 m **冲突**（可能对象/起算面不同，不能平均）。
4. **中央塔高度有两种基准**：自 Bakan 最上层回廊/庭院地面起约42 m；自周边地面起约65 m（[Willetts 2017 p.110](https://www.seaceramic.org.sg/wp-content/uploads/2022/02/An_Angkor_Roundabout.pdf)；65 m 亦见 S04 表I及 [Miettinen p.139](https://taju.uniarts.fi/bitstream/handle/10024/6049/Acta_Scenica_20_a.pdf)）。旧“圣室以上约43 m”口径不明，见修正表。
5. **Bakan 顶层/内院的分格尺度**：最上层回廊外宽60 m；主体廊宽约2 m；十字廊主券宽约2.4 m并带两侧半拱；两条十字廊把内院分为4小院（[Willetts pp.109–110](https://www.seaceramic.org.sg/wp-content/uploads/2022/02/An_Angkor_Roundabout.pdf)）。60 m与 Falser/S03 的60×60 m 相容。
6. **浮雕带的另一套口径**：8幅长面板，每幅占一壁的一半（[Willetts pp.111–112](https://www.seaceramic.org.sg/wp-content/uploads/2022/02/An_Angkor_Roundabout.pdf)）；Large Panels 为520×2 m、另加角亭48 m（[Miettinen p.139](https://taju.uniarts.fi/bitstream/handle/10024/6049/Acta_Scenica_20_a.pdf)），而 Falser [p.15](https://publ.icomos.org/publicomos/jlbSai?base=technica&file=1886.pdf&html=Bur&path=Falser_2020_AngkorWat_ToCs+Introduction.pdf) 称“>600 m”。不同口径并列，不取平均。
7. **《搅乳海》位置确定、长度有冲突**：东墙（东廊）南半，Falser 作45 m（[p.17](https://publ.icomos.org/publicomos/jlbSai?base=technica&file=1886.pdf&html=Bur&path=Falser_2020_AngkorWat_ToCs+Introduction.pdf)），Willetts 作49 m（[p.114](https://www.seaceramic.org.sg/wp-content/uploads/2022/02/An_Angkor_Roundabout.pdf)）。
8. **四角截塔外侧与角梯**：第二围廊四角塔的两开放面各有梯下至第三围廊（[Willetts p.107](https://www.seaceramic.org.sg/wp-content/uploads/2022/02/An_Angkor_Roundabout.pdf)）；第二层回廊以仿木石雕葫芦窗棂采光（Falser [p.15](https://publ.icomos.org/publicomos/jlbSai?base=technica&file=1886.pdf&html=Bur&path=Falser_2020_AngkorWat_ToCs+Introduction.pdf)）。第二围廊层较第三围廊层高6 m也已重读确认。
9. **藏经阁不是纯12世纪原状**：北藏经阁至少经历16世纪、EFEO 1953、ASI 1986–1989 三次修复（[JSA p.450–451](https://angkor-jsa.org/image/report/BMP/BYMP05_p.443-606.pdf)）；若修模，需要按“原建/修复面”分开记录。

## 三、修正/冲突的旧说法（不擅自平均）

| 构件 | 旧口径 | 本轮新证据 | 处理 |
| --- | --- | --- | --- |
| c07 Bakan陡梯 | 8道（S02正文、旧components） | S02自身图版Fig. Intro.9c每边3道；A03明确4主轴+每角塔2=12 | **修正为12道**，保留正文8道冲突 |
| c08 中央塔塔身 | “圣室以上约43 m”，无基准 | A03：自最上层回廊/庭院地面42 m，自周边地面65 m | 修正为42 m并写清起算面 |
| c10 藏经阁高度 | S04表I：18.5 m | JSA实测：基础砌体顶至大脊顶约10.3 m，并有两层基础差2.1 m | **冲突**；待核对S04起算面/对象 |
| c03 浮雕总长 | S02：>600 m | A02：520 m+48 m=568 m | 未确认，保留两套口径 |
| c04 第三围廊外梯 | S02：北/南3、东/西5（共16） | A03：西2、其余三面各3（共11） | **冲突**；不能据旧记录做精确数量 |
| c02 第三围廊平面 | S03：215×187 m | S02：200×180 m（未说起止面） | 未确认其关系；旧“内院=200×180”仅是猜测 |

## 四、仍不能证实的具体字段与所需资料

| 构件 | 缺口 | 所需图号/资料类型 |
| --- | --- | --- |
| c01/c13 | 那伽端头每组的头数、蛇身段长、逐组分段 | EFEO大样图/APSARA现场测绘；现场逐件计数表 |
| c03 | 逐幅浮雕长度/起始点、520/48 m原始测者、包含范围 | Nafilyan/EFEO 1969立面与展开图；APSARA逐幅测表 |
| c04 | 外梯道数（16 vs 11）、宽、级数、踏面/踢面 | EFEO Plan III高分辨率图、现场测绘图 |
| c07 | 中轴梯是否确为6 m宽/39级（Mouhot二手）；角梯级数；坡角测法 | Mouhot原书 p.298；Glaize原书；现代实测断面 |
| c08 | 逐层收分的层数、每层宽高 | EFEO/Nafilyan 1969剖面、JSA/GACP 3D点云或实测立面 |
| c09 | 四角塔各层、门龛数/尺寸 | 同上，另需角塔立面 |
| c10 | S04“18.5 m”的口径/对象；藏经阁细部（窗、门、柱） | S04原报告表I；JSA后续详细测绘图/EFEO原图 |
| c12 | 柱距、柱高、柱径、窗宽、半拱半径 | EFEO柱网平面/剖面；JSA实测 |
| c13 | 那伽头数、头高、栏杆模数 | APSARA/GACP现场记录；EFEO大样 |
| c14 | 女性神像总数与单尊尺寸、逐件位置 | GACP/APSARA编目或整体摄影测量 |
| c11 | 千佛廊原平面、柱网、佛像数量 | EFEO 20世纪初平面/档案照片；APSARA记录 |

## 五、模型当前最明显但未证实的近似（只记录，未改模型）

- **Bakan梯数标签**：`components.csv` c07 写8道，实际 builder（`angkorWat.ts` 的 `c07-bakan-corner-pair-*` 与 `c07-bakan-axial-*`）每向建2+1=3道，共12道，与新证据一致；标签需主代理处理。
- **梯形参数**：轴梯每向35级（宽4.4/3.65 m），角梯35级（宽4.4 m），轴梯 slope 西50°/其余70°。新证据中的39级/6 m宽只有二手线索；70°为访谈/百科，不是测量。模型数值是造型近似。
- **西引道**：模型只建约29 m短段（z≈123–153），2个那伽端头、每端7首、每侧20段蛇身；新证据是约400 m长、6处凸台×两侧端头、整体那伽栏杆。短段可作为陈列缩略，但不能当作全廊比例/数量。
- **藏经阁**：模型用11.5×19 m盒体+18.5 m山门塔比例；JSA的41.5×25.5 m是下基坛外廓、总高约10.3 m（自基础顶），并非同一口径。模型基座/屋顶明显另设。
- **五塔收分**：中央与四角塔均以14级收台+莲花苞建模（`crownLevels` 15个站点）；所见文献未给逐层层数/各层尺寸，14级无直接依据。
- **第三围廊外梯**：模型按 S02 的“北/南3、东/西5”布置（共16）；A03另有11道口径；两者不可互证。
- **柱网**：模型对大部分廊按跨度自动等分分格；S03的20/18柱不对称只出现在旧记录，模型仅在特定半幅条件采用，不能视为完整柱网测得。
- **浮雕带长度**：模型 `reliefBandLength` 由围廊跨度扣门洞后自动累加；可用于材质/尺度观感，不能视为520/568/>600 m的测绘。

## 六、三文件口径说明

- `sources-20261223.csv`：沿用 S01–S06 旧来源；新增 **A01–A05**，`view_level`按实际读取级别：A01/A02/A03 原页全文，A04 原页全文（仅线索），A05 检索摘要。许可证不明者只链原页，未把图版收入仓库。
- `verification-20261223.csv`：`component_id`只用旧 body ID；`metric`取位置/尺寸/数量/排列/接合/材料/范围；`status`只用已证实/估算/未确认；`relation_to_existing`用一致/修正/补齐/保留未知/冲突/新增。每条`evidence_ids`均能在 `sources.csv`（Sxx）或本次 `sources-20261223.csv`（Axx）找到；`evidence_locator`写到印刷页/PDF页/图号/节。
- 判断原则：可直接复核的实测/测绘文句、或两源互证的明确计数/构造，记“已证实”；由原文乘法或对齐推得的值记“估算”；只有摘要、百科转引、未取得原书的二手数字或直接冲突且无裁定依据者记“未确认”，不伪造精度。
- 写入边界：本轮只新增本目录下上述三个文件；旧 `README.md`、`components.csv`、`sources.csv`、`views.csv`、模型与网页均未改动。
