# 美国国会大厦 us-capitol · 构件证据核验简报（2026-12-23）

- 核验工作：2026-12-23 启动、2026-12-24 收束（北京时间）；两份 CSV 的 accessed_date 记 2026-12-24。
- 对象/目标年代：现存外观，以 1866 年铸铁穹顶落成、1882–1892 年西侧奥姆斯特德露台、1958–1962 年东立面大理石复刻为三个时间层；不追溯 1793 原馆与 1814 火灾前状态。
- 起点：`artifacts/landmarks/research/us-capitol/` 原先没有 README/components/sources/views 四件套（已知缺口）。按 brief 改以 `src/data/landmarks.ts`（us-capitol 条目）、`src/components/landmarks/usCapitol.ts` 实际 builder、以及 `artifacts/landmarks/local/fidelity-20261218/us-capitol/audit.md`（2026-12-18 旧审计，只读）为现状起点，新建本任务三件。未改模型/代码，未提交、未起服务器。

## 1. 实际读取的来源与限制

- `sources-20261223.csv` 共 17 条新来源（A01–A17），无旧 sources 可沿用。
- **本轮外网只能读“检索摘要”**：web_fetch 访问 aoc.gov、govinfo 均超时/TypeError，curl 经工作区代理 127.0.0.1:7897 也报 TLS 握手失败（未绕开代理）。因此 16 条文字来源 view_level=`检索摘要`，`proves` 只写检索片段里真正出现的话，不写成全文/图版已核。旧审计所称 12-18 已读 AOC 页只作线索，不升级本轮证据等级。
- A17（Martin Falbisoner 2013 东立面照）读的是旧审计留存的本地裁切（`ref-crops/center-east.png`、`hi-center-portico.png`、`hi-wing-full.png`、`hi-dome.png`），记 `原页图版`；许可 CC BY-SA 3.0，未重新下载或再分发原图。
- 主要文本来源：AOC “Dome By-The-Numbers”（A03）、“Capitol Dome”（A02）、“Statue of Freedom”（A04）；U.S. Capitol Visitor Center “Facts About the Dome”（A05）、“The Summerhouse”（A06）；《Official Congressional Directory》1870/1881/1967/1979/2000/2018（A08/A07/A11/A12/A14/A13）；McCabe 1873（A09）、Keim 指南（A10）；Smithsonian SIRIS 雕像记录（A15）；DC 历史遗迹名录 2004（A16）。CDIR 为国会/政府出版物的检索片段，不等于我核过纸本页码。

## 2. 新补的数值、布局与数量（按判读形体的优先级）

### 2.1 穹顶：数量、材质与关键尺寸

- **108 窗 = 36 柱廊层 + 36 第二层 + 36 采光亭穹壳；另有 Tholos 12 窗**。[AOC Dome By-The-Numbers](https://www.aoc.gov/what-we-do/projects/dome-restoration-project/by-the-numbers) “Windows” 组。CDIR 2000 亦记全楼 658 窗、穹顶 108 窗（[govinfo CDIR-2000 p.315](https://www.gpo.gov/fdsys/pkg/CDIR-2000-02-01/pdf/CDIR-2000-02-01.pdf)）。模型 36+36+36+12 逐组对上。
- **柱廊 36 根空心铸铁柱，沿 360° 每 10° 一根；Tholos 12 根，合计 48 柱**。A03 “Iron” 组；[Facts About the Dome](https://www.visitthecapitol.gov/artifact/facts-about-dome) “Number of columns: 48”。模型 36+12 一致。
- **穹顶外径 135 ft 5 in = 41.28 m（数字页取整 135 ft），内径 96 ft = 29.26 m；裙部至像基座 199 ft = 60.66 m；铁件合计 8,909,200 lb ≈ 4,041 t**。A03 “Diameter”“Exterior Height”；[CDIR 1979](https://www.govinfo.gov/content/pkg/CDIR-1979-03-23/text/CDIR-1979-03-23.txt) 同重。模型外径 41.1 m 差 0.18 m（0.4%）。
- **总高 288 ft = 87.8 m（东前基线/广场至自由女神像顶）**。A03 “Exterior Height”；[CDIR 2018 p.169](https://www.govinfo.gov/content/pkg/CDIR-2018-10-29/pdf/CDIR-2018-10-29.pdf)。模型自 PLAZA_Y=0.22 u 至像顶 4.054 u，高 3.834 u=87.80 m；从 y=0 量则为 92.8 m，**必须带起算面说**。
- **建造时间：1855-03-03 授权、1855-09 动工、1866-01 完工；Statue of Freedom 1863-12-02 吊装**。A05；[AOC Capitol Dome](https://www.aoc.gov/explore-capitol-campus/buildings-grounds/capitol-building/capitol-dome)。旧木铜皮穹顶 1856 拆除、改铸铁，见 A08。条目年 1866 与此一致；1881 CDIR/Keim 的“1865”只是完工口径差。
- **采光亭接合：每段由 14 块搭接铸铁板组成；铸铁壁厚 3/8–1/2 in、裙部 5/8 in**。A03 “Iron” 组。模型是连续光滑 lathe 壳，没有 14 块板分格。
- **自由女神像：本体高 19 ft 6 in = 5.94 m（不含铁基座），全青铜，重 14,985 lb（博客约 15,000 lb），含基座约 38 ft**。A04；A12；SIRIS A15 “H. 19 ft. 6 in., 14,985 lbs.”；A03 “Statue of Freedom with base… 38 feet tall”。姿态：右手扶带鞘剑柄、左手持花环与盾、星环盔和鹰头盔冠（A15）。模型 5.94 m、青铜、左手盾右手剑与盔顶鹰饰相符。

### 2.2 主楼、两翼与东/西立面柱廊（历史文献口径，1958–62 仍沿用）

- **主楼正面 352 ft 4 in = 107.39 m、深 121 ft 6 in = 37.03 m（不含西侧投影）**。CDIR 1870 “THE CAPITOL”、McCabe 1873 p.90–91（[MOA 数字化页](https://quod.lib.umich.edu/m/moa/afj8728.0001.001/112?rgn=full+text;view=image)）、Keim 指南。模型 centralW=4.69 u=107.40 m 一致；**centralD=1.92 u=43.97 m，比文献深 6.94 m**（修正项，需看模型是否把廊计入）。
- **两翼各 142 ft 8 in 正面（43.48 m）× 238 ft 10 in 深（72.80 m），不含门廊台阶；连廊 44 ft 长 × 56 ft 宽、柱列夹峙**。A09 p.90–91；[CDIR 1870](https://www.govinfo.gov/content/pkg/CDIR-1870-01-01/text/CDIR-1870-01-01.txt)。模型 wingW=2.055 u=47.06 m（+3.58 m）、wingD=3.24 u=74.20 m（+1.40 m）；connector 0.60 u×1.38 u=13.74×31.60 m，44 ft 长度接近，56 ft 宽度对应的 17.07 m 远小于模型 z 深。**模型把“分项合计 725 ft 8 in 与总长 751 ft 4 in 的 25 ft 8 in 差”全并进翼楼，文献并无此单值**。
- **东中央门廊：宽 160 ft = 48.77 m、24 柱、山花宽 80 ft = 24.38 m**。A08/A09/A10；模型 colonnadeWidth 2.13 u=48.78 m、pedimentWidth 1.065 u=24.39 m 一致。模型 `frontColumnCount=16` + 4 侧返 =20，**少于文献 24 根**（A08 称 “double facade”）；2013 照片前沿可数约 16 柱（估）与模型一致；若两者都成立，则“24 根”可能是含双排/返柱的总柱数口径，仍需平面图确认。
- **两翼东门廊：各 22 根整块凹槽柱，横贯整幅 142 ft 8 in 东立面，中央突出 10 ft 4 in（3.15 m）形成双柱廊**。A09/A10。模型 `17+4=21` 根（少 1）、无中央突出双廊（**最明显的未建真实特征**）；东柱廊宽 1.915 u=43.85 m 对 43.48 m 基本一致。山花宽 1.10 u=25.19 m 无文献数字（未确认）。
- **西中央凹入门廊为 10 根成对柱；西向投影 83 ft = 25.30 m**。A08/A09。**模型 6 根**（旧审计已知差距）；模型自墙至 zFront 的投影 0.68 u=15.58 m（不含台阶）小于 83 ft。**两翼西端各有 10 柱门廊、宽 105 ft 8 in**（A09），**模型每翼 8 根**（少 2）。
- **材料**：原中央馆 Aquia Creek（弗吉尼亚）砂岩涂白；南北翼与连廊用 Lee, Mass. 白大理石；翼柱用 Cockeysville, Md. 白大理石；1859-01-04 翼楼首次供国会使用。A16、A08、A09。模型 c02 用 sandstone、c03/c05 用 marble，材料分区方向正确。
- **东立面 1958–1962 年用大理石复刻旧砂岩立面，整体东移 32.5 ft（9.90 m）；旧砂岩墙留在原位成为内墙**。[CDIR 1967](https://www.govinfo.gov/content/pkg/CDIR-1967-12-15/text/CDIR-1967-12-15.txt) “EXTENSION OF THE CAPITOL” 条；A16。模型只表现外立面，无 9.9 m 双层墙断面。
- **西侧奥姆斯特德大理石露台 1882–1892 年建**（Olmsted 设计，兼委员会/储藏空间）。[The Summerhouse](https://www.visitthecapitol.gov/artifact/summerhouse)。模型 c01 拱廊/台阶/栏杆是造型近似。

### 2.3 照片核实（估算，不是官方数字）

- 2013 东立面照：**中央前沿约 16 柱、翼楼前沿约 17 柱**；**中央屋顶穹顶左右各 1 座小采光亭、每翼山花后 1 座**；东立面底层半圆拱窗；穹顶可辨柱廊/阁楼窗/穹壳圆窗/tholos。裁切件 `center-east.png` 等（A17，CC BY-SA 3.0）。这些数字只记 `估算`，不作官方证实。

## 3. 修正、冲突与旧说法处理

- 与卡片/模型一致的：总长 229.0 m、穹顶外径 41.1 m、总高 87.8 m（自东广场）、36 柱与 108 窗分层、12+12 tholos、像高 5.94 m、中央山花宽 80 ft、东中央柱廊宽 160 ft。**36 肋与 108 栏杆柱未能证实，不在此列**。
- **修正**：两翼宽/深、主楼深、连廊深、东中央 20 根 vs 24、两翼东 21 根 vs 22、西中央 6 根 vs 10、两翼西端 8 根 vs 10、翼楼缺 10 ft 4 in 中央突出双柱廊。
- **冲突（并列保留）**：总高 288 ft（A03/A13）vs 287 ft 5½ in（A12）vs 287 ft（A02 正文）；直径 135 ft 5 in（旧 CDIR/A01）vs 135 ft（A03）只是取整；分项长度合计 725 ft 8 in vs 总长 751 ft 4 in（25 ft 8 in 差未归属）；模型 z 向实算约 5.4 u≈124 m vs 官方 350 ft=106.7 m（旧审计已记）。
- 旧审计“前沿柱 16/17”本轮看照片赞同，但它不是官方柱数；不要把 16/17 当作全部门廊柱数。

## 4. 仍不能证实的字段与所需资料

- **穹壳 36 条铸铁肋**（模型 `ribCount=36`）：A03/A05 只列柱数、14 块板/段与板厚，未列肋数；36 是由 36 窗/36 分格推定。需 AOC 穹顶结构图/穹顶层平面，或 HABS DC-38 结构测绘图。
- **柱廊顶栏杆柱 108（每跨 3×36）、阁楼涡卷牛腿 36**：官方数字页未列。需 AOC 穹顶外立面大样或高清正射照片逐跨点数。
- **屋顶 4 座小采光亭的窗数 32（每座 8）与尺寸**：照片只可确认 2+2 座；需 AOC 屋面平面/小亭大样或原图局部放大。
- **东立面底层圆拱窗 34 扇（中央 10+两翼 18+连廊 6）**：照片只证实“半圆拱、成排”，无官方分类计数；需 AOC 东立面实测图或 2013 原图逐扇点数。**立面窗格/壁柱分跨（5/9/3 跨等）无来源**，全楼 658 窗只有总数。
- **山花浮雕人物 9 个（模型 `figCount=9`）**：A17 可见多个人物，不能确数；AOC 文字未给数字。需 AOC 山花雕刻图录/保护报告（“Progress of Civilization” 等）。
- **西露台 9 拱、每侧 8 级台阶、26 根栏杆柱+2 瓮墩**：本轮仅查到 1882–1892 年与用途，无数字；需 AOC 西露台大样或 HABS DC-38 照片册（其中含西前廊、露台照片）。
- **两翼低坡屋面材质（模型深灰板）**：只看到低坡轮廓，无材质/坡度文字；需 AOC 屋面保护报告。**两翼山花宽**也无文献数。
- **东中央/翼门廊侧返柱每侧 4 根**：文献只写 double facade / central projection，无返柱数；需平面图。

## 5. 模型当前最明显、但不能证实的近似（只记录，不改）

- 东翼/西翼和西中央门廊柱数、缺中央突出双柱廊（见 §2.2）；檐口齿饰、柱头卷叶、肋间花饰是几何近似；穹顶 / tholos / 采光亭细部没有逐一图证。
- 山花人物 9 个是抽象体块（真实雕刻可辨多个人物但未核到数）；山花圆窗（oculus）与三排窗处理未经照片/图纸确认。
- 屋顶仍为平板，模型顶面不覆铜；4 座小采光亭只对位置/座数有照片依据。
- 穹顶没有内外双壳，采光亭板缝未分 14 段；柱廊栏杆 108 柱、牛腿 36 个、穹壳 36 肋都缺官方数字。
- 西立面以 6 柱+简化台阶表示，与文献 10 柱/凹入构造、83 ft 投影有明显差距（旧审计已记；本轮把“10 柱成对”核到了原句）。
- 模型 y 范围从 0 起但 PLAZA_Y=0.22，总高只能按“东广场至像顶”读；z 向最大宽超过官方 350 ft。

## 6. 三文件口径

- `sources-20261223.csv`：17 行，A01–A17 全是新编号（无旧 sources）。`view_level` 16 行为 `检索摘要`，A17 为 `原页图版`；许可未确认的一律写原出版方权利，不转载受限图。
- `verification-20261223.csv`：本轮共 65 行。`component_id` 因无 components.csv，改用模型 mesh 名加前缀，如 `us-capitol-c07-dome-36-peristyle-columns`；不属于单一 mesh 的总包络/综合核查用 `us-capitol-audit-01…04`（01 总包络与年代、02 穹顶总窗/柱数、03 分项长度闭合、04 东立面扩建）。`status` 只用已证实/估算/未确认；`relation_to_existing` 对照的是模型+卡片+12-18 旧审计。photo 点数一律 `估算`；无官方数量的模型值写 `未确认 / 保留未知`。CSV 用 UTF-8、逗号分隔、双引号转义。
- 本简报没有改 `src/`、builder、测试或依赖；也没有动 12-18 旧审计。具体逐行数值与定位以两份 CSV 为准。
