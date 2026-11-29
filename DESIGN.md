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

- 首页星轨装置在首页运行。世界建筑支持暂停地球自转，悬停地标时暂缓旋转。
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
- 二十六座建筑均为手工三维重建。实体材质、白模与线框共用几何，拆解按楼层、结构或构件组分离。
- 实体材质使用天空与地面的环境反射。侧光投影表现檐下、柱廊和拱廊的纵深，环绕观察同一座静止建筑时复用阴影贴图。
- 祈谷坛三层台面按直径 90.3、79.3、68.2 米及总高 5.2 米取比例。钟楼的钟面中心按离地约 55 米定位，上方留出独立钟室。[北京市公园管理中心](https://gygl.beijing.gov.cn/mlgy/mlgy_gyjg01/201912/t20191211_1048233.html) · [英国议会钟塔资料](https://www.parliament.uk/globalassets/documents/commons-information-office/big-ben.pdf)
- 八座更新建筑参考 [埃菲尔铁塔官方数据](https://www.toureiffel.paris/en/the-monument/key-figures)、[泰姬陵资料](https://whc.unesco.org/en/list/252)、[悉尼歌剧院球面壳体](https://www.sydneyoperahouse.com/our-story/the-spherical-solution)、[胡夫金字塔资料](https://egymonuments.gov.eg/monuments/the-great-pyramid/)、[斗兽场南侧遗址资料](https://colosseo.it/en/southern-ambulatories/)、[帕特农神庙保护委员会档案](https://www.ysma.gr/en/monuments/parthenon/)、[SOM 哈利法塔项目资料](https://www.som.com/projects/burj-khalifa/)和[帝国大厦官方建筑资料](https://www.esbnyc.com/about/architecture-design)。古迹按今日可辨认的外形重建，金字塔内部按剖面示意。
- 天坛祈年殿和金阁寺参照[联合国教科文组织的祈年殿照片](https://whc.unesco.org/en/documents/209077)和[金阁寺各层的建筑资料](https://kinkakuji.org/en/golden-pavilion/)。
- 悉尼歌剧院取 1973 年竣工外观，按保护管理计划图 1.2、1.7、1.8 校准两厅收拢轴线、Bennelong、台基和南阶。两厅各四个主壳轮廓，餐厅两个。侧壳、百叶、玻璃、托肘和放射肋独立表达。主壳以约 75 m 球面拟合，程序化 UV 表现 120 mm 瓷砖和近似砖盖拼接。主体轮廓依据施工与实景资料，逐壳坐标、幕墙分格和踏步级数仍有估算。悉尼单独启用近距避让与平移，六个导览点可直接观察关键细部。逐部位的来源和前后对照放在 `artifacts/landmarks/sydney-opera/research.md`。

- 比萨斜塔以加固后的钟楼为范围。按激光剖面校准逐层倾角，重建带进深的六层外廊、开敞钟室和首层入口。库库尔坎神庙按修复后地上遗址建模，四向踏步通向现存平顶神殿，北端保留阶脚蛇首和上部残柱。两栋共用现有材质与拆解，近景相机按各自外形限制穿模。构件证据、待核部位与浏览器复拍记录见 [世界建筑验收索引](artifacts/landmarks/README.md)。

新增地标的参考资料随建筑介绍提供。比萨斜塔以钟楼单体为范围，伊丽莎白塔以钟楼单体为范围，圣家堂采用 2026 年 6 月的主体状态；吴哥窟展示中心寺院，卡兹尼神殿展示外立面与其崖壁，库库尔坎神庙展示台基、四向阶梯和顶殿。
