export type LandmarkId =
  | 'eiffel'
  | 'temple-of-heaven'
  | 'taj-mahal'
  | 'sydney-opera'
  | 'giza-pyramid'
  | 'colosseum'
  | 'parthenon'
  | 'burj-khalifa'
  | 'cheong-wa-dae'
  | 'empire-state'
  | 'pisa-tower'
  | 'sagrada-familia'
  | 'elizabeth-tower'
  | 'angkor-wat'
  | 'petra-treasury'
  | 'chichen-itza'
  | 'potala-palace'
  | 'petronas-towers'
  | 'st-basils'
  | 'hagia-sophia'
  | 'neuschwanstein'
  | 'hungarian-parliament'
  | 'white-house'
  | 'golden-gate-bridge'
  | 'brasilia-cathedral'
  | 'great-mosque-djenne';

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
        markerPos: [0, 1.85, 2.02],
        cameraPos: [2.85, 2.45, 6.65],
        lookTarget: [0, 1.75, 1.05],
      },
      {
        id: 'taj-dome',
        label: '双层洋葱穹顶',
        partName: '高鼓座、莲瓣穹顶与铜质鎏金尖顶',
        detail:
          '高约 35 米的球茎状主穹顶由圆柱鼓座高高托起，四周环以四座小凉亭（Chhatri），共同勾勒出柔和而饱满的天际线。',
        markerPos: [0.46, 3.85, 0.72],
        cameraPos: [3.6, 4.45, 4.4],
        lookTarget: [0, 3.72, 0],
      },
      {
        id: 'taj-minarets',
        label: '四角外倾宣礼塔',
        partName: '三层挑廊圆柱宣礼塔阵列',
        detail:
          '四座 40 余米高的白色宣礼塔立于平台四角，每座以两道环廊分隔三段，顶部以八角穹亭收口，建立完美的透视框架。',
        markerPos: [2.95, 2.25, 2.95],
        cameraPos: [6.4, 3.1, 6.4],
        lookTarget: [2.45, 1.95, 2.45],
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
      '贝尼朗角的花岗岩台基托起西侧音乐厅、东侧琼·萨瑟兰剧院和西南侧的 Bennelong 餐厅。模型取 1973 年竣工外观范围，可从港湾一侧观察北厅幕墙，也可沿城市前庭查看南阶与入口。',
    engineeringNote:
      '主壳的镜像半壳取自约 75 米半径的球面，预制肋在台基支座起拱，朝壳脊放射。侧壳连接相邻屋面，中间两道开口用青铜百叶过渡，南北前厅以夹层玻璃和金属窗梃封合。',
    specs: [
      { label: '落成年份', value: '1973 年' },
      { label: '主壳球面半径', value: '约 75 米' },
      { label: '屋面瓷砖', value: '1,056,006 片 · 120 毫米方砖' },
      { label: '地理坐标', value: '33.86° S, 151.22° E' },
    ],
    defaultCamera: { position: [8.4, 3.4, 9.9], target: [0, 1.18, 0.10] },
    hotspots: [
      {
        id: 'sydney-shells',
        label: '球面主壳与侧壳',
        partName: '两厅的层叠主壳、侧壳和过渡百叶',
        detail:
          '音乐厅和剧院各有四个主壳轮廓，较低的北前厅与最高主壳之间依次过渡。相邻主壳以侧壳和曲面接合。模型以总平面和纵剖校准相对位置，接缝位置取近似值。',
        markerPos: [1.52, 2.96, 1.86],
        cameraPos: [7.0, 3.23, 2.9],
        lookTarget: [1.49, 1.7, 1.15],
      },
      {
        id: 'sydney-glass',
        label: '北前厅玻璃幕墙',
        partName: '悬挂式玻璃幕墙、竖梃与弧面收口',
        detail:
          '音乐厅北前厅的立面由上段柱面和两道斜折面连到台基。玻璃外侧可看到青铜压条，玻璃后是钢竖梃，顶部连接混凝土托肘。模型以折面近似原曲面。',
        markerPos: [2.23, 1.04, 3.89],
        cameraPos: [2.77, 1.38, 5.25],
        lookTarget: [2.15, 1.15, 3.78],
      },
      {
        id: 'sydney-tiles',
        label: '120 毫米方砖与人字纹',
        partName: '120 毫米方砖、亮釉砖盖与哑光收边',
        detail:
          '放大可见按 120 毫米方砖换算的砖格、亮釉与低光泽边带。砖盖沿放射肋组织，页面上的人字分片与拼缝按施工图的节奏近似。',
        markerPos: [1.85, 1.86, .73],
        cameraPos: [2.33, 2.19, .30],
        lookTarget: [1.85, 1.86, .73],
      },
      {
        id: 'sydney-podium',
        label: '棕红花岗岩台基与大台阶',
        partName: '低开口海岸台基、正门凹廊与纪念性石阶',
        detail:
          '约 100 米宽的纪念性大台阶从南侧前庭抬升至平台。可在低视角比较两段阶梯、中间平台与下层入口的高差，再绕到北侧看临水露台和暗色开口带。',
        markerPos: [.46, .32, -5.06],
        cameraPos: [1.34, .72, -6.29],
        lookTarget: [.43, .30, -4.91],
      },
      {
        id: 'sydney-ribs',
        label: '壳下预制肋与支座',
        partName: '放射状混凝土肋、壳缘梁与三角支座',
        detail:
          '预制混凝土主肋自两侧支座放射至壳脊，施工论文记录主肋中心线间隔为 3.65°，截面从近支座的实心 T 形渐变为上部开口 Y 形。从北前厅玻璃内侧仰看，可沿肋条看到壳底的汇合方向。',
        markerPos: [2.61, 1.09, 3.07],
        cameraPos: [2.16, .71, 3.64],
        lookTarget: [2.61, 1.09, 3.07],
      },
      {
        id: 'sydney-restaurant',
        label: 'Bennelong 小壳组',
        partName: '低矮主壳、侧壳与独立玻璃口',
        detail:
          '餐厅位于音乐厅西南侧，以两片较小的主壳及相连侧壳覆盖。绕到南侧可同时查看小壳口、侧壳与两厅入口之间的台基空间。',
        markerPos: [1.83, 1.17, -4.34],
        cameraPos: [4.45, 1.57, -5.09],
        lookTarget: [1.83, .84, -3.22],
      },
    ],
    source: {
      name: 'Sydney Opera House · The Spherical Solution / Architecture',
      url: 'https://www.sydneyoperahouse.com/our-story/the-spherical-solution',
    },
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
        markerPos: [-1.42, 1.05, 2.28],
        cameraPos: [-5.1, 1.85, 5.2],
        lookTarget: [-1.2, 1.0, 1.85],
      },
      {
        id: 'parthenon-pediment',
        label: '山花与三陇板檐部',
        partName: '额枋、排档间饰与三角形山墙',
        detail:
          '水平石额枋承托节奏分明的三陇板檐壁，两端低缓的三角形山花曾镶嵌满绘神话群雕，定义出神庙最经典的正立面轮廓。',
        markerPos: [0, 2.12, 3.50],
        cameraPos: [2.45, 2.65, 7.65],
        lookTarget: [0, 1.55, 3.15],
      },
      {
        id: 'parthenon-cella',
        label: '内殿圣室（Cella）',
        partName: '双室内殿与卫城岩基台座',
        detail:
          '围廊内部包裹着庄严的长方形石砌内殿，昔日矗立着菲迪亚斯雕造的黄金象牙雅典娜巨像。',
        markerPos: [0, 0.92, 0],
        cameraPos: [3.85, 4.2, 3.6],
        lookTarget: [0, 0.72, 0],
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
    id: 'cheong-wa-dae',
    index: '09',
    nameZh: '青瓦台本馆',
    nameEn: 'Cheong Wa Dae · Blue House',
    city: '首尔',
    country: '韩国',
    region: 'ASIA',
    lat: 37.5866,
    lon: 126.9748,
    year: '1991',
    height: '22 m',
    style: '韩国传统八作重檐与现代花岗岩宫殿',
    architect: '金正秀（Kim Jeong-su）',
    accentHex: '#2A6CB8',
    tagline: '十五万片钴蓝青瓦覆盖的八作飞檐与北岳山麓花岗岩主馆',
    overview:
      '背倚首尔北岳山的青瓦台本馆落成于 1991 年，以约十五万片烧制精良的钴蓝色釉面青瓦覆顶而得名。建筑将朝鲜宫廷八作屋顶（歇山顶）舒展反曲的飞檐气韵，与简洁挺拔的浅灰花岗岩现代列柱融为一体，左右对称展开世宗室与忠武室两座单层翼馆，展现出庄重明朗的东亚礼制格局。',
    engineeringNote:
      '本馆主屋采用双重檐八作顶并保留两侧合阁山墙与反宇飞檐；前廊以厚重花岗岩双柱托起迎宾车廊，下方由多级石阶过渡至大庭园广场。',
    specs: [
      { label: '落成年份', value: '1991 年' },
      { label: '建筑高度', value: '22 米 · 本馆两层与双侧翼' },
      { label: '屋面特色', value: '约 15 万片传统青瓦八作顶' },
      { label: '地理坐标', value: '37.59° N, 126.97° E' },
    ],
    defaultCamera: { position: [7.8, 3.6, 8.8], target: [0, 1.35, 0] },
    hotspots: [
      {
        id: 'cwd-roof',
        label: '十五万片青瓦八作顶',
        partName: '钴蓝琉璃瓦重檐与起翘飞檐',
        detail:
          '主馆屋面呈柔和凹曲，四角飞檐昂然挑出，青蓝釉面随天光映出深浅层次，屋脊两端微微上扬并配以合阁山墙。',
        markerPos: [0, 2.55, 0.55],
        cameraPos: [4.8, 3.8, 5.4],
        lookTarget: [0, 2.25, -0.15],
      },
      {
        id: 'cwd-portico',
        label: '花岗岩柱廊与迎宾门廊',
        partName: '双层竖向柱列、迎宾车廊与御阶',
        detail:
          '浅灰色韩国花岗岩柱廊通贯两层，正中探出的平顶门廊与宽阔礼仪石阶界定出清晰的中轴入口。',
        markerPos: [0, 0.85, 1.65],
        cameraPos: [3.6, 1.9, 5.4],
        lookTarget: [0, 0.88, 0.95],
      },
      {
        id: 'cwd-wings',
        label: '世宗室与忠武室侧翼',
        partName: '对称单层青瓦翼馆与连廊',
        detail:
          '本馆东西两侧以低矮花岗岩连廊衔接地势稍低的双翼殿堂，三组青瓦屋顶高低呼应，形成稳健的横向轮廓。',
        markerPos: [3.22, 1.25, 0.55],
        cameraPos: [6.8, 2.7, 5.2],
        lookTarget: [2.8, 1.0, -0.12],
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
        markerPos: [0.95, 0.56, 0.58],
        cameraPos: [4.3, 1.76, 4.3],
        lookTarget: [0.32, 0.72, 0.29],
      },
      {
        id: 'esb-setbacks',
        label: '装饰艺术对称退台',
        partName: '纵向不锈钢竖肋与阶梯式立面收分',
        detail:
          '主塔身以对称的梯级向中心收敛，密集的银色竖向金属窗框将整座大楼拉升成一道垂直而克制的几何光柱。',
        markerPos: [0.68, 2.85, 0.46],
        cameraPos: [3.35, 3.55, 3.8],
        lookTarget: [0.35, 2.95, 0.25],
      },
      {
        id: 'esb-mast',
        label: '102 层系泊圆塔与塔尖',
        partName: '86 层观景台与银色装饰艺术圆顶天线',
        detail:
          '最初构想用于系泊跨大西洋飞艇的铝钢圆塔，如今成为曼哈顿夜空中变换色彩的璀璨冠冕与广播信号枢纽。',
        markerPos: [0.12, 6.85, 0.16],
        cameraPos: [2.75, 7.15, 3.25],
        lookTarget: [0, 6.85, 0],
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
    tagline: '六层大理石拱廊沿倾斜塔身排列',
    overview: '钟楼建于奇迹广场，原为比萨主教座堂服务。塔身很早就因差异沉降倾斜，后续建造逐层调整。模型以 2001 年加固后的现存钟楼为范围。',
    engineeringNote: '修复测绘记录了各层位置和倾角的变化。六层外廊各有三十根柱子，柱列和内筒之间留有步道，上方由券顶覆盖。顶层为露天钟室。',
    specs: [
      { label: '建筑高度', value: '约 56 米' },
      { label: '整体倾斜', value: '约 3.9°' },
      { label: '开敞拱廊', value: '六层，每层 30 柱' },
    ],
    defaultCamera: { position: [4.0, 4.3, 12.7], target: [0.18, 3.42, 0] },
    hotspots: [
      { id: 'pisa-base', label: '入口与盲拱', partName: '门洞、门楣与菱形嵌饰',
        detail: '入口嵌在首层十五跨盲拱之一。石框后退入木门，门楣上方有彩石带和带十字的半圆龛。墙脚外圈是下沉的 Catino。',
        markerPos: [.18, .76, .96], cameraPos: [.62, .96, 3.08], lookTarget: [.16, .67, .91] },
      { id: 'pisa-loggias', label: '柱廊与券顶', partName: '柱脚、柱头与内侧走廊',
        detail: '每层有三十根柱子。拱券的外侧收边、下侧券顶与后方石砌内筒各有进深。楼层入口方位仍按照片估算。',
        markerPos: [.25, 3.51, 1.02], cameraPos: [1.73, 3.63, 2.66], lookTarget: [.27, 3.50, .83] },
      { id: 'pisa-bells', label: '露天钟室', partName: '高低拱口、木钟轭与青铜钟',
        detail: '大小拱口开在不同标高。环形顶沿围住露天钟室，可以从上方看见钟体和钟轭。各钟的准确方位与装饰仍待核实。',
        markerPos: [.52, 6.69, .69], cameraPos: [1.45, 8.40, 2.25], lookTarget: [.52, 6.52, 0] },
    ],
    source: { name: 'ISPRS 钟楼激光测绘剖面', url: 'https://www.isprs.org/proceedings/xxxiv/5-W12/proceedings/04.pdf#page=3' },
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
        markerPos: [2.02, 0.72, 2.86], cameraPos: [6.5, 2.9, 6.6], lookTarget: [1.7, 0.68, 2.65] },
      { id: 'angkor-stairs', label: '圣院台地与陡梯', partName: '逐级升高的祭祀路径',
        detail: '外层平台较宽，靠近上层圣所的楼梯更陡。拆解可观察回廊与平台之间的位置关系。',
        markerPos: [0.01, 1.08, 2.02], cameraPos: [3.6, 3.2, 5.8], lookTarget: [0, 1.05, 1.75] },
      { id: 'angkor-towers', label: '五塔圣所', partName: '中央主塔与四角塔',
        detail: '塔的轮廓由逐层收分的叠涩石段构成。俯视可看出中央与四角的平面布置。',
        markerPos: [0, 3.25, 0.30], cameraPos: [5.1, 4.8, 5.9], lookTarget: [0, 2.45, 0] },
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
    tagline: '四面阶梯通向现存顶殿，北阶脚下留有两尊蛇首',
    overview: '奇琴伊察大广场的库库尔坎神庙，也称 El Castillo。模型以近现代修复后可见的外部遗址为范围，保留北向主阶、九层退台、平顶神殿和四向入口。',
    engineeringNote: '顶殿北门檐廊有两根残存蛇柱，柱后为退入的内门。柱脚失落的蛇首与北阶脚下现存的两尊蛇首是不同构件。',
    specs: [
      { label: '底边长度', value: '约 55.5 米' },
      { label: '阶梯', value: '四向，各 91 级' },
      { label: '主体退台', value: '九层' },
    ],
    defaultCamera: { position: [9.2, 6.1, 13.1], target: [0, 1.5, 0] },
    hotspots: [
      { id: 'castillo-stairs', label: '北阶与蛇首', partName: '连续踏步、两侧斜护墙与两尊蛇首',
        detail: '北向是主入口。两尊石雕位于斜护墙脚下，张口、下颌和颊部浅浮雕有各自的深度。',
        markerPos: [.76, .28, 3.25], cameraPos: [1.88, .92, 4.72], lookTarget: [.38, .31, 3.18] },
      { id: 'castillo-tiers', label: '九层台基与石板饰带', partName: '斜墙、台沿和凸出饰带',
        detail: '斜墙与台沿形成九层退台，北、西立面与另一侧可见修复程度的差异。个别石块的修补位置待核。',
        markerPos: [2.22, 1.39, 2.04], cameraPos: [4.0, 1.86, 3.49], lookTarget: [1.91, 1.42, 1.76] },
      { id: 'castillo-temple', label: '顶殿北檐廊', partName: '两根残柱、外檐廊及内门',
        detail: '扫描研究记录柱径约 0.7 米，残留柱段高约 2.5 米。两根柱子上的蛇头和大段尾部已经脱落，北侧檐廊仍可辨认。',
        markerPos: [.29, 3.05, .70], cameraPos: [.44, 3.67, 2.98], lookTarget: [0, 3.26, .58] },
    ],
    source: { name: '墨西哥国家人类学与历史研究所（INAH）', url: 'https://lugares.inah.gob.mx/es/pagina-de-elemento/2018' },
  },
  {
    id: 'potala-palace',
    index: '17',
    nameZh: '布达拉宫',
    nameEn: 'Potala Palace',
    city: '拉萨',
    country: '中国',
    region: 'ASIA',
    lat: 29.6555,
    lon: 91.1172,
    year: '1645',
    height: '117 m',
    style: '藏式堡垒宫殿与汉藏融合金顶建筑',
    architect: '五世达赖主持重修 · 藏地营造工匠',
    accentHex: '#B64638',
    tagline: '依拉萨红山峭壁层层筑起的白宫、红宫与鎏金铜顶群',
    overview:
      '矗立于拉萨玛布日山（红山）之巅的布达拉宫，是世界海拔最高、规模最宏伟的宫堡式建筑群。十三层宫宇顺应山势自下而上逐级收分，素净雄浑的白宫托起高耸庄严的赭红宫殿，最高处错落排列着汉藏合璧的鎏金铜歇山金顶，在雪域晴空下呈现出强烈的色彩与体量张力。',
    engineeringNote:
      '全部石砌墙体采用下厚上薄的内收斜度（收分）以增强抗震稳固性；墙头饰以深褐红边玛墙檐带，立面排布黑框梯形藏窗，南坡则以之字形宽大石阶贯穿崖壁。',
    specs: [
      { label: '重修年份', value: '1645 年（始建于 7 世纪）' },
      { label: '建筑高度', value: '高约 117 米 · 共 13 层' },
      { label: '结构体系', value: '花岗岩收分石墙 + 鎏金铜顶' },
      { label: '地理坐标', value: '29.66° N, 91.12° E' },
    ],
    defaultCamera: { position: [7.6, 4.4, 9.8], target: [0, 2.0, 0] },
    hotspots: [
      {
        id: 'potala-red',
        label: '红宫主殿与鎏金铜顶群',
        partName: '灵塔殿群与七座汉藏鎏金歇山顶',
        detail:
          '居中高耸的红宫以藏地赭红涂饰，屋顶密布镀金铜瓦飞檐与宝瓶宝幢，构成整座山巅宫殿最辉煌的视觉焦点。',
        markerPos: [0, 4.05, -0.25],
        cameraPos: [4.2, 4.8, 5.0],
        lookTarget: [0, 3.65, -0.35],
      },
      {
        id: 'potala-white',
        label: '收分白宫与边玛墙',
        partName: '内倾石砌堡墙、黑框藏窗与红褐檐带',
        detail:
          '白宫环绕红宫东西两侧层叠展开，微向内倾的厚重石墙顶端紧束深红褐色边玛墙，与成排梯形黑框窗形成鲜明节奏。',
        markerPos: [-2.15, 2.25, 0.72],
        cameraPos: [-5.8, 3.1, 5.8],
        lookTarget: [-1.8, 1.95, 0],
      },
      {
        id: 'potala-stairs',
        label: '红山岩基与之字形石阶',
        partName: '玛布日山崖与南坡登殿仪道',
        detail:
          '雪城外墙与角楼守卫山脚，长长的白色之字形阶梯斜切峭壁，将视线一路引向山腰德央厦庭院与宫殿主入口。',
        markerPos: [0.65, 1.22, 1.32],
        cameraPos: [4.4, 2.4, 6.2],
        lookTarget: [0.3, 1.15, 0.9],
      },
    ],
  },
  {
    id: 'petronas-towers',
    index: '18',
    nameZh: '吉隆坡双子塔',
    nameEn: 'Petronas Twin Towers',
    city: '吉隆坡',
    country: '马来西亚',
    region: 'ASIA',
    lat: 3.1579,
    lon: 101.7116,
    year: '1998',
    height: '451.9 m',
    style: '伊斯兰几何后现代超高层双塔',
    architect: '西萨·佩里（César Pelli）',
    accentHex: '#8CC5DC',
    tagline: '八角星平面、拉丝不锈钢遮阳带与双层空中天桥的银蓝双峰',
    overview:
      '矗立于吉隆坡城中城的石油双子塔高 451.9 米，至今仍是世界最高的双子摩天大楼。建筑师西萨·佩里将伊斯兰传统的八角星（Rub el Hizb）与半圆弧瓣融入 88 层钢筋混凝土塔身，通体覆以不锈钢水平遮阳翼板与银蓝低辐射玻璃幕墙，并在 41–42 层间架起举世闻名的双层空中天桥。',
    engineeringNote:
      '双塔外侧各附设一座 44 层高圆柱副塔；空中天桥采用三铰拱八字形钢斜撑支撑，容许两塔在强风中各自微幅摆动而不传递剪切应力。',
    specs: [
      { label: '落成年份', value: '1998 年' },
      { label: '建筑高度', value: '451.9 米 · 88 层双塔' },
      { label: '核心结构', value: '八角星几何核心 + 41 层双层天桥' },
      { label: '地理坐标', value: '3.16° N, 101.71° E' },
    ],
    defaultCamera: { position: [6.8, 5.2, 11.4], target: [0, 4.1, 0] },
    hotspots: [
      {
        id: 'petronas-skybridge',
        label: '41–42 层双层空中天桥',
        partName: '58.4 米双层钢构连廊与八字形斜撑拱',
        detail:
          '横跨 170 米高空的双层天桥不仅是两塔之间的应急通道与观景廊，其下方的三铰钢斜撑拱也成为双子塔最具辨识度的力学符号。',
        markerPos: [0, 3.25, 0.22],
        cameraPos: [2.6, 3.8, 5.2],
        lookTarget: [0, 3.05, 0],
      },
      {
        id: 'petronas-star',
        label: '伊斯兰八角星平面与副塔',
        partName: '十六折面星瓣塔身与拉丝不锈钢遮阳带',
        detail:
          '八个 90 度锐角与八个半圆弧瓣交替围合出极富雕塑感的立面，密排不锈钢水平遮阳板在热带阳光下闪耀银亮金属光泽。',
        markerPos: [-1.06, 4.85, 0.56],
        cameraPos: [-4.6, 5.2, 5.4],
        lookTarget: [-1.06, 4.5, 0],
      },
      {
        id: 'petronas-spire',
        label: '逐级收分塔冠与双针尖',
        partName: '60 至 88 层五级退台与 73.5 米钢塔尖',
        detail:
          '塔身自 60 层以上逐级收分五次，最终收束为层环相扣的锥形不锈钢塔冠与球环针尖，直插马来西亚天际。',
        markerPos: [1.06, 7.35, 0.14],
        cameraPos: [3.8, 7.6, 4.8],
        lookTarget: [0.4, 7.1, 0],
      },
    ],
  },
  {
    id: 'st-basils',
    index: '19',
    nameZh: '圣巴西尔大教堂',
    nameEn: "Saint Basil's Cathedral",
    city: '莫斯科',
    country: '俄罗斯',
    region: 'EUROPE',
    lat: 55.7525,
    lon: 37.6231,
    year: '1561',
    height: '47.5 m',
    style: '俄国十六世纪帐篷顶与彩釉洋葱顶群',
    architect: '波斯特尼克·雅科夫列夫（Postnik Yakovlev）',
    accentHex: '#D85A3F',
    tagline: '莫斯科红场南端九座礼拜堂聚合成的彩釉洋葱顶火焰雕塑',
    overview:
      '矗立于莫斯科红场南端的瓦西里升天大教堂建于 1555 至 1561 年，由九座独立又彼此连通的红砖礼拜堂聚合于同一座拱廊高台之上。中央 47.5 米高的八角帐篷顶主殿如火焰直冲云霄，四周环列八座高矮错落的礼拜塔楼，每座皆覆以色彩斑斓、纹样各异的螺旋、棱瓣与菱格彩釉洋葱穹顶。',
    engineeringNote:
      '外围四座较高八角塔居于四正向，四座略低塔楼居于四斜向，所有塔身过渡处均以层叠的白色科科什尼克（Kokoshnik）尖券山花衔接，东南角另立锥形帐篷钟楼。',
    specs: [
      { label: '落成年份', value: '1561 年' },
      { label: '建筑高度', value: '47.5 米（含十字架）' },
      { label: '空间格局', value: '中央帐篷主殿 + 8 座彩釉洋葱顶塔' },
      { label: '地理坐标', value: '55.75° N, 37.62° E' },
    ],
    defaultCamera: { position: [7.6, 4.4, 8.6], target: [0, 2.55, 0] },
    hotspots: [
      {
        id: 'basils-tent',
        label: '中央八角帐篷主殿',
        partName: '三层科科什尼克山花与镀金主穹顶',
        detail:
          '居中圣母代祷堂高出四周塔群，红砖八角锥顶嵌以白石肋条与绿釉环带，顶端承托纯金小洋葱顶与东正教十字架。',
        markerPos: [0, 4.55, 0.42],
        cameraPos: [4.2, 5.2, 4.8],
        lookTarget: [0, 4.15, 0],
      },
      {
        id: 'basils-domes',
        label: '八座彩釉雕纹洋葱顶',
        partName: '螺旋棱纹、菱格凸面与绿蓝红金釉面',
        detail:
          '四正向与四斜向礼拜塔各具独特釉面纹理——蓝白螺旋、绿金直棱、红绿旋纹与金绿菠萝菱格，在日光下熠熠生辉。',
        markerPos: [1.48, 3.45, 0.35],
        cameraPos: [5.4, 4.0, 4.8],
        lookTarget: [0.9, 3.2, 0.1],
      },
      {
        id: 'basils-podklet',
        label: '红砖拱廊基座与东南钟楼',
        partName: '抬升式地窖平台、罩廊阶梯与绿釉钟塔',
        detail:
          '厚重的红砖白饰高台将九座教堂连成整体，东南侧独立耸立的绿顶八角钟楼为紧凑的天际线增添错落平衡。',
        markerPos: [2.38, 1.85, 1.62],
        cameraPos: [6.0, 2.8, 5.6],
        lookTarget: [1.8, 1.65, 1.2],
      },
    ],
  },
  {
    id: 'hagia-sophia',
    index: '20',
    nameZh: '圣索菲亚大教堂',
    nameEn: 'Hagia Sophia',
    city: '伊斯坦布尔',
    country: '土耳其',
    region: 'EUROPE',
    lat: 41.0086,
    lon: 28.9802,
    year: '537 CE',
    height: '55.6 m',
    style: '拜占庭帆拱穹顶与奥斯曼宣礼塔建筑',
    architect: '安提莫斯 · 伊西多尔',
    accentHex: '#D09476',
    tagline: '以四十扇高窗托起悬浮穹顶的拜占庭结构革命与四塔天际线',
    overview:
      '公元 537 年落成于君士坦丁堡的圣索菲亚大教堂，曾以跨度 31 米的砖石中央穹顶称雄建筑史近千年。建筑师首创以四个巨型球面三角帆拱将圆形穹顶稳稳落于方形大厅之上，东西两侧逐级展开两大半穹顶与四座小半穹顶，十五世纪后四角又增建四座修长的奥斯曼铅顶宣礼塔。',
    engineeringNote:
      '中央穹顶底圈密集开启 40 扇连续拱窗，使沉重的铅覆穹顶宛如悬于光环之上；南北两侧则设厚重阶梯式外扶壁抵消穹顶巨大的水平推力。',
    specs: [
      { label: '落成年份', value: '公元 537 年' },
      { label: '建筑高度', value: '55.6 米 · 穹顶直径 31 米' },
      { label: '核心结构', value: '帆拱中央穹顶 + 东西级联半穹顶' },
      { label: '地理坐标', value: '41.01° N, 28.98° E' },
    ],
    defaultCamera: { position: [7.8, 4.8, 9.2], target: [0, 2.15, 0] },
    hotspots: [
      {
        id: 'hagia-dome',
        label: '四十窗帆拱中央穹顶',
        partName: '铅覆肋拱穹顶与环圈采光高窗',
        detail:
          '四十道径向肋拱撑起低缓饱满的铅皮穹顶，底部密排拱窗环绕成光带，顶端矗立镀金新月宝顶。',
        markerPos: [0, 3.65, 0.95],
        cameraPos: [4.2, 4.6, 5.2],
        lookTarget: [0, 3.25, 0],
      },
      {
        id: 'hagia-semidomes',
        label: '东西级联半穹顶与山墙',
        partName: '对称大半穹顶、侧翼小半穹顶与三层窗墙',
        detail:
          '两大半穹顶与四座外凸小半穹顶如波浪般向东西泄力，南北拱形大窗墙与粗壮扶壁则构成坚实骨架。',
        markerPos: [1.52, 2.55, 0.55],
        cameraPos: [5.4, 3.4, 5.6],
        lookTarget: [1.0, 2.1, 0],
      },
      {
        id: 'hagia-minarets',
        label: '四角奥斯曼细长宣礼塔',
        partName: '多阳台凹槽塔身与铅皮锥尖顶',
        detail:
          '四座不同时期增建的宣礼塔分立四角，南侧双塔三层出挑阳台，北侧双塔两层阳台，与厚重玫瑰赭石殿身形成绝妙疏密对比。',
        markerPos: [2.95, 3.85, 2.48],
        cameraPos: [6.8, 4.4, 6.2],
        lookTarget: [2.5, 3.2, 2.1],
      },
    ],
  },
  {
    id: 'neuschwanstein',
    index: '21',
    nameZh: '新天鹅堡',
    nameEn: 'Neuschwanstein Castle',
    city: '施万高',
    country: '德国',
    region: 'EUROPE',
    lat: 47.5576,
    lon: 10.7498,
    year: '1886',
    height: '65 m',
    style: '浪漫主义新罗曼式阿尔卑斯山巅城堡',
    architect: '爱德华·里德尔 · 克里斯蒂安·扬克',
    accentHex: '#9EB3C8',
    tagline: '盘踞巴伐利亚险峻岩脊的白石双翼宫殿与锥顶尖塔群',
    overview:
      '矗立于德国巴伐利亚阿尔卑斯山巅峭壁之上的新天鹅堡由路德维希二世兴建，以中世纪骑士传说与瓦格纳歌剧为灵感。建筑顺应狭长山脊自东向西逐级拔高：由醒目的红砖阶梯山墙门楼入内，经骑士屋、高大方塔与庭院，直达绝壁之上雪白挺拔的主宫殿与 65 米高的细长圆锥北塔。',
    engineeringNote:
      '主宫殿由南北两座平行陡坡板岩顶高楼组成，西侧临崖辟出双层罗曼式连续拱券观景回廊，搭配悬挑角楼与高低错落的圆锥塔尖，勾勒出经典的浪漫主义剪影。',
    specs: [
      { label: '兴建年份', value: '1869–1886 年' },
      { label: '建筑高度', value: '北塔高约 65 米 · 方塔 45 米' },
      { label: '主要建材', value: '巴伐利亚白石灰岩 + 红砖 + 蓝灰板岩顶' },
      { label: '地理坐标', value: '47.56° N, 10.75° E' },
    ],
    defaultCamera: { position: [7.6, 4.6, 8.8], target: [-0.25, 2.25, 0] },
    hotspots: [
      {
        id: 'neuschwan-palas',
        label: '白石主宫殿与西崖拱廊',
        partName: '双联陡坡板岩顶与双层罗曼券廊',
        detail:
          '五层高的雪白石灰岩主宫殿傲立西端岩脊，覆盖深蓝灰色陡坡板岩屋顶，临崖立面嵌有优美的双层拱廊与挑出角楼。',
        markerPos: [-1.45, 3.25, 0.72],
        cameraPos: [-5.6, 3.8, 5.4],
        lookTarget: [-1.4, 2.6, 0],
      },
      {
        id: 'neuschwan-towers',
        label: '65 米圆锥北塔与南楼梯塔',
        partName: '环圈老虎窗尖顶与悬挑观景方塔',
        detail:
          '南北两座高耸圆柱尖塔环抱主宫殿，塔冠环布微型老虎窗，与东侧 45 米高的悬挑方塔共同确立城堡的纵向韵律。',
        markerPos: [-1.96, 4.15, -0.98],
        cameraPos: [-4.8, 4.8, -5.2],
        lookTarget: [-1.8, 3.5, -0.5],
      },
      {
        id: 'neuschwan-gate',
        label: '红砖阶梯山墙门楼',
        partName: '东侧入口红砖堡楼与山脊庭院',
        detail:
          '与全堡雪白石材形成鲜明反差的红砖门楼扼守入口咽喉，阶梯山墙与转角圆塔引领访客步入细长的上庭院。',
        markerPos: [2.42, 2.05, 0.45],
        cameraPos: [6.0, 3.0, 4.8],
        lookTarget: [2.1, 1.75, 0.05],
      },
    ],
  },
  {
    id: 'hungarian-parliament',
    index: '22',
    nameZh: '匈牙利国会大厦',
    nameEn: 'Hungarian Parliament Building',
    city: '布达佩斯',
    country: '匈牙利',
    region: 'EUROPE',
    lat: 47.5071,
    lon: 19.0457,
    year: '1904',
    height: '96 m',
    style: '新哥特式与文艺复兴穹顶融合宫殿',
    architect: '伊姆雷·施泰因德尔（Imre Steindl）',
    accentHex: '#C95A49',
    tagline: '多瑙河东岸严整轴线对称的 96 米肋拱穹顶与尖塔林',
    overview:
      '绵延于布达佩斯多瑙河东岸 268 米长的匈牙利国会大厦，是欧洲最宏丽的新哥特式公共建筑之一。整座建筑采用绝对严格的左右对称布局，洁白石灰岩尖拱长廊、暗红陡坡屋顶与百余座纤细哥特尖塔沿河展开，正中托起高达 96 米的十六瓣新哥特肋拱中央穹顶。',
    engineeringNote:
      '96 米高度象征马扎尔人公元 896 年定居喀尔巴阡盆地的千年纪念；中央穹顶四周环绕 16 座飞扶壁尖塔，左右对称分布上下议院两座独立议会大厅。',
    specs: [
      { label: '落成年份', value: '1904 年' },
      { label: '建筑尺度', value: '长 268 米 · 宽 123 米 · 高 96 米' },
      { label: '核心结构', value: '十六瓣肋拱大穹顶 + 双议会厅对称轴' },
      { label: '地理坐标', value: '47.51° N, 19.05° E' },
    ],
    defaultCamera: { position: [6.8, 3.9, 9.6], target: [0, 1.65, 0] },
    hotspots: [
      {
        id: 'budapest-dome',
        label: '96 米十六瓣肋拱穹顶',
        partName: '十六座飞扶壁尖塔环抱的新哥特穹顶',
        detail:
          '高耸的十六边形鼓座密排哥特高窗与纤巧飞扶壁，向上收束为深灰陡尖肋拱穹顶与鎏金尖塔灯笼。',
        markerPos: [0, 3.05, 0.55],
        cameraPos: [3.8, 4.0, 5.2],
        lookTarget: [0, 2.55, 0],
      },
      {
        id: 'budapest-chambers',
        label: '对称双议会厅红顶翼楼',
        partName: '四角哥特塔尖与陡坡红瓦屋面',
        detail:
          '中央穹顶左右等距布置两座结构完全相同的议会大厅，各自配有陡峻的深红屋面与四座高耸转角尖塔。',
        markerPos: [1.96, 1.85, 0.85],
        cameraPos: [5.4, 3.1, 5.4],
        lookTarget: [1.96, 1.35, 0],
      },
      {
        id: 'budapest-arcade',
        label: '多瑙河滨尖拱长廊与尖塔林',
        partName: '连续扶壁、尖拱窗列与河岸石堤',
        detail:
          '绵延全长的石灰岩扶壁与林立屋檐的哥特小尖塔在多瑙河面拉出精致细密的竖向韵律。',
        markerPos: [-2.85, 1.15, 0.92],
        cameraPos: [-5.8, 2.3, 5.4],
        lookTarget: [-2.5, 0.85, 0.4],
      },
    ],
  },
  {
    id: 'white-house',
    index: '23',
    nameZh: '白宫',
    nameEn: 'The White House',
    city: '华盛顿',
    country: '美国',
    region: 'AMERICAS',
    lat: 38.8977,
    lon: -77.0365,
    year: '1800',
    height: '21.3 m',
    style: '帕拉第奥新古典主义联邦官邸',
    architect: '詹姆斯·霍班（James Hoban）',
    accentHex: '#E5E1D8',
    tagline: '白色阿奎亚砂岩构筑的南侧半圆爱奥尼柱廊与北侧山花门廊',
    overview:
      '位于华盛顿宾夕法尼亚大道 1600 号的白宫由爱尔兰裔建筑师詹姆斯·霍班设计，通体以涂覆亮白石灰的阿奎亚砂岩砌成。三层官邸主体恪守帕拉第奥古典比例，立面排布交替变化的三角形与弧形窗楣，南立面探出优雅的六柱半圆形爱奥尼柱廊，北立面则设庄严的四柱山花车廊，两侧以低矮柱廊翼楼收束。',
    engineeringNote:
      '南柱廊半圆形挑台（杜鲁门阳台）下方左右对称伸出两道弧形礼仪石阶，温柔衔接南草坪；屋顶以镂空石栏女儿墙遮挡低缓板岩坡顶。',
    specs: [
      { label: '落成年份', value: '1800 年（1817 年重建）' },
      { label: '建筑尺度', value: '主楼宽 51.2 米 · 深 26.1 米 · 高 21.3 米' },
      { label: '柱式特色', value: '南半圆六柱 + 北山花四柱爱奥尼柱式' },
      { label: '地理坐标', value: '38.90° N, 77.04° W' },
    ],
    defaultCamera: { position: [6.8, 3.6, 9.2], target: [0, 1.05, 0] },
    hotspots: [
      {
        id: 'wh-south-portico',
        label: '南侧半圆爱奥尼柱廊',
        partName: '六柱弧形柱廊、杜鲁门阳台与双弧石阶',
        detail:
          '南立面最富辨识度的半圆形六柱柱廊柔化了方整官邸体量，两侧优美舒展的双弧形石阶直通南草坪。',
        markerPos: [0, 1.15, 1.98],
        cameraPos: [3.2, 2.1, 5.8],
        lookTarget: [0, 1.0, 1.2],
      },
      {
        id: 'wh-north-portico',
        label: '北侧古典山花门廊',
        partName: '四柱爱奥尼迎宾车廊与三角山花',
        detail:
          '面向拉斐特广场的北门廊由高耸爱奥尼圆柱撑起端庄的古典三角山花，定义出宾夕法尼亚大道一侧的仪典正立面。',
        markerPos: [0, 1.45, -2.12],
        cameraPos: [-3.4, 2.3, -6.0],
        lookTarget: [0, 1.1, -1.2],
      },
      {
        id: 'wh-facade',
        label: '帕拉第奥窗楣与东西柱廊',
        partName: '交替三角/弧形窗楣、女儿墙与低矮侧翼',
        detail:
          '主楼立面十一跨高窗以三角与平弧山花交替装饰，东西两侧低平的白色柱廊翼楼稳固地托起中央主体。',
        markerPos: [3.25, 0.72, 0.58],
        cameraPos: [6.4, 2.4, 5.2],
        lookTarget: [2.2, 0.75, 0.1],
      },
    ],
  },
  {
    id: 'golden-gate-bridge',
    index: '24',
    nameZh: '金门大桥',
    nameEn: 'Golden Gate Bridge',
    city: '旧金山',
    country: '美国',
    region: 'AMERICAS',
    lat: 37.8199,
    lon: -122.4783,
    year: '1937',
    height: '227.4 m',
    style: '装饰艺术风格（Art Deco）大跨度悬索钢桥',
    architect: '约瑟夫·斯特劳斯 · 欧文·莫罗',
    accentHex: '#CC432E',
    tagline: '横跨太平洋金门海峡的国际橘色装饰艺术双塔悬索奇观',
    overview:
      '横跨旧金山金门海峡的金门大桥落成于 1937 年，主跨长达 1,280 米，曾长期保持世界最大悬索桥跨径纪录。两座高达 227.4 米的“国际橘”钢塔采用层层退台的装饰艺术阶梯造型，以四道简洁水平门式横梁取代繁复斜撑，优雅的抛物线主钢缆垂挂密排竖向吊索，托起海峡之上的钢桁架桥面。',
    engineeringNote:
      '建筑师欧文·莫罗摒弃传统桥塔的 X 形斜交叉支撑，改以四道逐级收窄的水平阶梯横梁强化垂直升腾感，并调配防锈且在海雾中极易辨识的国际橘涂装。',
    specs: [
      { label: '落成年份', value: '1937 年' },
      { label: '桥塔高度', value: '227.4 米（海面以上）' },
      { label: '结构体系', value: '阶梯门式钢塔 + 抛物线双主缆悬索' },
      { label: '地理坐标', value: '37.82° N, 122.48° W' },
    ],
    defaultCamera: { position: [6.8, 3.8, 9.6], target: [0, 1.65, 0] },
    hotspots: [
      {
        id: 'ggb-tower',
        label: '国际橘色装饰艺术桥塔',
        partName: '四级退台钢柱与水平阶梯门式横梁',
        detail:
          '每座 227 米桥塔自海面混凝土防撞墩逐级内收四次，四道饰有竖向凹槽的水平横梁勾勒出简洁冷峻的装饰艺术美学。',
        markerPos: [2.38, 2.75, 0.48],
        cameraPos: [5.4, 3.2, 4.4],
        lookTarget: [2.38, 2.25, 0],
      },
      {
        id: 'ggb-cables',
        label: '悬链主钢缆与竖向吊索',
        partName: '双股粗大主缆与密集钢丝吊索阵列',
        detail:
          '两条主钢缆由数万根镀锌钢丝绞合而成，自塔顶鞍座划出优美抛物线垂向跨中，再经由等距竖向吊索将荷载均匀导至锚碇。',
        markerPos: [0, 1.55, 0.46],
        cameraPos: [2.8, 2.4, 4.8],
        lookTarget: [0, 1.35, 0],
      },
      {
        id: 'ggb-deck',
        label: '钢桁架加劲桥面与桥墩',
        partName: '华伦钢桁梁、路面灯柱与两岸锚碇',
        detail:
          '桥面下方连续贯通的钢桁架抵抗太平洋强风扭转，两岸厚重的装饰艺术混凝土锚碇将整座悬索体系牢牢锁定。',
        markerPos: [-2.38, 0.85, 0.56],
        cameraPos: [-5.6, 1.85, 4.8],
        lookTarget: [-2.38, 0.9, 0],
      },
    ],
  },
  {
    id: 'brasilia-cathedral',
    index: '25',
    nameZh: '巴西利亚大教堂',
    nameEn: 'Cathedral of Brasília',
    city: '巴西利亚',
    country: '巴西',
    region: 'AMERICAS',
    lat: -15.7983,
    lon: -47.8755,
    year: '1970',
    height: '40 m',
    style: '现代主义双曲抛物面钢筋混凝土结构',
    architect: '奥斯卡·尼迈耶（Oscar Niemeyer）',
    accentHex: '#59B4D1',
    tagline: '十六根向苍穹张开的白色双曲混凝土拱肋与彩绘玻璃光冠',
    overview:
      '由巴西建筑大师奥斯卡·尼迈耶设计的巴西利亚大教堂，以极具诗意的纯几何形态打破了传统教堂的石墙封闭感。十六根高达 40 米、重逾九十吨的白色回旋镖形钢筋混凝土拱柱围成圆形，先向内收紧为压缩环，再优雅向外绽放，宛如仰望天空合十祈祷的双手，柱间镶满碧蓝彩绘玻璃幕墙。',
    engineeringNote:
      '大教堂四周环绕浅碧色圆形倒影水池，访客需经四尊青铜福音使徒雕像守卫的引桥步入地下圣堂，广场东侧并立现代主义片墙钟楼与蛋形洗礼堂。',
    specs: [
      { label: '落成年份', value: '1970 年' },
      { label: '建筑高度', value: '40 米 · 基底直径 70 米' },
      { label: '核心结构', value: '16 根双曲抛物面白色混凝土拱肋' },
      { label: '地理坐标', value: '15.80° S, 47.88° W' },
    ],
    defaultCamera: { position: [7.4, 4.2, 8.8], target: [0.1, 1.55, 0] },
    hotspots: [
      {
        id: 'brasilia-ribs',
        label: '十六根双曲白色混凝土拱肋',
        partName: '收腰压缩环与向天绽放的回旋镖柱列',
        detail:
          '十六根完全相同的曲面混凝土巨柱通过收腰处的环梁彼此抵消推力，向上挑出轻盈尖锐的冠冕轮廓。',
        markerPos: [-1.48, 2.85, 1.15],
        cameraPos: [-5.2, 3.6, 5.2],
        lookTarget: [-0.35, 2.0, 0],
      },
      {
        id: 'brasilia-glass',
        label: '蓝绿彩绘玻璃穹幕与十字架',
        partName: '肋间曲面采光玻璃帆与顶部天窗',
        detail:
          '十六片蓝白渐变的彩绘玻璃镶嵌于白色混凝土肋骨之间，昼间引入湛蓝天光，入夜则通体绽放澄澈星辉。',
        markerPos: [-0.35, 2.45, 0.95],
        cameraPos: [3.2, 3.6, 5.2],
        lookTarget: [-0.35, 2.0, 0],
      },
      {
        id: 'brasilia-annex',
        label: '环形水池、钟楼与蛋形洗礼堂',
        partName: '倒影水池、现代主义钟塔与卵形副殿',
        detail:
          '碧蓝环形水池将洁白圣殿轻轻托离地面，广场一侧以极简片墙钟楼与卵形混凝土洗礼堂构成平衡构图。',
        markerPos: [3.15, 1.15, 0.85],
        cameraPos: [6.4, 2.6, 5.2],
        lookTarget: [2.8, 0.95, 0.5],
      },
    ],
  },
  {
    id: 'great-mosque-djenne',
    index: '26',
    nameZh: '杰内大清真寺',
    nameEn: 'Great Mosque of Djenné',
    city: '杰内',
    country: '马里',
    region: 'AFRICA',
    lat: 13.9053,
    lon: -4.5553,
    year: '1907',
    height: '16 m',
    style: '苏丹-撒赫勒生土（泥砖）纪念性建筑',
    architect: '伊斯梅拉·特拉奥雷与杰内泥瓦匠行会',
    accentHex: '#CFA06A',
    tagline: '世界最大的生土建筑杰作：三塔祈祷墙、棕榈木梁与鸵鸟蛋陶顶',
    overview:
      '矗立于马里尼日尔河内陆三角洲的杰内大清真寺落成于 1907 年，是全球规模最宏伟的苏丹-撒赫勒风格生土建筑。整座清真寺以晒干泥砖与粘土灰泥砌筑于高台之上，朝向麦加的东立面耸立三座收分方塔，立面布满突出墙外的棕榈木横梁（Toron）与锯齿状尖锥扶壁，塔顶嵌有象征丰饶的白色陶制鸵鸟蛋。',
    engineeringNote:
      '遍布外墙的棕榈木横梁既是增强泥砖墙体拉力的结构筋骨，也是每年雨季后全城居民举办“涂泥节（Crépissage）”重新粉刷外墙时的永久脚手架。',
    specs: [
      { label: '落成年份', value: '1907 年' },
      { label: '建筑尺度', value: '高台宽 75 米 · 主塔高约 16 米' },
      { label: '建造材料', value: '晒干生土泥砖（Banco）+ 棕榈木横梁' },
      { label: '地理坐标', value: '13.91° N, 4.56° W' },
    ],
    defaultCamera: { position: [6.8, 4.0, 9.2], target: [0, 1.55, 0] },
    hotspots: [
      {
        id: 'djenne-towers',
        label: '三塔祈祷墙与鸵鸟蛋陶顶',
        partName: '中央米哈拉布主塔、双侧塔与白色陶顶',
        detail:
          '三座向上收分的方锥生土高塔构成最富标志性的东立面，每座塔身饰有粗壮竖肋，顶端尖锥皆冠以洁白陶瓷鸵鸟蛋。',
        markerPos: [0, 3.15, 1.85],
        cameraPos: [3.6, 3.8, 6.2],
        lookTarget: [0, 2.35, 1.5],
      },
      {
        id: 'djenne-toron',
        label: '外露棕榈木脚手梁（Toron）',
        partName: '规则成排探出泥墙的棕榈木横杆',
        detail:
          '数百根深褐色棕榈木横梁从暖赭色泥砖塔面与扶壁齐整探出，不仅赋予立面独特的光影肌理，更是年度修缮涂泥的登高梯架。',
        markerPos: [1.48, 2.05, 2.15],
        cameraPos: [4.8, 2.5, 5.6],
        lookTarget: [1.3, 1.85, 1.65],
      },
      {
        id: 'djenne-terrace',
        label: '生土高台与尖锥扶壁女墙',
        partName: '抬升泥砖台基、宽大石阶与屋顶陶盖',
        detail:
          '宽阔的高台使清真寺免受尼日尔河汛期洪水侵袭，四周环列收分扶壁与尖顶女墙，平屋顶则散落可开启的陶土通风盖。',
        markerPos: [-2.45, 1.45, 1.75],
        cameraPos: [-5.8, 2.8, 5.6],
        lookTarget: [-1.8, 1.25, 0.8],
      },
    ],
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
      [-117, 32], [-123.2, 37.6], [-124, 40], [-125, 49], [-136, 58], [-152, 60], [-162, 56],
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
      [110, 20], [108, 12], [103.8, 1.1], [101.0, 3.0], [100, 7], [98, 16], [90, 22],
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
