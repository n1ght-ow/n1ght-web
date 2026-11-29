export type LandmarkId =
  | 'eiffel'
  | 'temple-of-heaven'
  | 'taj-mahal'
  | 'sydney-opera'
  | 'giza-pyramid'
  | 'colosseum'
  | 'parthenon'
  | 'burj-khalifa'
  | 'kinkaku-ji'
  | 'empire-state'
  | 'pisa-tower'
  | 'sagrada-familia'
  | 'elizabeth-tower'
  | 'angkor-wat'
  | 'petra-treasury'
  | 'chichen-itza';

export type LandmarkRegion =
  | 'ALL'
  | 'ASIA'
  | 'EUROPE'
  | 'AMERICAS'
  | 'AFRICA'
  | 'OCEANIA';

export interface LandmarkHotspot {
  id: string;
  label: string;
  partName: string;
  detail: string;
  markerPos: [number, number, number];
  cameraPos: [number, number, number];
  explode?: number;
  lookTarget: [number, number, number];
}

export interface LandmarkItem {
  id: LandmarkId;
  index: string;
  nameZh: string;
  nameEn: string;
  city: string;
  country: string;
  region: Exclude<LandmarkRegion, 'ALL'>;
  lat: number;
  lon: number;
  year: string;
  height: string;
  style: string;
  architect: string;
  accentHex: string;
  tagline: string;
  overview: string;
  engineeringNote: string;
  specs: Array<{ label: string; value: string }>;
  defaultCamera: {
    position: [number, number, number];
    target: [number, number, number];
  };
  hotspots: LandmarkHotspot[];
  source?: { name: string; url: string };
}

export const REGION_LABELS: Record<LandmarkRegion, string> = {
  ALL: '全部',
  ASIA: '亚洲',
  EUROPE: '欧洲',
  AMERICAS: '美洲',
  AFRICA: '非洲',
  OCEANIA: '大洋洲',
};

export const LANDMARKS: LandmarkItem[] = [
  {
    id: 'temple-of-heaven',
    index: '01',
    nameZh: '天坛祈年殿',
    nameEn: 'Hall of Prayer for Good Harvests',
    city: '北京',
    country: '中国',
    region: 'ASIA',
    lat: 39.8822,
    lon: 116.4066,
    year: '1420',
    height: '38 m',
    style: '明清皇家木构礼制建筑',
    architect: '明代营造司工匠',
    accentHex: '#4B83C3',
    tagline: '三重蓝琉璃攒尖顶与汉白玉祈谷坛构成的礼天穹宇',
    overview:
      '祈年殿矗立于北京天坛北部三层圆形汉白玉祈谷坛之上，是明清两代帝王孟春祈谷的圣殿。建筑以“天圆地方”与历法数理立意，整座大殿未用一根大梁与铁钉，仅凭二十八根楠木巨柱与斗拱层层承托起三重蓝色琉璃瓦攒尖顶，在晴空下呈现出庄严而轻盈的向心升腾感。',
    engineeringNote:
      '内圈四根龙井柱象征四季，中圈十二根金柱象征十二个月，外圈十二根檐柱象征十二时辰，二十四柱合契二十四节气，构成中国古代木构建筑的巅峰典范。',
    specs: [
      { label: '落成年份', value: '1420 年（明永乐十八年）' },
      { label: '建筑高度', value: '38 米 · 直径 32.7 米' },
      { label: '核心结构', value: '全木榫卯二十八柱穹顶' },
      { label: '地理坐标', value: '39.88° N, 116.41° E' },
    ],
    defaultCamera: { position: [7.4, 4.6, 8.2], target: [0, 1.9, 0] },
    hotspots: [
      {
        id: 'toh-altar',
        label: '三层祈谷坛',
        partName: '汉白玉须弥座与望柱栏板',
        detail:
          '三层汉白玉石台通高约 5.2 米，直径由下层的 90.3 米逐层收至上层的 68.2 米。四向陛阶穿过石栏，连接三层台面。',
        markerPos: [3.4, 0.66, 1.8],
        cameraPos: [6.8, 2.3, 5.2],
        lookTarget: [0.8, 0.6, 0.4],
      },
      {
        id: 'toh-colonnade',
        label: '朱红列柱殿身',
        partName: '内外二十八根楠木结构柱网',
        detail:
          '外檐朱漆柱廊配以金龙和玺彩画额枋与隔扇门窗，内部四柱直贯顶层，形成通透而稳固的同心圆力学骨架。',
        markerPos: [1.63, 1.45, 0.94],
        cameraPos: [5.4, 2.5, 4.4],
        lookTarget: [0, 1.85, 0],
      },
      {
        id: 'toh-roof',
        label: '三重蓝琉璃攒尖顶',
        partName: '鎏金宝顶与三层收分弧面瓦顶',
        detail:
          '三层圆形深蓝色琉璃瓦屋檐由下至上逐层收敛，屋面微曲起翘，顶端以镀金铜宝顶收束，呼应苍穹之色。',
        markerPos: [0, 4.15, 0.93],
        cameraPos: [4.6, 5.1, 4.8],
        lookTarget: [0, 3.6, 0],
      },
    ],
  },
  {
    id: 'eiffel',
    index: '02',
    nameZh: '埃菲尔铁塔',
    nameEn: 'Eiffel Tower',
    city: '巴黎',
    country: '法国',
    region: 'EUROPE',
    lat: 48.8584,
    lon: 2.2945,
    year: '1889',
    height: '330 m',
    style: '工业时代熟铁桁架结构',
    architect: '古斯塔夫·埃菲尔 · 莫里斯·克什兰',
    accentHex: '#D4A853',
    tagline: '以抗风弯矩曲线铸就的现代结构工程纪念碑',
    overview:
      '为 1889 年巴黎世界博览会落成的埃菲尔铁塔，以 18,038 根熟铁构件与 250 万枚铆钉拼装而成，曾保持世界最高建筑纪录长达四十一年。四条呈指数曲线向内收拢的桁架塔腿并非纯粹装饰，而是直接顺应风荷载力矩分布推导出的最优化几何形态。',
    engineeringNote:
      '镂空桁架大幅削减迎风面积，即便在强风中塔顶摆幅也控制在数厘米之内；底层四座半圆拱券虽承担视觉过渡，真正承重核心来自倾斜角柱。',
    specs: [
      { label: '落成年份', value: '1889 年' },
      { label: '建筑高度', value: '330 米（含广播天线）' },
      { label: '结构材料', value: '7,300 吨熟铁镂空桁架' },
      { label: '地理坐标', value: '48.86° N, 2.29° E' },
    ],
    defaultCamera: { position: [9.4, 5.4, 10.6], target: [0, 3.6, 0] },
    hotspots: [
      {
        id: 'eiffel-arches',
        label: '四向基底拱脚',
        partName: '倾斜承重桁架腿与半圆装饰拱',
        detail:
          '四条 54 度倾斜角柱扎根于战神广场独立石砌基础，通过巨型半圆拱券彼此拉结，塑造出通透而宏伟的城市门廊。',
        markerPos: [0.82, 1.05, 1.02],
        cameraPos: [4.8, 1.82, 5.1],
        lookTarget: [0, 1.19, 0],
      },
      {
        id: 'eiffel-decks',
        label: '双层悬挑观景台',
        partName: '第一、二层环廊桁架平台',
        detail:
          '分别位于 57 米与 115 米处的两座方形平台，将四条独立曲线腿收束为一体的水平刚性环梁，提供 360 度塞纳河视野。',
        markerPos: [0.41, 2.86, 0.47],
        cameraPos: [4.0, 3.8, 4.5],
        lookTarget: [0, 2.82, 0],
      },
      {
        id: 'eiffel-spire',
        label: '塔顶穹亭与天线',
        partName: '276 米顶层观景室与广播塔尖',
        detail:
          '四条主肋在第二层之上合拢为细长方锥塔身，顶部设有圆形穹顶、灯塔与现代通信天线，令整塔轮廓直入云霄。',
        markerPos: [0.055, 7.13, 0.1],
        cameraPos: [2.66, 7.06, 2.85],
        lookTarget: [0, 7.05, 0],
      },
    ],
  },
  {
    id: 'taj-mahal',
    index: '03',
    nameZh: '泰姬陵',
    nameEn: 'Taj Mahal',
    city: '阿格拉',
    country: '印度',
    region: 'ASIA',
    lat: 27.1751,
    lon: 78.0421,
    year: '1653',
    height: '73 m',
    style: '莫卧儿大理石对称陵寝建筑',
    architect: '乌斯塔德·艾哈迈德·拉霍里',
    accentHex: '#E8D9BE',
    tagline: '绝对轴线对称与半透明马克拉纳白大理石的诗意凝结',
    overview:
      '坐落于亚穆纳河南岸的泰姬陵由莫卧儿皇帝沙贾汗为爱妻建造，融合波斯、伊斯兰与印度传统建筑精髓。整座陵寝安置于高阔的方形大理石台基之上，中央饱满的双层洋葱形穹顶在四座微微外倾的宣礼塔拱卫下，随晨昏天光在暖白、粉金与月银之间流转。',
    engineeringNote:
      '四座四角宣礼塔在建造时特意微向外倾约 2 度，以防地震倒塌时波及中央主殿；主殿切角八边形平面则令每个立面都呈现丰富光影进深。',
    specs: [
      { label: '落成年份', value: '1653 年' },
      { label: '建筑高度', value: '73 米（含莲瓣塔刹）' },
      { label: '主要建材', value: '马克拉纳白色大理石' },
      { label: '地理坐标', value: '27.18° N, 78.04° E' },
    ],
    defaultCamera: { position: [8.4, 4.4, 9.2], target: [0, 1.9, 0] },
    hotspots: [
      {
        id: 'taj-iwan',
        label: '高耸尖拱门廊',
        partName: '四向对称皮什塔克（Pishtaq）大拱',
        detail:
          '主立面中央开凿深邃尖券大凹龛，两侧叠置双层小拱廊，以强烈的明暗阴影烘托纯白大理石墙体的雕塑感。',
        markerPos: [0, 1.82, 1.66],
        cameraPos: [2.75, 2.42, 6.3],
        lookTarget: [0, 1.84, 0.94],
      },
      {
        id: 'taj-dome',
        label: '双层洋葱穹顶',
        partName: '高鼓座、莲瓣穹顶与铜质鎏金尖顶',
        detail:
          '高约 35 米的球茎状主穹顶由圆柱鼓座高高托起，四周环以四座小凉亭（Chhatri），共同勾勒出柔和而饱满的天际线。',
        markerPos: [0.43, 4.0, 0.66],
        cameraPos: [3.3, 4.43, 4.1],
        lookTarget: [0, 3.85, 0],
      },
      {
        id: 'taj-minarets',
        label: '四角外倾宣礼塔',
        partName: '三层挑廊圆柱宣礼塔阵列',
        detail:
          '四座 40 余米高的白色宣礼塔立于平台四角，每座以两道环廊分隔三段，顶部以八角穹亭收口，建立完美的透视框架。',
        markerPos: [2.86, 2.19, 2.91],
        cameraPos: [6.2, 3.0, 6.2],
        lookTarget: [2.4, 1.92, 2.4],
      },
    ],
  },
  {
    id: 'sydney-opera',
    index: '04',
    nameZh: '悉尼歌剧院',
    nameEn: 'Sydney Opera House',
    city: '悉尼',
    country: '澳大利亚',
    region: 'OCEANIA',
    lat: -33.8568,
    lon: 151.2153,
    year: '1973',
    height: '65 m',
    style: '表现主义现代预制壳体建筑',
    architect: '约恩·乌松（Jørn Utzon）',
    accentHex: '#7CC0D8',
    tagline: '从同一球面几何切割而出的白色海港风帆群落',
    overview:
      '矗立于悉尼港贝尼朗角半岛的悉尼歌剧院，以三组层叠迎风的白帆壳体成为二十世纪最具辨识度的现代主义杰作。建筑师乌松在厚重花岗岩台阶式基座上，用源自同一个 75.2 米半径球面的预制混凝土肋拱壳体，让看似自由奔放的雕塑造型实现了高度精确的工业化建造。',
    engineeringNote:
      '所有屋面风帆的曲率均取自同一球体表面，这一几何突破使预制肋拱得以标准化浇筑，并在海港阳光下折射出如贝壳般的立体光泽。',
    specs: [
      { label: '落成年份', value: '1973 年' },
      { label: '建筑高度', value: '65 米 · 占地 1.8 公顷' },
      { label: '核心结构', value: '球面几何预制混凝土壳体' },
      { label: '地理坐标', value: '33.86° S, 151.22° E' },
    ],
    defaultCamera: { position: [-5.0, 4.0, 10.6], target: [0, 1.4, 0] },
    hotspots: [
      {
        id: 'sydney-shells',
        label: '球面预制帆壳群',
        partName: '音乐厅与歌剧厅叠合壳体组',
        detail:
          '三组高低错落的尖拱壳体顺应海港轴线展开，每片壳体均由放射状预制肋梁拼接，赋予建筑迎风鼓胀的动态力量。',
        markerPos: [1.31, 2.19, -0.45],
        cameraPos: [5.5, 3.71, 5.7],
        lookTarget: [0.77, 1.52, -0.2],
      },
      {
        id: 'sydney-glass',
        label: '青铜玻璃幕墙口',
        partName: '悬垂式曲面防眩玻璃帷幕',
        detail:
          '在白帆壳体敞开的拱口之下，暖铜色钢肋玻璃幕墙如瀑布般倾泻至台基，将悉尼港湾的波光引入前厅空间。',
        markerPos: [1.72, 1.4, 0.89],
        cameraPos: [5.7, 2.1, 3.1],
        lookTarget: [1.58, 1.4, 0.65],
      },
      {
        id: 'sydney-podium',
        label: '阶梯式海港台基',
        partName: '玛雅神庙灵感的巨型花岗岩基座',
        detail:
          '宽阔的大台阶与厚重平台将后勤与交通系统悉数隐于下方，令洁白的风帆屋顶仿若漂浮在深蓝水面之上。',
        markerPos: [-2.8, 0.39, 1.8],
        cameraPos: [-5.75, 2.46, 5.56],
        lookTarget: [-2.76, 0.37, 0.65],
      },
    ],
  },
  {
    id: 'giza-pyramid',
    index: '05',
    nameZh: '胡夫金字塔',
    nameEn: 'Great Pyramid of Giza',
    city: '吉萨',
    country: '埃及',
    region: 'AFRICA',
    lat: 29.9792,
    lon: 31.1342,
    year: 'c. 2560 BCE',
    height: '138.5 m',
    style: '古王国时期巨石方锥陵墓',
    architect: '赫米努（Hemiunu）',
    accentHex: '#D8A45C',
    tagline: '跨越四千五百年时光的绝对几何体与精密定向奇迹',
    overview:
      '吉萨大金字塔是古代世界七大奇迹中唯一留存至今的宏伟遗迹。约 230 万块重达数吨的石灰岩与花岗岩以惊人精度叠砌成底边 230 米、倾角 51°50′ 的正方锥体，四条底边几乎严格对准真北、正南、正东、正西，误差不足二十分之一度。',
    engineeringNote:
      '金字塔内部并非完全实心，而是巧妙隐藏了上升走廊、挑檐大走廊以及上方设有五重减压石室的国王墓室（选择国王墓室观察点可展开示意）。',
    specs: [
      { label: '落成年份', value: '约公元前 2560 年' },
      { label: '建筑高度', value: '原高 146.6 米 · 现高 138.5 米' },
      { label: '主要建材', value: '约 230 万块石灰岩与花岗岩' },
      { label: '地理坐标', value: '29.98° N, 31.13° E' },
    ],
    defaultCamera: { position: [8.6, 4.6, 8.8], target: [0, 1.5, 0] },
    hotspots: [
      {
        id: 'giza-capstone',
        label: '现存塔顶与缺失的顶石',
        partName: '上部砌层与截平的塔尖',
        detail:
          '大金字塔原高约 146.6 米，现高约 138.5 米。顶石和部分上部砌层已缺失，现存塔顶呈短截面。',
        markerPos: [0, 3.88, 0.15],
        cameraPos: [3.8, 4.4, 4.1],
        lookTarget: [0, 3.45, 0],
      },
      {
        id: 'giza-masonry',
        label: '阶梯状巨石垒层',
        partName: '51.8° 黄金坡面石灰岩砌筑',
        detail:
          '原本覆盖光洁图拉白石灰岩的斜面历经千年剥蚀，现显露出 200 余层错落有致的厚重石阶纹理。',
        markerPos: [0.7, 1.37, 2.24],
        cameraPos: [5.95, 2.77, 6.0],
        lookTarget: [0.65, 1.11, 2.0],
      },
      {
        id: 'giza-chamber',
        label: '内部国王墓室与廊道',
        partName: '大走廊与五重花岗岩减压顶',
        detail:
          '展开塔身后，可观察倾斜墓道、大走廊与国王墓室的相对位置。内部构造按剖面示意。',
        markerPos: [-0.23, 1.48, -0.26],
        cameraPos: [4.2, 4.3, 4.65],
        lookTarget: [-0.12, 1.36, 0.05],
        explode: 0.87,
      },
    ],
  },
  {
    id: 'colosseum',
    index: '06',
    nameZh: '罗马斗兽场',
    nameEn: 'Colosseum',
    city: '罗马',
    country: '意大利',
    region: 'EUROPE',
    lat: 41.8902,
    lon: 12.4922,
    year: '80 CE',
    height: '48.5 m',
    style: '古罗马券柱式椭圆剧场建筑',
    architect: '弗拉维王朝御用建筑师',
    accentHex: '#C79B74',
    tagline: '三层连续拱券叠加与五万席椭圆观演空间的工程鼻祖',
    overview:
      '弗拉维圆形剧场是古罗马建筑工程与混凝土拱券技术的集大成者。长轴 189 米、短轴 156 米的椭圆形立面由洞石砌筑，自下而上依次采用多立克、爱奥尼、科林斯三种古典柱式装饰八十组连续拱门，实现了数万名观众在十余分钟内有序进退场的流线奇迹。',
    engineeringNote:
      '今日南侧外墙因中世纪地震与采石形成阶梯状断壁，反而构成天然剖面，让世人得以直观看到内部层层抬升的拱廊看台与地底地下室（Hypogeum）。',
    specs: [
      { label: '落成年份', value: '公元 80 年' },
      { label: '建筑尺度', value: '长 189 米 · 宽 156 米 · 高 48.5 米' },
      { label: '结构体系', value: '洞石券柱立面 + 罗马混凝土筒拱' },
      { label: '地理坐标', value: '41.89° N, 12.49° E' },
    ],
    defaultCamera: { position: [8.4, 5.0, 8.2], target: [0, 1.3, 0] },
    hotspots: [
      {
        id: 'colo-facade',
        label: '四层券柱式外墙',
        partName: '三层拱廊叠加顶层壁柱实墙',
        detail:
          '保存完好的北侧外环完整呈现四层立面韵律：下三层为通透半圆拱券，第四层为带方窗与遮阳篷桅杆托座的高墙。',
        markerPos: [0, 1.47, -3.24],
        cameraPos: [3.65, 2.6, -7.3],
        lookTarget: [0, 1.08, -3.02],
      },
      {
        id: 'colo-cutaway',
        label: '南侧残壁剖面',
        partName: '阶梯状看台（Cavea）与内环走廊',
        detail:
          '缺失的外环立面恰好袒露出古罗马的放射状承重筒拱与阶梯观众席，展现建筑内部的立体骨架逻辑。',
        markerPos: [1.8, 0.54, 2.12],
        cameraPos: [5.82, 3.2, 6.0],
        lookTarget: [1.3, 0.65, 1.77],
      },
      {
        id: 'colo-arena',
        label: '地下竞技场迷宫',
        partName: 'Hypogeum 地下通道与升降机关墙',
        detail:
          '木质竞技场沙地之下是由同心椭圆石墙构成的双层地下系统，当年可借由滑轮与斜坡将布景与猛兽直接升至场心。',
        markerPos: [0, 0.22, 0],
        cameraPos: [2.7, 5.15, 3.05],
        lookTarget: [0, 0.18, 0],
      },
    ],
  },
  {
    id: 'parthenon',
    index: '07',
    nameZh: '帕特农神庙',
    nameEn: 'Parthenon',
    city: '雅典',
    country: '希腊',
    region: 'EUROPE',
    lat: 37.9715,
    lon: 23.7267,
    year: '438 BCE',
    height: '13.7 m',
    style: '古希腊古典盛期多立克神庙',
    architect: '伊克提诺斯 · 卡利克拉提斯',
    accentHex: '#DCD2BE',
    tagline: '藏于每一寸微曲视线校正中的古典黄金比例典范',
    overview:
      '雄踞雅典卫城之巅的帕特农神庙供奉雅典娜女神，以彭特利库斯白色大理石精雕而成。正面八柱、侧面十七柱的多立克围廊比例严整而饱满，是西方古典建筑秩序、理性与雕塑美学的源头坐标。',
    engineeringNote:
      '整座神庙几乎没有绝对笔直的线条：台基中央微拱起约 11 厘米，外柱略向内倾并具微妙的卷杀弧度（Entasis），以此抵消人眼远观时的视觉下垂错觉。',
    specs: [
      { label: '落成年份', value: '公元前 438 年' },
      { label: '柱廊格局', value: '8 × 17 围廊多立克柱式' },
      { label: '主要建材', value: '彭特利库斯白色大理石' },
      { label: '地理坐标', value: '37.97° N, 23.73° E' },
    ],
    defaultCamera: { position: [8.0, 3.8, 8.6], target: [0, 1.4, 0] },
    hotspots: [
      {
        id: 'parthenon-columns',
        label: '8×17 多立克围廊',
        partName: '无柱础凹槽柱身与圆盘柱头',
        detail:
          '四十六根雄浑的多立克石柱直接立于三层石阶台座之上，柱身由下至上微收，赋予建筑刚劲而有呼吸感的支撑力。',
        markerPos: [1.46, 0.95, 2.25],
        cameraPos: [4.9, 1.74, 5.1],
        lookTarget: [1.23, 0.91, 1.89],
      },
      {
        id: 'parthenon-pediment',
        label: '山花与三陇板檐部',
        partName: '额枋、排档间饰与三角形山墙',
        detail:
          '水平石额枋承托节奏分明的三陇板檐壁，两端低缓的三角形山花曾镶嵌满绘神话群雕，定义出神庙最经典的正立面轮廓。',
        markerPos: [-0.66, 1.68, 3.47],
        cameraPos: [2.41, 2.43, 7.33],
        lookTarget: [0, 1.23, 3.1],
      },
      {
        id: 'parthenon-cella',
        label: '内殿圣室（Cella）',
        partName: '双室内殿与卫城岩基台座',
        detail:
          '围廊内部包裹着庄严的长方形石砌内殿，昔日矗立着菲迪亚斯雕造的黄金象牙雅典娜巨像。',
        markerPos: [0, 0.85, 0],
        cameraPos: [3.61, 4.04, 3.5],
        lookTarget: [0, 0.62, 0],
      },
    ],
  },
  {
    id: 'burj-khalifa',
    index: '08',
    nameZh: '哈利法塔',
    nameEn: 'Burj Khalifa',
    city: '迪拜',
    country: '阿联酋',
    region: 'ASIA',
    lat: 25.1972,
    lon: 55.2744,
    year: '2010',
    height: '828 m',
    style: '超高层新未来主义螺旋收分摩天塔',
    architect: '阿德里安·史密斯（SOM）',
    accentHex: '#7FA9CE',
    tagline: '源于沙漠蜘蛛兰 Y 形平面的 828 米垂直风洞雕塑',
    overview:
      '拔地而起 828 米的哈利法塔刷新了人类建造高度极限。建筑平面取意沙漠花卉蜘蛛兰的三叶 Y 形布局，三翼围绕中央六边形钢筋混凝土核心筒呈螺旋状分二十七级逐层退台，以优雅的几何阶梯消解沙漠高空横风涡旋，直刺天际。',
    engineeringNote:
      '“扶壁核心筒（Buttressed Core）”结构让三片翼墙彼此作为侧向支撑，同时不对称螺旋退台打散风涡脱落频率，使超高层塔尖在强风中依旧平稳。',
    specs: [
      { label: '落成年份', value: '2010 年' },
      { label: '建筑高度', value: '828 米 · 163 层' },
      { label: '结构体系', value: 'Y 形三翼扶壁核心筒' },
      { label: '地理坐标', value: '25.20° N, 55.27° E' },
    ],
    defaultCamera: { position: [9.4, 5.8, 11.2], target: [0, 4.0, 0] },
    hotspots: [
      {
        id: 'burj-wings',
        label: 'Y 形三翼扶壁基座',
        partName: '三叶圆端翼墙与中央六角核心',
        detail:
          '三片互成 120 度的翼楼向外舒展，将广阔的滨湖基座与垂直核心紧密锁合，同时令每一户都享有无遮挡全景视野。',
        markerPos: [0.58, 1.36, 0.29],
        cameraPos: [2.37, 2.32, 3.4],
        lookTarget: [0.22, 1.52, 0],
      },
      {
        id: 'burj-setbacks',
        label: '螺旋退台抗风阶梯',
        partName: '顺时针逐级收分的 27 层露台',
        detail:
          '三片翼体并非同时收止，而是交替错层退缩，随着高度攀升不断改变建筑截面轮廓，将高空紊流化于无形。',
        markerPos: [0.28, 3.87, 0.22],
        cameraPos: [2.54, 4.39, 3.1],
        lookTarget: [0.11, 3.94, 0],
      },
      {
        id: 'burj-spire',
        label: '200 米伸缩钢构塔尖',
        partName: '超高层铝合金幕墙与针形尖顶',
        detail:
          '在 600 米以上的纯钢结构段，塔身急剧收束为一根泛着银蓝光泽的纤细长针，在百公里外仍可遥望其锋芒。',
        markerPos: [0.08, 7.59, 0],
        cameraPos: [2.48, 7.75, 2.65],
        lookTarget: [0, 7.64, 0],
      },
    ],
  },
  {
    id: 'kinkaku-ji',
    index: '09',
    nameZh: '金阁寺',
    nameEn: 'Kinkaku-ji · Golden Pavilion',
    city: '京都',
    country: '日本',
    region: 'ASIA',
    lat: 35.0394,
    lon: 135.7292,
    year: '1397',
    height: '12.5 m',
    style: '室町时代三层和汉融合舍利殿',
    architect: '足利义满营建 · 北山文化工匠',
    accentHex: '#E5B94E',
    tagline: '静映于镜湖池畔的金箔三重楼阁与北山枯寂美学',
    overview:
      '正式名称为鹿苑寺舍利殿的金阁，临京都镜湖池而建，将三种截然不同的日本古典建筑语汇熔铸于三层楼阁之中。一层为素白灰泥与原木构成的贵族寝殿造，二、三层通体贴覆耀目金箔，配以轻盈舒展的柿葺攒尖屋顶与顶上振翅金凤，在暗绿松影与水面倒影间熠熠生辉。',
    engineeringNote:
      '每层窗格与平面语言各异：一层开敞通透、二层为武家书院风、三层采用禅宗花头窗（火灯窗），屋檐深远起翘，勾勒出端庄灵动的剪影。',
    specs: [
      { label: '始建年份', value: '1397 年（室町时代）' },
      { label: '建筑高度', value: '12.5 米 · 三层楼阁' },
      { label: '建筑饰面', value: '素木灰泥 + 双层纯金箔贴面' },
      { label: '地理坐标', value: '35.04° N, 135.73° E' },
    ],
    defaultCamera: { position: [7.6, 3.8, 8.2], target: [0, 1.5, 0] },
    hotspots: [
      {
        id: 'kinkaku-pond',
        label: '镜湖池与悬挑钓殿',
        partName: '一层法水院寝殿造与临水平台',
        detail:
          '一层未贴金箔，以简净白墙与深色木柱呈现平安贵族的寝殿格调，一侧悬挑出水面成为观景钓殿，衬托上层金阁的华彩。',
        markerPos: [-1.8, 0.75, 1.5],
        cameraPos: [-5.6, 2.2, 6.2],
        lookTarget: [-0.6, 0.8, 0.4],
      },
      {
        id: 'kinkaku-gold',
        label: '金箔二三层殿身',
        partName: '潮音洞与究竟顶禅宗花头窗',
        detail:
          '二、三层外墙以漆底覆贴厚重金箔，顶层缩小平面并开启拱形禅宗花头窗，在柔和光线下呈现温润的金属肌理。',
        markerPos: [1.35, 2.0, 1.35],
        cameraPos: [5.4, 2.6, 5.4],
        lookTarget: [0, 1.85, 0],
      },
      {
        id: 'kinkaku-phoenix',
        label: '柿葺飞檐与金凤宝顶',
        partName: '木片攒尖宝形造屋顶与青铜鎏金凤凰',
        detail:
          '深褐色柿葺屋檐呈柔缓曲面四向舒展，屋顶正中屹立振翅欲飞的金色凤凰雕饰，为整座池泉庭园点睛。',
        markerPos: [0, 3.85, 0.15],
        cameraPos: [4.6, 4.4, 4.8],
        lookTarget: [0, 3.1, 0],
      },
    ],
  },
  {
    id: 'empire-state',
    index: '10',
    nameZh: '帝国大厦',
    nameEn: 'Empire State Building',
    city: '纽约',
    country: '美国',
    region: 'AMERICAS',
    lat: 40.7484,
    lon: -73.9857,
    year: '1931',
    height: '443.2 m',
    style: '装饰艺术风格（Art Deco）摩天大楼',
    architect: '施里夫、兰姆与哈蒙建筑师事务所',
    accentHex: '#B8C4D4',
    tagline: '曼哈顿天际线的装饰艺术阶梯纪念碑与钢铁速度神话',
    overview:
      '矗立于纽约曼哈顿第五大道的帝国大厦落成于 1931 年，仅耗时 410 天便完成了 102 层主体建造，成为装饰艺术（Art Deco）时代摩天建筑的不朽象征。五层高的城市街区底座托起层层退台的主塔，石灰岩立面与竖向不锈钢肋条强化出锐利的垂直升腾感，直达标志性的银色飞艇系泊塔尖。',
    engineeringNote:
      '为满足 1916 年纽约区划法对街道采光的要求，建筑自六层起大幅向内退台并逐级收缩，反而造就了极富力量感的阶梯状金字塔轮廓。',
    specs: [
      { label: '落成年份', value: '1931 年（410 天建成）' },
      { label: '建筑高度', value: '443.2 米（含天线塔尖）' },
      { label: '结构体系', value: '铆接钢框架 + 印第安纳石灰岩幕墙' },
      { label: '地理坐标', value: '40.75° N, 73.99° W' },
    ],
    defaultCamera: { position: [9.4, 5.6, 10.8], target: [0, 3.8, 0] },
    hotspots: [
      {
        id: 'esb-base',
        label: '五层街区基座',
        partName: '第五大道装饰艺术主入口与商业裙房',
        detail:
          '占据整个街区边界的厚重五层石灰岩裙房与纽约街道尺度完美衔接，向上让位给退缩而起的塔身，为街道保留天空。',
        markerPos: [1.05, 0.61, 0.65],
        cameraPos: [4.3, 1.76, 4.3],
        lookTarget: [0.32, 0.72, 0.29],
      },
      {
        id: 'esb-setbacks',
        label: '装饰艺术对称退台',
        partName: '纵向不锈钢竖肋与阶梯式立面收分',
        detail:
          '主塔身以对称的梯级向中心收敛，密集的银色竖向金属窗框将整座大楼拉升成一道垂直而克制的几何光柱。',
        markerPos: [0.75, 2.39, 0.61],
        cameraPos: [3.23, 3.35, 3.65],
        lookTarget: [0.4, 2.65, 0.3],
      },
      {
        id: 'esb-mast',
        label: '102 层系泊圆塔与塔尖',
        partName: '86 层观景台与银色装饰艺术圆顶天线',
        detail:
          '最初构想用于系泊跨大西洋飞艇的铝钢圆塔，如今成为曼哈顿夜空中变换色彩的璀璨冠冕与广播信号枢纽。',
        markerPos: [0.09, 7.28, 0.16],
        cameraPos: [2.59, 7.56, 3.14],
        lookTarget: [0, 7.25, 0],
      },
    ],
  },
  {
    id: 'pisa-tower',
    index: '11',
    nameZh: '比萨斜塔',
    nameEn: 'Leaning Tower of Pisa',
    city: '比萨',
    country: '意大利',
    region: 'EUROPE',
    lat: 43.7230,
    lon: 10.3966,
    year: '1173 年开工',
    height: '约 56 m',
    style: '比萨罗曼式主教座堂钟楼',
    architect: '早期设计者尚无定论',
    accentHex: '#CBBBA5',
    tagline: '六圈大理石拱廊随塔身向一侧倾斜',
    overview: '钟楼建于奇迹广场，原为比萨主教座堂服务。地基的差异沉降很早就使它倾斜，后续建造对上部轴线有所修正。模型表现现存塔身与独立钟室。',
    engineeringNote: '塔内两层同心圆筒之间设螺旋楼梯，外侧各层柱廊由环形楼板承托。倾斜从底层延续到上部，但塔身并非完全笔直。',
    specs: [
      { label: '建筑高度', value: '约 56 米' },
      { label: '开敞拱廊', value: '六层' },
    ],
    defaultCamera: { position: [4.3, 4.4, 10.7], target: [0, 3.36, 0] },
    hotspots: [
      { id: 'pisa-base', label: '基座与盲拱', partName: '大理石底层',
        detail: '圆筒形底层以贴壁盲拱围合。相较上方开敞柱廊，底层保留了连续的承重墙面。',
        markerPos: [0, 0.85, 0.99], cameraPos: [2.8, 2.15, 4.25], lookTarget: [0, 0.84, 0.39] },
      { id: 'pisa-loggias', label: '六圈开敞柱廊', partName: '圆拱、柱列与外廊',
        detail: '可从圆拱下看到内筒与外廊之间的空间。从侧面旋转可辨认塔身倾斜与上部轴线的修正。',
        markerPos: [-0.14, 3.85, 0.88], cameraPos: [3.05, 4.15, 4.5], lookTarget: [-0.16, 3.72, 0.25] },
      { id: 'pisa-bells', label: '顶部钟室', partName: '较窄的开敞钟室',
        detail: '顶部钟室的直径小于下方柱廊。模型保留了钟室外轮廓和钟体的示意。',
        markerPos: [-0.39, 6.61, 0.68], cameraPos: [2.85, 6.84, 4.02], lookTarget: [-0.36, 6.5, 0.16] },
    ],
    source: { name: '比萨市旅游局', url: 'https://www.turismo.pisa.it/en/culture/detail/Piazza-del-Duomo-La-torre-pendente' },
  },
  {
    id: 'sagrada-familia',
    index: '12',
    nameZh: '圣家堂',
    nameEn: 'Basílica de la Sagrada Família',
    city: '巴塞罗那',
    country: '西班牙',
    region: 'EUROPE',
    lat: 41.4036,
    lon: 2.1744,
    year: '1882 年开工',
    height: '172.5 m',
    style: '加泰罗尼亚现代主义与哥特式结构',
    architect: '安东尼·高迪及继任建筑团队',
    accentHex: '#C99566',
    tagline: '横翼立面的钟塔环绕中央六塔',
    overview: '圣家堂的诞生立面与受难立面分列横翼两端。模型以 2026 年 6 月耶稣基督塔揭幕后的主体为参考，包含两座横翼立面、八座钟塔以及中央六塔，其中圣母塔顶端为星冠。',
    engineeringNote: '中央跨越中殿与横翼交汇处的塔体明显高于钟塔。雕刻、马赛克及仍在施工的荣耀立面按主要体量与典型构件概括。',
    specs: [
      { label: '耶稣基督塔', value: '172.5 米，顶部四向十字架' },
      { label: '模型参考状态', value: '2026 年 6 月，主体外观' },
    ],
    defaultCamera: { position: [9.2, 6.45, -5.55], target: [0, 3.38, 0] },
    hotspots: [
      { id: 'sagrada-nativity', label: '诞生立面', partName: '三座门廊与有机雕饰',
        detail: '诞生立面的三座门廊由有机形态的雕饰框起，与另一端受难立面的斜柱和锐角形成鲜明差别。',
        markerPos: [2.21, 1.17, -0.15], cameraPos: [6.3, 2.43, 2.8], lookTarget: [1.9, 1.24, -0.21] },
      { id: 'sagrada-apse', label: '后殿与圣母塔', partName: '半圆后殿、扶壁与星冠',
        detail: '圣母塔在后殿一侧，顶部星冠可以作为分辨中央塔群方位的标志。',
        markerPos: [0, 6.57, -1.52], cameraPos: [4.0, 6.55, -5.35], lookTarget: [0, 5.49, -1.10] },
      { id: 'sagrada-crossing', label: '中央塔群', partName: '耶稣基督塔和四位福音作者塔',
        detail: '高塔位于交叉部上方。顶端的四向十字架始终是整组塔群的最高点。',
        markerPos: [0, 8.12, -0.26], cameraPos: [4.9, 8.02, 4.85], lookTarget: [0, 6.97, -0.26] },
    ],
    source: { name: '圣家堂基金会', url: 'https://sagradafamilia.org/en/-/benediccio-i-inauguracio-de-la-torre-de-jesucrist' },
  },
  {
    id: 'elizabeth-tower',
    index: '13',
    nameZh: '伊丽莎白塔',
    nameEn: 'Elizabeth Tower · Big Ben',
    city: '伦敦',
    country: '英国',
    region: 'EUROPE',
    lat: 51.5007,
    lon: -0.1246,
    year: '1859',
    height: '96 m',
    style: '哥特复兴式钟楼',
    architect: '查尔斯·巴里与奥古斯都·普金',
    accentHex: '#C8A15D',
    tagline: '威斯敏斯特宫北端的四面钟塔',
    overview: '伊丽莎白塔位于威斯敏斯特宫北端。“大本钟”原指其中的大钟。展出的单体包括石砌塔身、四个钟盘、钟室及陡斜尖顶。',
    engineeringNote: '四面钟盘直径约七米。模型将表盘、刻度和指针制成立体构件，指针位置为静态示意。',
    specs: [
      { label: '建筑高度', value: '96 米' },
      { label: '钟盘', value: '四面，每面约 7 米直径' },
    ],
    defaultCamera: { position: [4.15, 4.26, 10.6], target: [0, 3.68, 0] },
    hotspots: [
      { id: 'elizabeth-shaft', label: '石质塔身', partName: '尖拱窗与角部扶壁',
        detail: '连续的竖向扶壁把方塔的面划分为窄窗和窗间石墙，层间线脚可从白模中看到。',
        markerPos: [0.19, 2.64, 0.51], cameraPos: [2.6, 2.95, 4.25], lookTarget: [0, 2.58, 0.29] },
      { id: 'elizabeth-dial', label: '四面钟盘', partName: '罗马刻度与钟针',
        detail: '钟盘分别朝向四个方向。旋转模型可看到各面钟框和刻度。',
        markerPos: [0, 4.45, 0.60], cameraPos: [2.31, 4.64, 4.18], lookTarget: [0, 4.45, 0.35] },
      { id: 'elizabeth-roof', label: '塔顶与角塔', partName: '深色屋面和金色线脚',
        detail: '四角小尖塔围住中央斜屋顶，屋面收向最上方的尖锥。',
        markerPos: [0, 6.79, 0.29], cameraPos: [2.8, 7.4, 4.42], lookTarget: [0, 6.74, 0.19] },
    ],
    source: { name: '英国议会建筑档案', url: 'https://www.parliament.uk/about/living-heritage/building/palace/big-ben/facts-figures/' },
  },
  {
    id: 'angkor-wat',
    index: '14',
    nameZh: '吴哥窟',
    nameEn: 'Angkor Wat',
    city: '暹粒',
    country: '柬埔寨',
    region: 'ASIA',
    lat: 13.4125,
    lon: 103.8670,
    year: '12 世纪上半叶',
    height: '中央塔约 65 m',
    style: '高棉古典寺山与回廊',
    architect: '苏耶跋摩二世主持营建',
    accentHex: '#AD9B76',
    tagline: '三层台地之间，五塔按梅花式布置',
    overview: '吴哥窟的主体由逐层上升的台地、回廊与圣塔构成，中央主塔与四座角塔围合成五塔组。展出范围为中心寺院和主要回廊。',
    engineeringNote: '长廊采用砂岩柱列，屋顶以逐层出挑的叠涩方式构成。陡梯连通较低平台和上层圣所。',
    specs: [
      { label: '中央主塔', value: '约 65 米' },
      { label: '三维范围', value: '核心寺院、主要台地与回廊' },
    ],
    defaultCamera: { position: [5.19, 6.37, 10.74], target: [0, 1.12, 0] },
    hotspots: [
      { id: 'angkor-gallery', label: '叠涩回廊', partName: '砂岩柱列与层叠屋面',
        detail: '回廊上的石屋面一层一层向内出挑。观察点落在朝向主入口的长廊外侧。',
        markerPos: [2.02, 0.62, 2.78], cameraPos: [6.5, 2.8, 6.55], lookTarget: [1.7, 0.59, 2.6] },
      { id: 'angkor-stairs', label: '圣院台地与陡梯', partName: '逐级升高的祭祀路径',
        detail: '外层平台较宽，靠近上层圣所的楼梯更陡。拆解可观察回廊与平台之间的位置关系。',
        markerPos: [0.01, 0.72, 2.42], cameraPos: [3.48, 2.88, 5.58], lookTarget: [0, 0.74, 1.95] },
      { id: 'angkor-towers', label: '五塔圣所', partName: '中央主塔与四角塔',
        detail: '塔的轮廓由逐层收分的叠涩石段构成。俯视可看出中央与四角的平面布置。',
        markerPos: [0, 2.52, 0.30], cameraPos: [4.89, 4.2, 5.65], lookTarget: [0, 1.92, 0] },
    ],
    source: { name: '柬埔寨 APSARA 国家管理局', url: 'https://apsaraauthority.gov.kh/2021/06/14/angkor-wat/' },
  },
  {
    id: 'petra-treasury',
    index: '15',
    nameZh: '佩特拉卡兹尼神殿',
    nameEn: 'Al-Khazneh · The Treasury',
    city: '佩特拉',
    country: '约旦',
    region: 'ASIA',
    lat: 30.3219,
    lon: 35.4515,
    year: '约公元 1 世纪初',
    height: '39.5 m',
    style: '纳巴泰岩凿陵墓与希腊化立面',
    architect: '纳巴泰工匠',
    accentHex: '#D08A69',
    tagline: '从砂岩崖面直接凿出的两层立面',
    overview: '走出蛇道峡谷，卡兹尼神殿的立面就出现在岩壁上。它因“宝库”的地方传说得名，一般被解释为纳巴泰时代的陵墓。',
    engineeringNote: '两层立面保留在原生岩体中。下层六柱承接山花，上层的断开山花让出中央圆亭和顶端石瓮。展出崖壁及外立面。',
    specs: [
      { label: '立面高度', value: '39.5 米' },
      { label: '构造方式', value: '在砂岩岩壁中直接凿刻' },
    ],
    defaultCamera: { position: [1.35, 4.42, 10.65], target: [0, 3.12, 0] },
    hotspots: [
      { id: 'petra-portal', label: '下层六柱与门廊', partName: '开口及科林斯式柱列',
        detail: '大门向岩体内退入，外部立面以修长的圆柱、柱头和山花组织。',
        markerPos: [0.48, 1.21, 0.51], cameraPos: [1.82, 2.17, 4.9], lookTarget: [0, 1.35, 0.30] },
      { id: 'petra-tholos', label: '圆亭与断开山花', partName: '上层岩凿构件',
        detail: '两侧山花在中间断开，显出带柱圆亭。顶端石瓮也来自原岩雕刻。',
        markerPos: [0.14, 4.81, 0.79], cameraPos: [2.2, 5.26, 5.64], lookTarget: [0, 4.67, 0.41] },
      { id: 'petra-rock', label: '天然砂岩层理', partName: '崖壁和刻出的立面',
        detail: '崖壁的层理和柱面风化会改变正面光泽。旋至侧面可比较雕刻部分和天然岩层的厚度。',
        markerPos: [-2.33, 3.61, 0.12], cameraPos: [-3.91, 4.23, 5.81], lookTarget: [-1.6, 3.53, 0.00] },
    ],
    source: { name: '佩特拉官方旅游与遗址资料', url: 'https://www.visitpetra.jo/en/Location/2' },
  },
  {
    id: 'chichen-itza',
    index: '16',
    nameZh: '库库尔坎神庙',
    nameEn: 'El Castillo · Temple of Kukulcán',
    city: '奇琴伊察',
    country: '墨西哥',
    region: 'AMERICAS',
    lat: 20.6829,
    lon: -88.5686,
    year: '约公元 10–12 世纪',
    height: '约 30 m',
    style: '玛雅阶梯式金字塔与顶部神殿',
    architect: '奇琴伊察玛雅工匠',
    accentHex: '#B9AC87',
    tagline: '九层方台、四向阶梯与北阶羽蛇石雕',
    overview: '库库尔坎神庙又称“大城堡”，四面阶梯都通向高处的神殿。北侧阶梯的护壁与底部羽蛇石雕是辨认朝向的标志。',
    engineeringNote: '九层台基逐层退收，主阶梯沿四面的中轴上升。模型保留阶梯踏步、护壁和顶殿的石柱。',
    specs: [
      { label: '建筑总高', value: '约 30 米（含顶殿）' },
      { label: '阶梯与台基', value: '四向阶梯 · 九层平台' },
    ],
    defaultCamera: { position: [7.4, 6.15, 9.35], target: [0, 1.75, 0] },
    hotspots: [
      { id: 'kukulcan-stairs', label: '北侧阶梯与蛇头', partName: '中轴踏步及石雕护栏',
        detail: '北阶两侧立着羽蛇头，逐级上升的护栏把视线引向顶殿。',
        markerPos: [0.65, 0.57, 3.14], cameraPos: [3.7, 2.36, 5.9], lookTarget: [0.19, 0.67, 2.89] },
      { id: 'kukulcan-terraces', label: '九层台基', partName: '层层退收的方形砌体',
        detail: '从斜角观察时，两侧台阶在转角处交汇。白模能突出平台和块石接缝。',
        markerPos: [2.1, 1.48, 2.0], cameraPos: [5.1, 3.47, 5.7], lookTarget: [1.28, 1.34, 1.50] },
      { id: 'kukulcan-temple', label: '塔顶神殿', partName: '开放柱廊与石制檐口',
        detail: '塔身的台基托起顶殿。阶梯穿出护栏后通向柱间开口。',
        markerPos: [0.33, 3.47, 0.81], cameraPos: [3.2, 4.68, 5.0], lookTarget: [0, 3.29, 0.32] },
    ],
    source: { name: '墨西哥国家人类学与历史研究所', url: 'https://www.inah.gob.mx/foto-del-dia/el-castillo-de-chichen-itza-arquitectura-astronomia-y-tiempo' },
  },
];

/**
 * Simplified, accurate geographic landmass polygons in [longitude, latitude] degrees.
 * Used purely in TypeScript to procedurally construct the 3D Earth's raised continents
 * and glowing coastline contours with zero external image or canvas textures.
 */
export interface ContinentPolygon {
  name: string;
  biome: 'temperate' | 'arid' | 'tropical' | 'arctic' | 'highland';
  ring: Array<[number, number]>;
}

export const CONTINENT_POLYGONS: ContinentPolygon[] = [
  {
    name: 'North America',
    biome: 'temperate',
    ring: [
      [-166, 65], [-161, 70], [-141, 70], [-126, 70], [-110, 68], [-94, 69],
      [-80, 64], [-64, 60], [-55, 52], [-60, 45], [-70, 42], [-75, 35],
      [-81, 25], [-83, 30], [-90, 29], [-97, 26], [-96, 19], [-88, 21],
      [-84, 10], [-78, 8], [-85, 10], [-92, 15], [-105, 20], [-111, 24],
      [-117, 32], [-124, 40], [-125, 49], [-136, 58], [-152, 60], [-162, 56],
      [-166, 65],
    ],
  },
  {
    name: 'Greenland',
    biome: 'arctic',
    ring: [
      [-52, 60], [-42, 60], [-32, 68], [-18, 76], [-24, 82], [-44, 83],
      [-60, 80], [-70, 76], [-56, 70], [-52, 60],
    ],
  },
  {
    name: 'South America',
    biome: 'tropical',
    ring: [
      [-78, 9], [-72, 12], [-62, 10], [-50, 1], [-35, -6], [-38, -14],
      [-41, -23], [-48, -28], [-54, -35], [-64, -42], [-68, -54], [-74, -52],
      [-73, -40], [-71, -30], [-71, -18], [-81, -5], [-78, 2], [-78, 9],
    ],
  },
  {
    name: 'Eurasia',
    biome: 'temperate',
    ring: [
      [-9, 37], [-9, 43], [-2, 44], [-5, 48], [2, 51], [8, 54], [10, 58],
      [5, 61], [14, 68], [28, 71], [42, 67], [58, 70], [74, 73], [104, 77],
      [135, 72], [170, 68], [172, 62], [160, 56], [142, 54], [136, 44],
      [129, 35], [126, 38], [122, 40], [120, 35], [122, 30], [118, 24],
      [110, 20], [108, 12], [103, 1], [100, 7], [98, 16], [90, 22],
      [81, 15], [77, 8], [72, 20], [66, 25], [56, 25], [59, 22], [52, 16],
      [44, 13], [35, 29], [36, 36], [27, 37], [26, 41], [24, 37.5], [22, 37],
      [20, 40], [18, 40], [16, 38], [13.5, 40.5], [11.5, 42.5], [9, 44.5],
      [5, 43], [-5, 36], [-9, 37],
    ],
  },
  {
    name: 'British Isles',
    biome: 'temperate',
    ring: [
      [-6, 50], [1, 51], [1, 55], [-3, 58], [-6, 57], [-6, 50],
    ],
  },
  {
    name: 'Japan',
    biome: 'temperate',
    ring: [
      [130, 31], [135, 34], [140, 36], [144, 43], [141, 45], [139, 39],
      [135, 36], [130, 33], [130, 31],
    ],
  },
  {
    name: 'Africa',
    biome: 'arid',
    ring: [
      [-17, 15], [-13, 28], [-6, 36], [10, 37], [12, 33], [24, 32], [33, 31],
      [40, 18], [51, 12], [41, -2], [40, -15], [35, -24], [28, -33], [18, -34],
      [14, -22], [12, -6], [9, 4], [2, 6], [-8, 5], [-16, 11], [-17, 15],
    ],
  },
  {
    name: 'Madagascar',
    biome: 'tropical',
    ring: [
      [44, -25], [47, -25], [50, -15], [49, -12], [45, -17], [44, -25],
    ],
  },
  {
    name: 'Indonesia & Borneo',
    biome: 'tropical',
    ring: [
      [96, 5], [105, -6], [116, -8], [118, 2], [110, 2], [102, 1], [96, 5],
    ],
  },
  {
    name: 'New Guinea',
    biome: 'tropical',
    ring: [
      [132, -2], [141, -3], [150, -10], [143, -9], [134, -5], [132, -2],
    ],
  },
  {
    name: 'Australia',
    biome: 'arid',
    ring: [
      [114, -22], [122, -17], [131, -12], [136, -12], [142, -11], [146, -18],
      [153.5, -27], [153, -32], [152, -34.5], [150, -37.5], [140, -38],
      [131, -32], [122, -34], [115, -34], [113, -26], [114, -22],
    ],
  },
  {
    name: 'New Zealand',
    biome: 'temperate',
    ring: [
      [167, -46], [172, -43], [178, -37], [174, -35], [171, -41], [167, -46],
    ],
  },
  {
    name: 'Antarctica',
    biome: 'arctic',
    ring: [
      [-180, -72], [-120, -73], [-60, -65], [-20, -71], [30, -70], [80, -68],
      [140, -67], [180, -72], [180, -89], [-180, -89], [-180, -72],
    ],
  },
];
