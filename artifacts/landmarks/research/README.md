# 世界建筑 · 现实资料索引

按网页地标 ID 查找 46 栋建筑。资料截点为 2026-12-02。各卡片先给目标年代与范围、关键尺寸和常见口径冲突，再列优先来源、可用视角及具体缺口。

目录包含 368 组构件、287 条来源和 85 条有出处的实景或图件视角。统一字段和证据等级见 [字段规范](SCHEMA.md)。

## 当前建模依据

按[新版逐栋工作流](../matrix/WORKFLOW.md)重新交叉校验来源编号、阅读程度、主链接和证据状态。历史台账保留原始判断。当前 2,350 行中有 68 条“已证实”仅引用检索摘要，8 条主链接与所引编号不一致，131 条标为冲突。问题可能重叠。先按本栋台账核实和裁定，再决定是否修改模型。

## 2026-12-23 逐栋构件证据核验

46 座地标各由一位独立研究子代理核验，配置为 `magpie / commandcode-plan/deepseek/deepseek-v4.1-flash / reasoning_effort=high`（见[分工记录](VERIFICATION-20261223-ASSIGNMENTS.csv)）。每栋目录新增 `sources-20261223.csv`（来源及查看程度）、`verification-20261223.csv`（逐条位置、尺寸、数量等主张及证据定位）和 `VERIFICATION-20261223.md`（中文简报及缺口），不回写模型。

先看[核验索引](VERIFICATION-20261223-INDEX.md)：46 栋 2,350 条、826 个审计分段，其中已证实 1,537、估算 87、未确认 726；记录了 165 条修正和 131 条来源口径冲突。方法见[核验说明](VERIFICATION-20261223-BRIEF.md)，字段规范化与机器校验结果见[汇总校验](VERIFICATION-20261223-VALIDATION.md)。旧卡片和 `components.csv` 仍保留，本批补充文件作为独立证据层使用；原页未读成、只有检索摘要或仍缺图纸的字段均不得按已证实采用。

## 查阅顺序

1. 按地标 ID 打开下方卡片，先确认年代、范围和尺寸起算面。
2. 在 `components.csv` 按构件 ID 找数量、尺寸、材料和接合。用 `evidence_ids` 在同目录 `sources.csv` 查原始图号、页码与查看程度。
3. 在 `views.csv` 选方向合适的实景或档案图件，核对拍摄年代、遮挡与用途。图片许可按具体作品页核验。

## 地标

- [天坛祈年殿](temple-of-heaven/README.md) · `temple-of-heaven` · 1896 年重建及后续修缮的祈年殿和三级祈谷坛。
- [埃菲尔铁塔](eiffel/README.md) · `eiffel` · 1889 年熟铁塔架及 2022 年加装天线后的外观。
- [泰姬陵](taj-mahal/README.md) · `taj-mahal` · 修缮后的主陵、白石台基与四座宣礼塔。
- [悉尼歌剧院](sydney-opera/README.md) · `sydney-opera` · 1973 年竣工的两厅、Bennelong 餐厅及台基。
- [胡夫金字塔](giza-pyramid/README.md) · `giza-pyramid` · 现存截顶石砌体、北入口和标注为示意的内部剖面。
- [罗马斗兽场](colosseum/README.md) · `colosseum` · 罗马斗兽场的现存外环、扶壁和地下遗构。
- [帕特农神庙](parthenon/README.md) · `parthenon` · 2026 年西山花修复后的露天遗址。
- [哈利法塔](burj-khalifa/README.md) · `burj-khalifa` · 2010 年开放后的塔体与相邻裙房。
- [青瓦台本馆](cheong-wa-dae/README.md) · `cheong-wa-dae` · 1991 年青瓦台本馆与东西侧室。
- [帝国大厦](empire-state/README.md) · `empire-state` · 1931 年主楼及 1953 年以后形成的天线轮廓。
- [比萨斜塔](pisa-tower/README.md) · `pisa-tower` · 2001 年完成结构加固后的钟楼。
- [圣家堂](sagrada-familia/README.md) · `sagrada-familia` · 冻结于 2026-06-10 的已完成外部石构。
- [伊丽莎白塔](elizabeth-tower/README.md) · `elizabeth-tower` · 2022 年大修后的钟塔外观。
- [吴哥窟](angkor-wat/README.md) · `angkor-wat` · 2010 年代至 2024 年可辨认的中心寺院石构。
- [佩特拉卡兹尼神殿](petra-treasury/README.md) · `petra-treasury` · 卡兹尼神殿现存崖面外立面。
- [库库尔坎神庙](chichen-itza/README.md) · `chichen-itza` · INAH 修复后、2007–2023 年可辨认的地上主体。
- [布达拉宫](potala-palace/README.md) · `potala-palace` · 现存红山宫堡、白宫红宫和南坡登殿路。
- [吉隆坡双子塔](petronas-towers/README.md) · `petronas-towers` · 1998 年竣工结构及可见的现行外立面。
- [圣巴西尔大教堂](st-basils/README.md) · `st-basils` · 保留原九堂、后增两堂及钟楼的现存合院。
- [圣索菲亚大教堂](hagia-sophia/README.md) · `hagia-sophia` · 主体与四座宣礼塔的永久外部。
- [新天鹅堡](neuschwanstein/README.md) · `neuschwanstein` · 1892 年已建成的城堡及入口庭院。
- [匈牙利国会大厦](hungarian-parliament/README.md) · `hungarian-parliament` · 1904 年主体及近年可见石材与屋顶。
- [白宫](white-house/README.md) · `white-house` · 2024 年以前的行政官邸主楼与临近低柱廊端部。
- [金门大桥](golden-gate-bridge/README.md) · `golden-gate-bridge` · 1937 年悬吊主体与现行 International Orange 维护色。
- [巴西利亚大教堂](brasilia-cathedral/README.md) · `brasilia-cathedral` · 1970 年主体与 1990 年彩绘玻璃完成后的状态。
- [杰内大清真寺](great-mosque-djenne/README.md) · `great-mosque-djenne` · 1907 年主体、2009 年灾损后修复和 2021 年涂泥外观。
- [故宫太和殿](hall-of-supreme-harmony/README.md) · `hall-of-supreme-harmony` · 1695 年重建及现状修缮后的主殿、三层汉白玉台基与南向登殿台阶。
- [八达岭长城北七楼至北八楼](badaling-great-wall/README.md) · `badaling-great-wall` · 现存修缮后的北七楼、连续攀升城墙、北八楼及承托山脊。
- [颐和园佛香阁](tower-of-buddhist-incense/README.md) · `tower-of-buddhist-incense` · 光绪重建及近年修缮后的八面三层四重檐阁体、高石台与南向阶梯挡墙。
- [应县木塔](yingxian-wooden-pagoda/README.md) · `yingxian-wooden-pagoda` · 1056 年辽代释迦塔现存八角五明四暗木构、台基与带倾斜变形的实测状态。
- [黄鹤楼主楼](yellow-crane-tower/README.md) · `yellow-crane-tower` · 1985 年蛇山重建后的主楼、高台基、五层飞檐、外廊与铜宝顶。
- [福建土楼承启楼](chengqi-tulou/README.md) · `chengqi-tulou` · 1709 年建成的四环同心圆土楼单体、夯土外墙、内环廊与中心祖堂。
- [上海中心大厦](shanghai-tower/README.md) · `shanghai-tower` · 2015 年竣工的 632 m 螺旋收分双层幕墙塔身、塔冠与相接裙房。
- [中央电视台总部大楼](cctv-headquarters/README.md) · `cctv-headquarters` · 2012 年竣工的双向倾斜双塔、底部裙座、75 m 顶部悬挑与不均匀斜交钢网。
- [国家体育场「鸟巢」](beijing-national-stadium/README.md) · `beijing-national-stadium` · 2008 年竣工的马鞍形编织钢桁架罩棚、内碗看台、开口屋顶与台基。
- [广州塔](canton-tower/README.md) · `canton-tower` · 2010 年竣工的 600 m 椭圆旋转收腰钢网格塔体、24 根斜柱、观景平台与发射天线。
- [美国国会大厦](us-capitol/README.md) · `us-capitol` · 现存 229 m 南北两翼、铸铁穹顶、36 柱周廊、自由女神像及东西双立面。
- [克莱斯勒大厦](chrysler-building/README.md) · `chrysler-building` · 1930 年竣工的 318.9 m 装饰艺术退台塔楼、七层放射拱不锈钢塔冠与尖顶。
- [太空针塔](space-needle/README.md) · `space-needle` · 1962 年建成并经 2018 年全玻璃翻新后的 184 m 三组双腿收腰塔与飞碟顶舱。
- [圣路易斯大拱门](gateway-arch/README.md) · `gateway-arch` · 1965 年竣工的 192 m × 192 m 加权悬链线等边三角形截面不锈钢拱门与下沉广场。
- [林肯纪念堂](lincoln-memorial/README.md) · `lincoln-memorial` · 1922 年竣工的多立克 36 柱神庙、三层台基、东向大台阶、阿提卡墙与内殿坐像。
- [流水别墅](fallingwater/README.md) · `fallingwater` · 1939 年竣工的悬挑钢筋混凝土阳台、本地砂岩体块、角窗钢框与熊溪瀑布岩床。
- [古根海姆博物馆](guggenheim-museum/README.md) · `guggenheim-museum` · 1959 年倒锥形螺旋展馆、小圆形监控楼与 1992 年十层石灰岩方楼扩建。
- [华特迪士尼音乐厅](walt-disney-concert-hall/README.md) · `walt-disney-concert-hall` · 2003 年竣工的不锈钢风帆曲面体量、立面缝隙采光与底层公共阶梯基座。
- [独立厅](independence-hall/README.md) · `independence-hall` · 现存乔治式红砖主楼、帕拉第奥南窗、木构八角钟楼、东西连廊与双翼建筑。
- [世界贸易中心一号楼](one-world-trade-center/README.md) · `one-world-trade-center` · 2014 年竣工的 541.3 m 立方基座、八个等腰三角形削角玻璃面、通信环与桅杆。
