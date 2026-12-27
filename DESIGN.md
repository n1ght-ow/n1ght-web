---
name: N1GHT CHXN9
description: "黑曜石与香槟金的私人馆藏界面；三维星轨入口连接摄影、文字、影像、赛场与应用档案。"
colors:
  obsidian: "#0b0c0e"
  surface: "#131519"
  elevated: "#1a1d23"
  paper: "#f4f1ea"
  ink: "#eae7e1"
  muted: "#9398a3"
  brass: "#d4a853"
  brass-light: "#f0d89e"
  hairline: "rgb(255 255 255 / 9%)"
typography:
  display: "Bricolage Grotesque"
  body: "PingFang SC / Microsoft YaHei"
  editorial: "Songti SC / Noto Serif SC"
  mono: "IBM Plex Mono"
layout:
  desktop-shell: "1440px"
  reading-shell: "1200px"
  header-height: "64px"
  gutter: "24px / 40px"
  grid: "3 columns desktop, 2 tablet, 1 phone"
engine:
  home: "Three.js WebGL sculpture"
  landmarks: "Three.js satellite globe and hand-built architecture"
---

# Design System: N1GHT CHXN9

## 01 · Direction

当前站点是一处夜间私人艺术馆，而不是通用作品集模板。整体以黑曜石色为底，用香槟金标记入口、索引号和可操作状态；纸白只承担正文与主要按钮。结构强调建筑式框架、明确的编号、细线和大幅留白，内容本身仍然决定图片、文字和信息的比例。

站点是 React 应用，首页负责入口，展区负责浏览，世界建筑在 `#landmarks` 内提供三维浏览。

## 02 · Page Roles

- **首页**：左侧标题与说明，右侧 Three.js 星轨雕塑，底部以十宫格列出九个展区和 3D 入口。雕塑随悬停改变强调色，并提供暂停动效。
- **摄影**：暗房式大图网格、章节标签、搜索和画廊／印样切换。大图检视器支持方向键和 Escape。
- **书籍**：暖纸色书脊与书架构图，重点让书名、作者和私人批注清晰可读。
- **诗歌**：较窄的排印栏、节制行宽和逐节阅读节奏，不让装饰压过正文。
- **名画**：深色展墙承托真实画作，缩略图用于定位，详情提供画面检视和馆藏来源。
- **体育**：球队影像、队徽与荣誉信息并置，保持项目之间的稳定对齐。
- **剧集与电影**：以海报墙建立第一层识别，再通过分类、导演和年代筛选收拢内容；详情使用独立阅读层。
- **游戏**：横向封面卡片和大型选中画幅，让发行年份、排名与封面共同形成浏览节奏。
- **应用**：手机实机截图作为主视觉，功能说明与下载／源码入口按作品分组。
- **世界建筑**：地球采用天然色卫星影像、独立云层、蓝色大气边缘与地标点。面向镜头的地标常显名称，标签错开并以引线连接球面的实际位置。选择大洲时，镜头转向对应区域。建筑默认采用中性展台背景和侧向日照，场景按建筑实际轮廓和可用屏幕宽度取景。

## 03 · Shared Components

- 顶栏为 `64px` 高的固定深色横条，品牌、主导航和单一主入口分区明确。
- 栏目编号、状态和英文标签使用 IBM Plex Mono；中文标题使用粗体无衬线，长篇文字可切换宋体。
- 分隔依赖 `1px` 半透明细线，不叠加多层阴影。
- 卡片和控件使用小圆角，按钮以直角矩形和描边为主，不做重复胶囊。
- 主要操作使用香槟金；纸白按钮只用于当前视图中最明确的一步。
- 图标帮助识别，不作为唯一标签；关闭、前后切换和主题按钮都有可读名称。

## 04 · Motion

- 首页星轨装置在首页运行。世界建筑的地球默认自转，地标点和名称各自固定在球面经纬度上，随地球一起转动。悬停时暂缓旋转。返回地球时恢复进入建筑前的朝向和缩放，并保持静止。
- 页面切换以 hash 路由完成，视图立即定位到顶部，不使用会阻断阅读的全屏过渡。
- 选择地标时组装手工建筑模型，离开后释放渲染资源。页面进入后台时暂停绘制。
- `prefers-reduced-motion` 下停用非必要循环，但保留筛选、详情、键盘和全部内容。
- 全屏索引抽屉打开后聚焦关闭按钮，Tab 在抽屉内循环，Escape 关闭并把焦点还给触发按钮。

## 05 · Responsive And Accessibility

- 桌面使用宽幅双栏或三栏；手机回到单栏并减少同时出现的按钮数量，但保留完整馆藏。
- 已在 `320px`、`390px` 与 `1440px` 检查；页面不应出现横向溢出。
- 触摸目标保持约 `40–44px`，文字和控件满足深色背景上的对比度要求。
- 动作使用 `button`，导航使用 `a`；筛选项使用 `aria-pressed` 或 `aria-selected`。
- 对话框、抽屉和灯箱都必须能用 Escape 关闭；打开后不得把键盘焦点留在遮罩后的页面。
- 图片提供真实替代文本；纯装饰元素使用 `aria-hidden="true"`。

## 06 · Implementation Map

- 根入口与 Vite 接线：`index.html`、`vite.config.ts`、`src/main.tsx`
- 路由、抽屉与顶栏：`src/App.tsx`、`src/components/`
- 各展区：`src/views/`
- 根页面样式：`src/index.css`
- 馆藏数据：`src/data/collections.ts`
- 世界建筑：`src/views/LandmarksView.tsx`、`src/components/landmarks/`、`assets/landmarks/`
- 旧 Folio／Liminal 设计记录：`archive/DESIGN-folio-liminal.md`

## 07 · 世界建筑素材

- 地球日面来自 NASA Earth Observatory 的 [Blue Marble: Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/) 2004 年 8 月全球影像。云层使用 NASA Visible Earth 的 [Blue Marble: Clouds](https://visibleearth.nasa.gov/images/57747/blue-marble-clouds) 拼图，夜间亮度使用 NASA Earth Observatory 的 [Black Marble 2016](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/imagerecords/144000/144897/BlackMarble_2016_01deg_gray.jpg)。本地 WebP 经缩放与压缩，日照方向用于观察构图。
- 四十六座建筑均为手工三维重建（含原有 26 座全球地标，以及新增 10 座中国建筑与 10 座美国建筑）。实体材质、白模与线框共用几何，拆解按楼层、结构或构件组分离。
- 实体材质使用天空与地面的环境反射。侧光投影表现檐下、柱廊和拱廊的纵深，环绕观察同一座静止建筑时复用阴影贴图。
- 祈谷坛三层台面按直径 90.3、79.3、68.2 米及总高 5.2 米取比例。钟楼的钟面中心按离地约 55 米定位，上方留出独立钟室。[北京市公园管理中心](https://gygl.beijing.gov.cn/mlgy/mlgy_gyjg01/201912/t20191211_1048233.html) · [英国议会钟塔资料](https://www.parliament.uk/globalassets/documents/commons-information-office/big-ben.pdf)
- 八座更新建筑参考 [埃菲尔铁塔官方数据](https://www.toureiffel.paris/en/the-monument/key-figures)、[泰姬陵资料](https://whc.unesco.org/en/list/252)、[悉尼歌剧院球面壳体](https://www.sydneyoperahouse.com/our-story/the-spherical-solution)、[胡夫金字塔资料](https://egymonuments.gov.eg/monuments/the-great-pyramid/)、[斗兽场南侧遗址资料](https://colosseo.it/en/southern-ambulatories/)、[帕特农神庙保护委员会档案](https://www.ysma.gr/en/monuments/parthenon/)、[SOM 哈利法塔项目资料](https://www.som.com/projects/burj-khalifa/)和[帝国大厦官方建筑资料](https://www.esbnyc.com/about/architecture-design)。古迹按今日可辨认的外形重建，金字塔内部按剖面示意。
- 天坛祈年殿和金阁寺参照[联合国教科文组织的祈年殿照片](https://whc.unesco.org/en/documents/209077)和[金阁寺各层的建筑资料](https://kinkakuji.org/en/golden-pavilion/)。
- 悉尼歌剧院取 1973 年竣工外观，按保护管理计划图 1.2、1.7、1.8 校准两厅收拢轴线、Bennelong、台基和南阶。两厅各四个主壳轮廓，餐厅两个。主壳以约 75 m 球面拟合；程序化砖面按 120 mm 网格交替表现亮釉与哑光菱格，连续折板脊盖随壳脊收束。两厅中间百叶退入壳缘，以深青玻璃、青铜色竖片和露出的壳底分层；相邻侧壳抬檐收口并保持整片连续，不再叠放粗接缝条。南入口补出青铜门扇与拉手，阶下凹口以通高玻璃门厅封合，台基条窗带改用玻璃与竖梃，南阶前庭布置六座球形灯柱并在夜色中发光。逐壳坐标、幕墙分格、踏步级数、门扇及灯柱数量与间距仍为图纸或照片估算。悉尼单独启用近距避让与平移，六个导览点可直接观察关键细部，十二项专项测试覆盖几何、材质与交互结构。 [悉尼歌剧院史料](artifacts/landmarks/research/sydney-opera/README.md)

- 比萨斜塔以加固后的钟楼为范围。按激光剖面校准逐层倾角，重建带进深的六层外廊、开敞钟室和首层入口。库库尔坎神庙按修复后地上遗址建模，四向踏步通向收分顶殿，北端保留带眼窝、牙列、舌石与羽领的蛇首。两栋共用现有材质与拆解，近景相机按各自外形限制穿模。构件证据、待核部位与浏览器复拍记录见 [世界建筑资料与复验](artifacts/landmarks/README.md)。
- 白宫、巴西利亚大教堂和杰内大清真寺分别按官邸北南门廊与开放柱廊、16 根混凝土柱与内外玻璃、三塔东墙和西内院分件。白宫主楼使用 11 开间和 6-over-6 窗；杰内补出圆钝土锥、东墙与侧墙 toron。近景取景点对准窗洞、下沉暗廊和外伸棕榈木，不同年代的照片使用范围见 [世界建筑资料与复验](artifacts/landmarks/README.md)。

- 金门大桥采用 1937 年悬吊主体及现行 International Orange 屏幕近似，三轴统一为每单位 200 米。端部区分压缆塔柱与真正的南北锚碇，南塔墩座外有独立椭圆防撞圈。相机可平移、从桥下仰视，六个导览点覆盖塔门、索夹、桁架、鞍座、防撞墩与入锚。 [金门大桥史料](artifacts/landmarks/research/golden-gate-bridge/README.md)

- 埃菲尔铁塔按档案图版校准四脚、装饰拱、平台标高和二层合拢的方箱，展出含 2022 年天线的现状。伊丽莎白塔按 2022 年修缮后的钟楼外观建模，四面各 324 块乳白玻璃，灯笼和铸铁屋面独立分件。 [埃菲尔铁塔](artifacts/landmarks/research/eiffel/README.md) · [伊丽莎白塔](artifacts/landmarks/research/elizabeth-tower/README.md)

- 帕特农神庙以 2026 年西山花修复后的露天遗址为范围。校正顶级台面和檐部，南面保留残柱与断檐，西山花的新旧大理石分块表达；内殿的 Π 形柱廊柱位为示意。 [帕特农神庙](artifacts/landmarks/research/parthenon/README.md)

- 天坛祈年殿采用园方的 36.8 m 通高口径，三层祈谷坛每层八出陛、每处九级。三圈木柱、隔扇门深与梁枋分别表达；三层檐下使用 96/72/64 组斗拱，另有彩绘椽、12 道径向主脊与鎏金脊端，近看可读瓦当、滴水、南匾与宝顶。 [天坛祈年殿](artifacts/landmarks/research/temple-of-heaven/README.md)

- 泰姬陵展示白台基、外部主陵、四座宣礼塔、穹亭和现行青铜尖顶。四向深券、南阶券洞和屏格按外部可见关系分件，四塔以塔基为轴约 1.5° 径向向外，精确倾角待测。 [泰姬陵](artifacts/landmarks/research/taj-mahal/README.md)

- 胡夫金字塔用 Petrie 东北角砌层标高和 AERA 基座数据校准，展示北面两洞口和第 201 层平台的局部上层残石。导览中可展开标注为示意的内部通道。 [胡夫金字塔](artifacts/landmarks/research/giza-pyramid/README.md)

- 罗马斗兽场按遗址展示北侧残存外环、四档残高、南侧二层与部分三层残墙、不同的两端砖石扶壁、2026 南侧铺装和地下廊道。南侧内环留出两段低缺口，西端的逐跨量化配准仍待补测。 [罗马斗兽场](artifacts/landmarks/research/colosseum/README.md)

- 帝国大厦按档案重建第五大道及两条侧街的基座、装饰艺术退台和系泊圆塔，顶部使用现行广播天线标高。窗带、入口和观景平台可近看；桅杆至广播天线的过渡标高待核。 [帝国大厦](artifacts/landmarks/research/empire-state/README.md)

- 圣家堂以 2026-06-10 的外部石构为范围，保留八座钟塔、中央六塔和西圣器室。诞生立面三座门廊现在分出连续拱石、玫瑰窗、葡萄串与成组石雕，八座钟塔肩部另加塔冠尖饰；受难门廊、塔顶四臂十字、后殿与修道廊都有近景机位。中殿山花、窗跨和曲面板接缝仍需测绘。 [圣家堂](artifacts/landmarks/research/sagrada-familia/README.md)

- 吴哥窟以 2010 年代至 2024 年可辨认的中心寺院石构为范围，校准三层非同心围廊、Bakan 五塔和两座藏经阁。五塔使用 14 层退台、十字折角塔身、多重外挑檐与连续莲苞冠；台地可近看角梯、轴梯、石棂与叠涩拱底，浮雕保留位置和边框。 [吴哥窟](artifacts/landmarks/research/angkor-wat/README.md)

- 吉隆坡双子塔按档案的八角星与弧瓣平面重建，副塔朝公园，双层天桥、四斜撑和球铰分件。不锈钢遮阳、玻璃及花岗岩裙板可近看。逐层收分标高仍有估算。 [吉隆坡双子塔](artifacts/landmarks/research/petronas-towers/README.md)

- 圣巴西尔大教堂按保护平面区分九座原建教堂、两座下堂、双门廊和东南钟楼。中央八角帐篷顶以六道退台檐线、逐面科科什尼克和顶部金色洋葱顶分层，八座围塔鼓座补出砖肋，钟楼四角增加小尖饰；四座正向彩绘铜顶采用两向照片核实的纹样。近距可看西阶踏面、廊窗和钟楼透孔，钟楼与北门廊的精确标高仍待立面图。 [圣巴西尔大教堂](artifacts/landmarks/research/st-basils/README.md)

- 圣索菲亚大教堂按永久外部建模，分出西双前厅、东后殿、四主墩与帆拱。中央鼓座有四十个带深度的拱窗，四塔各有一层阳台。现状铅皮露出放射接缝，修缮罩棚未纳入。 [圣索菲亚大教堂](artifacts/landmarks/research/hagia-sophia/README.md)

- 新天鹅堡采用 1892 年建成范围，按工程图与 130 m 总长校准两段宫楼的夹角、北侧方塔和两重庭院。东门洞与西侧双层券廊可近看拱肩、挑托和进深。未建礼拜堂以铺地轮廓表示。 [新天鹅堡](artifacts/landmarks/research/neuschwanstein/README.md)

- 卡兹尼神殿展示岩凿立面及近旁岩肩。六根下柱保留两根独立和四处回接关系，柱后以实心岩壁封闭视线；断山花、石瓮凹坑、分层岩理、前庭、两段台阶和门槛孔分别表达，背面是截出的岩体。 [卡兹尼神殿](artifacts/landmarks/research/petra-treasury/README.md)

- 哈利法塔按 828 m 通高、三类楼层平面与裙房总图重建，26 个退台标高、7 组机电带、幕墙鳍条与塔冠分件，实际退台逐层标高仍有估算。 [哈利法塔](artifacts/landmarks/research/burj-khalifa/README.md)

- 青瓦台按 1991 年主馆范围重建。中央主厅单独覆盖八作顶，独立四柱门廊退入玻璃门，东西翼脊与主脊正交。两翼高度、北面窗格及彩画细部为估算。 [青瓦台本馆](artifacts/landmarks/research/cheong-wa-dae/README.md)

- 布达拉宫用共同尺度拼接红山岩台、东西收分墙与红白两宫。白宫窗带集中在上段约 31%，红宫顶线高出白宫檐口约 17.4 m；南坡实做三道挡土墙、折返道和德阳厦约 1,500 平方米平台，五组金顶落在独立红色小殿上。临崖边线和逐窗逐顶待测。 [布达拉宫](artifacts/landmarks/research/potala-palace/README.md)

- 匈牙利国会大厦以统一轴线建立十院、双议会厅和十六面穹顶。板岩屋面、河岸开放券廊、东侧三券入口与双狮分件，运行时继续使用程序化材质。立面逐窗、端部馆体和雕塑仍待档案图版精化。 [匈牙利国会大厦](artifacts/landmarks/research/hungarian-parliament/README.md)

- 新增中美 20 座地标依据公开尺寸和实景分件建模，建筑介绍附有各自的资料入口。每座设四个结构观察点，并支持分层拆解、三种显示模式和日照、黄昏、夜色三档光照。
- 中美组近景修订覆盖传统屋面的檐脊与瓦垄交接、承启楼上层窗洞、现代建筑的幕墙与桁架、纪念建筑的石雕以及流水别墅的混凝土和熊溪。雕塑细节、幕墙逐片分格和局部地形采用几何近似。日照全景、反向、俯视和四组观察点原图保存在本地 `artifacts/landmarks/local/china-us-closeup/`。
- 2026-12-18 现实细节轮为 46 栋各新增 14–23 项独立细节测试（共 805 项），按仓库实景与官方来源修正栏板/柱网、窗制、屋顶与塔冠、立面雕饰、门廊与基座等差异；逐栋修复记录与余项见 [现实建筑细节专项总表](artifacts/landmarks/FIDELITY-2026-12-18.md)。
