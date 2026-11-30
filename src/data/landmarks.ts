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
    height: '36.8 m',
    style: '明清皇家木构礼制建筑',
    architect: '明代营造司工匠',
    accentHex: '#4B83C3',
    tagline: '三重蓝琉璃攒尖顶与汉白玉祈谷坛构成的礼天穹宇',
    overview:
      '祈年殿矗立于北京天坛北部三层圆形汉白玉祈谷坛之上，是明清两代帝王孟春祈谷的圣殿。建筑以“天圆地方”与历法数理立意，整座大殿未用一根大梁与铁钉，仅凭二十八根楠木巨柱与斗拱层层承托起三重蓝色琉璃瓦攒尖顶，在晴空下呈现出庄严而轻盈的向心升腾感。',
    engineeringNote:
      '内圈四根龙井柱象征四季，中圈十二根金柱象征十二个月，外圈十二根檐柱象征十二时辰，二十四柱合契二十四节气，构成中国古代木构建筑的巅峰典范。',
    specs: [
      { label: '始建与重建', value: '1420 年始建 · 1896 年重建竣工' },
      { label: '模型尺度', value: '坛殿通高 36.8 米 · 外檐约 32.7 米' },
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
          '三层汉白玉石台通高约 5.2 米，直径自下而上为 90.3、79.3、68.2 米。南北各三出陛，东西各一出陛，每层九级。',
        markerPos: [3.4, .38, 2.4],
        cameraPos: [5.28, .85, 4.35],
        lookTarget: [3.4, .36, 2.4],
      },
      {
        id: 'toh-colonnade',
        label: '朱红列柱殿身',
        partName: '内外二十八根楠木结构柱网',
        detail:
          '外檐朱漆柱廊配以金龙和玺彩画额枋与隔扇门窗，内部四柱直贯顶层，形成通透而稳固的同心圆力学骨架。',
        markerPos: [0, .97, 1.30],
        cameraPos: [.63, 1.15, 3.15],
        lookTarget: [0, .97, 1.26],
      },
      {
        id: 'toh-roof',
        label: '三重蓝琉璃攒尖顶',
        partName: '鎏金宝顶与三层收分弧面瓦顶',
        detail:
          '三层圆形深蓝色琉璃瓦屋檐由下至上逐层收敛，屋面微曲起翘，顶端以镀金铜宝顶收束，呼应苍穹之色。',
        markerPos: [0, 3.95, .14],
        cameraPos: [1.45, 4.72, 2.10],
        lookTarget: [0, 3.66, .12],
      },
      {
        id: 'toh-eave',
        label: '檐下斗拱与南匾',
        partName: '梁枋、昂身、瓦当滴水与金书竖匾',
        detail: '金框青地的祈年殿匾悬于上层檐下。向侧上方环绕可以看见斗拱出跳、彩画板与瓦当、滴水的错层。',
        markerPos: [0, 2.76, 1.02],
        cameraPos: [.72, 2.25, 3.11],
        lookTarget: [0, 2.79, 1.00],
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
      '埃菲尔铁塔在 1889 年为巴黎世界博览会落成。模型以当代外观为范围，保留原有熟铁格构和四座装饰拱，展现现行黄棕色涂装、一层玻璃地板和 2022 年加装天线后的 330 米轮廓。',
    engineeringNote:
      '四座塔脚在一层以下沿固定角度内倾。塔腿越过一层后逐步收窄，到二层合为同一个方形格构筒。底部的四道拱是装饰构件，承重由塔腿和平台桁架承担。',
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
        detail: '四道拱按原图的 74 米直径取形。可沿拱脚查看石基、铸铁支座、塔腿主弦和格构的交接。',
        markerPos: [.86, .34, 1.16],
        cameraPos: [2.38, .47, 2.54],
        lookTarget: [1.08, .47, 1.13],
      },
      {
        id: 'eiffel-decks',
        label: '双层悬挑观景台',
        partName: '二层上下两道平台与退入玻璃',
        detail: '二层标高 115.73 米。围绕平台能看清悬挑托架、两层露台，以及从四条塔腿合并成方筒的位置。',
        markerPos: [.41, 2.90, .50],
        cameraPos: [1.64, 3.25, 2.05],
        lookTarget: [0, 2.87, .20],
      },
      {
        id: 'eiffel-spire',
        label: '塔顶穹亭与天线',
        partName: '276 米顶层观景室与广播塔尖',
        detail: '顶层平台标高 276.13 米。玻璃观景室、穹亭、广播桅杆和 2022 年加装的末端 6 米天线分件展示。',
        markerPos: [.055, 7.07, .105],
        cameraPos: [1.35, 7.68, 1.95],
        lookTarget: [0, 7.29, 0],
      },
      {
        id: 'eiffel-atrium', label: '一层开口与玻璃地板', partName: '中央留空、玻璃带和外缘承重桁架',
        detail: '一层位于 57.63 米。中央可向下望，周围的步道、玻璃地板带和展亭与熟铁边梁分别建模。',
        markerPos: [.16, 1.43, .73],
        cameraPos: [1.62, 2.26, 2.28],
        lookTarget: [0, 1.35, .32],
      },
      {
        id: 'eiffel-stairs', label: '南腿楼梯与休息平台', partName: '两段共 674 级的可见登塔路线',
        detail: '公开资料给出地面至一层 327 级、一层至二层 347 级。模型保留级数，梯段与平台位置按塔腿空间估算。',
        markerPos: [-1.015, .45, -1.04],
        cameraPos: [-2.13, .78, -1.57],
        lookTarget: [-1.02, .42, -1.01],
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
      '泰姬陵坐落在亚穆纳河南岸。切角方形主陵安置在大理石台基上，柱亭围绕中央双层穹顶，四座宣礼塔立于台基四角。',
    engineeringNote:
      '四向主拱把上下两道格屏收进深券内。模型取 1653 年主体及后换的鎏金青铜尖顶；四塔按照片轮廓约 1.5° 径向外倾，精确倾角仍待实测。',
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
        markerPos: [.1, 1.01, 2.02],
        cameraPos: [1.11, 1.34, 4.53],
        lookTarget: [.02, 1.05, 1.84],
      },
      {
        id: 'taj-dome',
        label: '双层洋葱穹顶',
        partName: '高鼓座、莲瓣穹顶与铜质鎏金尖顶',
        detail:
          '主穹顶坐在约 7 米高的鼓座上，外壳收至莲瓣冠和后换的鎏金青铜尖顶。台面四角的穹亭可以从柱间看穿。',
        markerPos: [.45, 3.40, .78],
        cameraPos: [3.6, 4.45, 4.4],
        lookTarget: [0, 3.72, 0],
      },
      {
        id: 'taj-minarets',
        label: '四角宣礼塔',
        partName: '三层挑廊圆柱宣礼塔阵列',
        detail:
          '四座 40 余米高的白色宣礼塔立于平台四角，每座以两道环廊分隔三段，顶部以八角穹亭收口，建立完美的透视框架。',
        markerPos: [3.18, 2.72, 3.10],
        cameraPos: [4.69, 3.29, 4.88],
        lookTarget: [3.10, 2.65, 3.10],
      },
      {
        id: 'taj-vaulted-stair',
        label: '南侧登台券洞',
        partName: '双梯、踏面与半覆盖石券',
        detail: '南面的两道登台阶穿过有厚度的石券，从红砂岩台地到达白大理石平台。内部梯道转折和逐级尺寸待测。',
        markerPos: [.18, .20, 3.50],
        cameraPos: [.74, .54, 5.22],
        lookTarget: [.04, .24, 3.45],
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
    height: '约 138 m',
    style: '古王国时期巨石方锥陵墓',
    architect: '赫米努（Hemiunu）',
    accentHex: '#D8A45C',
    tagline: '跨越四千五百年时光的绝对几何体与精密定向奇迹',
    overview:
      '胡夫金字塔的原外包边长约 230.36 米，估计坡度为 51°52′。现存外表可看到裸露的石灰岩砌层、北面两处不同年代的洞口和截平的塔顶。',
    engineeringNote:
      '金字塔内部并非完全实心，而是巧妙隐藏了上升走廊、挑檐大走廊以及上方设有五重减压石室的国王墓室（选择国王墓室观察点可展开示意）。',
    specs: [
      { label: '落成年份', value: '约公元前 2560 年' },
      { label: '建筑高度', value: '原高约 146.5 米 · 现高约 138 米' },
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
          '主平台对应 Petrie 测量的第 201 层，第 202 层仅余部分石块。原有尖顶已失。',
        markerPos: [0, 3.88, 0.15],
        cameraPos: [3.8, 4.4, 4.1],
        lookTarget: [0, 3.45, 0],
      },
      {
        id: 'giza-masonry',
        label: '阶梯状巨石垒层',
        partName: '高度不同的石灰岩水平砌层',
        detail:
          '现存阶梯采用 Petrie 东北角实测标高。阶高逐层变化，北侧底部仍有局部图拉石外包残段。',
        markerPos: [.79, .46, 2.89],
        cameraPos: [1.58, .83, 4.82],
        lookTarget: [.79, .48, 2.97],
      },
      {
        id: 'giza-entrances',
        label: '北面原入口与盗洞',
        partName: '上方卸荷斜梁和下方盗洞',
        detail: '原入口偏东，上方凹槽露出两层石灰岩斜梁。下方偏西的是通常称为马蒙盗洞的后开入口。',
        markerPos: [-.20, .58, 2.80],
        cameraPos: [.30, .47, 4.35],
        lookTarget: [-.07, .49, 2.87],
      },
      {
        id: 'giza-chamber',
        label: '内部墓室与廊道（示意）',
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
          '北侧保留约三十三个外环开间，前三层为通透石拱，顶层有方窗与遮阳篷桅杆托座。近看可辨券石、柱头和干砌石上的后凿孔。',
        markerPos: [.12, .97, -3.31],
        cameraPos: [1.72, 1.25, -5.68],
        lookTarget: [.15, .97, -3.23],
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
          '主管方记录中央主道两侧共有十四道地下廊，廊端曾有大型升降装置。模型展示通道格局与东段现代复铺，墙体位置和完整机械待测。',
        markerPos: [0, 0.22, 0],
        cameraPos: [2.7, 5.15, 3.05],
        lookTarget: [0, 0.18, 0],
      },
      {
        id: 'colo-buttress',
        label: '扶壁与南侧铺装',
        partName: 'Stern 砖扶壁、Valadier 递减拱和 2026 步道',
        detail: '十九世纪东西两座扶壁采用不同做法。南侧失落的环廊由 2026 年洞石步道用柱脚占地与径向接缝提示。',
        markerPos: [-3.59, .89, -.99],
        cameraPos: [-5.15, 1.83, 2.25],
        lookTarget: [-3.36, .74, -.89],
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
      '柱脚坐在微拱的台面上，角间收窄，外柱向内微倾。模型以 2026 年 6 月西山花补配后为截点，展出露天遗址，内殿 Π 形柱廊的柱位为示意。',
    specs: [
      { label: '落成年份', value: '公元前 438 年' },
      { label: '柱廊格局', value: '8 × 17 围廊多立克柱式' },
      { label: '模型范围', value: '2026 年 6 月西立面修缮后' },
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
          '原有四十六个独立柱位，四角共用。石柱直接坐在顶级台面上，柱身带二十道凹槽、鼓石拼缝和上收的弧度，柱头承托石额枋。',
        markerPos: [-1.49, .64, 2.23],
        cameraPos: [-3.10, 1.14, 3.30],
        lookTarget: [-1.54, .64, 2.22],
      },
      {
        id: 'parthenon-pediment',
        label: '山花与三陇板檐部',
        partName: '额枋、排档间饰与三角形山墙',
        detail:
          '三陇板与间饰叠在分块石额枋上。西山花从北数第六块含新补大理石，第七块全部由新石雕成，背墙也已修复。',
        markerPos: [.06, 1.87, 3.71],
        cameraPos: [1.32, 2.36, 6.30],
        lookTarget: [0, 1.68, 3.66],
      },
      {
        id: 'parthenon-cella',
        label: '内殿圣室（Cella）',
        partName: '双室内殿与卫城岩基台座',
        detail:
          '东西两室由横墙分隔，东门留出墙厚与门槛。东室浅色柱位示意原有 Π 形双层柱廊，室内屋面和雅典娜巨像已经遗失。',
        markerPos: [0, .27, -.92],
        cameraPos: [2.62, 2.65, -1.67],
        lookTarget: [0, .31, -.91],
      },
      {
        id: 'parthenon-south-breach',
        label: '南柱列缺口与补配',
        partName: '修复鼓石、断柱和额枋断端',
        detail: '南长边中央留有坍塌缺口。从东端数第五根柱的下部鼓石经过补配，大理石明度与相邻的古石不同。',
        markerPos: [1.57, .30, -1.76],
        cameraPos: [3.69, .88, -.87],
        lookTarget: [1.57, .53, -1.61],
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
    tagline: '828 米塔身由三翼扶壁核心逐级收束至钢制塔尖',
    overview:
      '哈利法塔于 2010 年开放。三翼围绕六边形混凝土核心，沿高度交替缩进，最终接入钢制塔冠和针尖。展出塔体及与塔体直接相接的裙房。',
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
        markerPos: [.02, 1.30, .392],
        cameraPos: [.42, 1.65, 1.73],
        lookTarget: [.03, 1.32, .388],
      },
      {
        id: 'burj-setbacks',
        label: '螺旋退台抗风阶梯',
        partName: '26 级截面变化、露台和幕墙收边',
        detail:
          '相邻翼在不同标高交替退缩，露台和机电带改变幕墙节奏。业主统计 26 级螺旋退台。',
        markerPos: [-.027, 3.462, .182],
        cameraPos: [.47, 3.89, 1.44],
        lookTarget: [.012, 3.50, .17],
      },
      {
        id: 'burj-spire',
        label: '200 米伸缩钢构塔尖',
        partName: '超高层铝合金幕墙与针形尖顶',
        detail:
          '结构在 156 层附近由混凝土过渡到钢构。外部依次可见窄翼、金属外罩、套接段和顶端检修盖。',
        markerPos: [.013, 7.59, 0],
        cameraPos: [.63, 7.89, .96],
        lookTarget: [0, 7.58, 0],
      },
      { id: 'burj-podium', label: '裙房入口与雨棚', partName: '入口门扇、落客平台和独立挑棚',
        detail: '业主总平面区分酒店、住宅和办公室的进场路径。各入口在相邻塔翼之间接上裙房。',
        markerPos: [.352, .052, .200], cameraPos: [.82, .19, .51], lookTarget: [.387, .052, .220] },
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
    height: '约 22–24 m',
    style: '韩国传统八作顶与现代花岗岩宫殿',
    architect: '正林建筑（Junglim Architecture）',
    accentHex: '#2A6CB8',
    tagline: '十五万片钴蓝青瓦覆盖的八作飞檐与北岳山麓花岗岩主馆',
    overview:
      '背倚首尔北岳山的青瓦台本馆落成于 1991 年，以约十五万片烧制精良的钴蓝色釉面青瓦覆顶而得名。建筑将朝鲜宫廷八作屋顶（歇山顶）舒展反曲的飞檐气韵，与简洁挺拔的浅灰花岗岩现代列柱融为一体，左右对称展开世宗室与忠武室两座单层翼馆，展现出庄重明朗的东亚礼制格局。',
    engineeringNote:
      '本馆以单座八作顶覆盖两层主厅，层间挑出花岗岩横带。独立青绿瓦门廊由四根圆形石柱支承，屋面与主厅檐口形成两级进深。',
    specs: [
      { label: '落成年份', value: '1991 年' },
      { label: '建筑规模', value: '本馆地上两层 · 建筑面积约 4,305 平方米' },
      { label: '屋面特色', value: '约 15 万片传统青瓦八作顶' },
      { label: '地理坐标', value: '37.59° N, 126.97° E' },
    ],
    defaultCamera: { position: [5.9, 2.60, 8.80], target: [0, .81, .10] },
    hotspots: [
      {
        id: 'cwd-roof',
        label: '十五万片青瓦八作顶',
        partName: '青蓝釉瓦、白色脊身与起翘翼角',
        detail:
          '主馆屋面呈柔和凹曲，四角飞檐昂然挑出，青蓝釉面随天光映出深浅层次，屋脊两端微微上扬并配以合阁山墙。',
        markerPos: [.19, 1.44, .91],
        cameraPos: [2.3, 2.46, 4.0],
        lookTarget: [.12, 1.36, .72],
      },
      {
        id: 'cwd-portico',
        label: '花岗岩柱廊与迎宾门廊',
        partName: '四根圆柱、台阶与退入门扇',
        detail:
          '门廊四根圆柱分成三开间，后方玻璃门扇退入，柱脚与礼仪台阶分件。主厅正面可见矩形壁柱及层间横带。',
        markerPos: [-.29, .44, 2.07],
        cameraPos: [.53, .62, 3.22],
        lookTarget: [-.29, .44, 2.01],
      },
      {
        id: 'cwd-wings',
        label: '世宗室与忠武室侧翼',
        partName: '对称单层青瓦翼馆与连廊',
        detail:
          '本馆东西两侧以低矮花岗岩连廊衔接地势稍低的双翼殿堂，三组青瓦屋顶高低呼应，形成稳健的横向轮廓。',
        markerPos: [-2.60, .65, .70],
        cameraPos: [-5.2, 1.66, 3.55],
        lookTarget: [-2.84, .56, .32],
      },
      {
        id: 'cwd-soffit',
        label: '门廊檐底与彩画',
        partName: '梁枋、椽头与檐口瓦当',
        detail: '沿门廊下方可看出挑檐底和绿红彩画。现有近照支持构造层次及色系，彩画图样和瓦当数量按近景概括。',
        markerPos: [.39, .68, 2.26],
        cameraPos: [.69, .45, 2.97],
        lookTarget: [.39, .67, 2.20],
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
        markerPos: [0, .21, 1.25],
        cameraPos: [.39, .38, 2.40],
        lookTarget: [0, .225, 1.24],
      },
      {
        id: 'esb-setbacks',
        label: '装饰艺术对称退台',
        partName: '纵向不锈钢竖肋与阶梯式立面收分',
        detail:
          '主塔身以对称的梯级向中心收敛，密集的银色竖向金属窗框将整座大楼拉升成一道垂直而克制的几何光柱。',
        markerPos: [.42, 1.81, .56],
        cameraPos: [3.52, 2.91, 3.11],
        lookTarget: [.26, 2.33, .56],
      },
      {
        id: 'esb-mast',
        label: '102 层系泊圆塔与塔尖',
        partName: '86 层观景台与银色装饰艺术圆顶天线',
        detail:
          '最初构想用于系泊跨大西洋飞艇的铝钢圆塔，如今成为曼哈顿夜空中变换色彩的璀璨冠冕与广播信号枢纽。',
        markerPos: [.12, 6.85, .10],
        cameraPos: [1.87, 7.22, 2.07],
        lookTarget: [0, 6.77, 0],
      },
      {
        id: 'esb-observatory',
        label: '86 层室外观景台',
        partName: '女儿墙、外廊和金属栏杆',
        detail: '86 层室外平台距街面 1,050 英尺，环绕桅杆基座。102 层为两百英尺之上的室内观景层。',
        markerPos: [.27, 6.00, .33],
        cameraPos: [1.24, 6.23, 1.46],
        lookTarget: [.22, 5.96, .24],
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
    overview: '诞生立面与受难立面分列横翼两端。模型展示 2026 年 6 月 10 日的主体外观，包括八座钟塔、中央六塔、后殿与西圣器室。荣耀面保留施工期的低层石构。',
    engineeringNote: '中央六塔由石材板构成，相交曲面接合处形成竖肋。模型按档案区分曲面数量，窗跨和雕饰采用简化几何。',
    specs: [
      { label: '耶稣基督塔', value: '172.5 米，塔顶十字高 17 米' },
      { label: '模型参考状态', value: '2026 年 6 月，主体外观' },
    ],
    defaultCamera: { position: [9.2, 6.45, 5.55], target: [0, 3.82, 0] },
    hotspots: [
      { id: 'sagrada-nativity', label: '诞生立面', partName: '三座门廊与有机雕饰',
        detail: '诞生立面的三座门廊由有机形态的雕饰框起，与另一端受难立面的斜柱和锐角形成鲜明差别。',
        markerPos: [1.68, 1.23, 0], cameraPos: [4.17, 1.95, .86], lookTarget: [1.57, 1.24, 0] },
      { id: 'sagrada-passion', label: '受难立面', partName: '斜柱、细柱与青铜门',
        detail: '六根下部斜柱承起门廊横梁。三角檐下每三根细柱为一组，与下部柱列对应。',
        markerPos: [-1.66, .79, 0], cameraPos: [-3.97, 1.31, .48], lookTarget: [-1.54, .83, 0] },
      { id: 'sagrada-apse', label: '后殿与圣母塔', partName: '半圆后殿、扶壁与星冠',
        detail: '七座礼拜堂沿后殿呈放射状布置。圣母塔的蓝白马赛克灯笼承托直径 7.5 米的十二角星。',
        markerPos: [0, 6.51, -1.18], cameraPos: [3.0, 6.7, -4.7], lookTarget: [0, 5.76, -1.12] },
      { id: 'sagrada-sacristy', label: '西圣器室', partName: '西圣器室与修道廊',
        detail: '43 米高的圣器室位于受难立面与后殿之间，穹顶由十二个相交曲面形成。',
        markerPos: [-1.51, 1.30, -1.66], cameraPos: [-3.2, 1.60, -2.84], lookTarget: [-1.26, 1.04, -1.45] },
      { id: 'sagrada-crossing', label: '中央塔群', partName: '耶稣基督塔和四位福音作者塔',
        detail: '高塔位于交叉部上方。顶端的四向十字架始终是整组塔群的最高点。',
        markerPos: [0, 8.18, 0], cameraPos: [3.14, 8.4, 2.6], lookTarget: [0, 7.70, 0] },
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
    height: '96.3 m',
    style: '哥特复兴式钟楼',
    architect: '查尔斯·巴里与奥古斯都·普金',
    accentHex: '#C8A15D',
    tagline: '威斯敏斯特宫北端的四面钟塔',
    overview: '伊丽莎白塔位于威斯敏斯特宫北端。模型展示 2022 年大修后的钟塔外观，包括石砌塔身、四面钟、钟室外部、铸铁尖顶和 Ayrton Light。',
    engineeringNote: '每面钟直径 7 米，由铸铁框和 324 片乳白玻璃组成。普鲁士蓝钟针统一静态示意为 5:43。',
    specs: [
      { label: '建筑高度', value: '约 96.3 米' },
      { label: '钟盘', value: '四面，每面约 7 米直径' },
    ],
    defaultCamera: { position: [4.15, 4.26, 10.6], target: [0, 3.68, 0] },
    hotspots: [
      { id: 'elizabeth-shaft', label: '石质塔身', partName: '尖拱窗与角部扶壁',
        detail: '连续的竖向扶壁把方塔的面划分为窄窗和窗间石墙，层间线脚可从白模中看到。',
        markerPos: [.18, 2.64, .48], cameraPos: [.75, 2.83, 1.52], lookTarget: [.15, 2.58, .449] },
      { id: 'elizabeth-dial', label: '四面钟盘', partName: '罗马刻度与钟针',
        detail: '可在正面辨认乳白玻璃分片、普鲁士蓝分钟圈、透雕钟针和上缘六面圣乔治盾徽。',
        markerPos: [0, 4.425, .601], cameraPos: [.17, 4.49, 1.73], lookTarget: [0, 4.45, .56] },
      { id: 'elizabeth-roof', label: '塔顶与角塔', partName: '深色屋面和金色线脚',
        detail: '四角小尖塔围住铸铁屋面，屋瓦接缝、老虎窗、球饰与十字尖顶可分别观察。',
        markerPos: [0, 5.56, .406], cameraPos: [1.55, 7.12, 2.65], lookTarget: [0, 6.27, .12] },
      { id: 'elizabeth-louvers', label: '钟室尖拱与百叶', partName: '石框进深与后侧百叶',
        detail: '尖拱石框外挑，深色百叶退入其后，旋到斜侧可以看出两层之间的距离。',
        markerPos: [.23, 5.11, .505], cameraPos: [1.02, 5.23, 1.74], lookTarget: [.15, 5.11, .468] },
      { id: 'elizabeth-ayrton', label: 'Ayrton Light 灯笼', partName: '铸铁立柱、玻璃和上下檐',
        detail: '灯笼宽约 2.7 米、高约 3.7 米，现由 LED 点亮，模型保留可从四面观察的框和独立玻璃。',
        markerPos: [0, 6.09, .259], cameraPos: [.55, 6.24, 1.17], lookTarget: [0, 6.105, .2] },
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
    overview: '吴哥窟的中心寺院由三层台地、围廊与五塔构成。模型按 2010 年代至 2024 年可辨认的砂岩外观，展示两座藏经阁和短段西引道。',
    engineeringNote: '中心台地四面各有两道角梯及一条轴梯。外层长廊的主叠涩石拱和外侧半拱分别由柱列支承，内壁保留浮雕带的位置与高度。',
    specs: [
      { label: '中央主塔', value: '约 65 米' },
      { label: '三维范围', value: '核心寺院、主要台地与回廊' },
    ],
    defaultCamera: { position: [5.8, 4.36, 9.96], target: [0, .70, .58] },
    hotspots: [
      { id: 'angkor-gallery', label: '叠涩回廊', partName: '砂岩柱列与层叠屋面',
        detail: '回廊上的石屋面一层一层向内出挑。观察点落在朝向主入口的长廊外侧。',
        markerPos: [2.08, .30, 4.12], cameraPos: [2.8, .55, 5.15], lookTarget: [2.07, .28, 4.12] },
      { id: 'angkor-stairs', label: '圣院台地与陡梯', partName: '逐级升高的祭祀路径',
        detail: 'Bakan 台地的八道角梯与四道轴梯沿四边分布。西轴梯坡度较缓，可以从斜视比较台阶与护墙。',
        markerPos: [.69, .52, 1.09], cameraPos: [1.42, 1.29, 2.47], lookTarget: [.59, .58, 1.03] },
      { id: 'angkor-towers', label: '五塔圣所', partName: '中央主塔与四角塔',
        detail: '塔的轮廓由逐层收分的叠涩石段构成。俯视可看出中央与四角的平面布置。',
        markerPos: [0, 2.04, 0.13], cameraPos: [2.36, 3.15, 2.71], lookTarget: [0, 1.39, 0] },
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
    defaultCamera: { position: [1.04, 4.0, 13.8], target: [0, 3.0, -1.02] },
    hotspots: [
      { id: 'petra-portal', label: '下层六柱与门廊', partName: '独立柱、回接岩柱与内退门洞',
        detail: '中间两柱独立，外侧四柱连回岩体。左起第三柱于 1961 至 1962 年用原有部分石件重立。',
        markerPos: [.49, 1.2, .07], cameraPos: [1.63, 1.53, 3.94], lookTarget: [.40, 1.04, -.08] },
      { id: 'petra-tholos', label: '圆亭与断开山花', partName: '上层岩凿构件',
        detail: '两侧山花在中间断开，显出带柱圆亭。顶端石瓮也来自原岩雕刻。',
        markerPos: [.22, 4.63, .31], cameraPos: [1.86, 5.18, 4.61], lookTarget: [.14, 4.61, .18] },
      { id: 'petra-rock', label: '天然砂岩层理', partName: '崖壁和刻出的立面',
        detail: '崖壁的层理和柱面风化会改变正面光泽。旋至侧面可比较雕刻部分和天然岩层的厚度。',
        markerPos: [-2.54, 3.48, .04], cameraPos: [-4.71, 4.12, 4.96], lookTarget: [-2.46, 3.46, -.31] },
      { id: 'petra-threshold', label: '前庭台阶与门槛', partName: '四阶前庭、七阶主门与门槛圆孔',
        detail: '前庭宽约 14 米，进深约 6 米。再上七阶到主门，门槛有直径约 33 厘米的圆孔，右侧可见小池。',
        markerPos: [-.22, .43, -.94], cameraPos: [-.44, .94, .65], lookTarget: [-.11, .39, -.82] },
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
    height: '约 116 m',
    style: '藏式堡垒宫殿与汉藏融合金顶建筑',
    architect: '五世达赖主持重修 · 藏地营造工匠',
    accentHex: '#B64638',
    tagline: '依拉萨红山峭壁层层筑起的白宫、红宫与鎏金铜顶群',
    overview:
      '矗立于拉萨玛布日山（红山）之巅的布达拉宫，是世界海拔最高、规模最宏伟的宫堡式建筑群。十三层宫宇顺应山势自下而上逐级收分，素净雄浑的白宫托起高耸庄严的赭红宫殿，最高处错落排列着汉藏合璧的鎏金铜歇山金顶，在雪域晴空下呈现出强烈的色彩与体量张力。',
    engineeringNote:
      '红宫与白宫以收分石墙、边玛檐带和不同层次的平顶相接。南坡折返道跨过岩坡与挡土墙，在东侧转入约 1,500 平方米的德阳厦庭院。',
    specs: [
      { label: '重修年份', value: '1645 年（始建于 7 世纪）' },
      { label: '主楼高度', value: '约 115.7 米 · 13 层口径' },
      { label: '结构体系', value: '花岗岩收分石墙 + 鎏金铜顶' },
      { label: '地理坐标', value: '29.66° N, 91.12° E' },
    ],
    defaultCamera: { position: [7.6, 4.4, 9.8], target: [0, 2.0, 0] },
    hotspots: [
      {
        id: 'potala-red',
        label: '红宫主殿与鎏金铜顶群',
        partName: '灵塔殿群与鎏金铜顶',
        detail:
          '居中高耸的红宫以藏地赭红涂饰，屋顶密布镀金铜瓦飞檐与宝瓶宝幢，构成整座山巅宫殿最辉煌的视觉焦点。',
        markerPos: [-.46, 3.94, -.60],
        cameraPos: [1.9, 4.64, 2.8],
        lookTarget: [-.46, 3.75, -.49],
      },
      {
        id: 'potala-white',
        label: '收分白宫与边玛墙',
        partName: '内倾石砌堡墙、黑框藏窗与红褐檐带',
        detail:
          '白宫环绕红宫东西两侧层叠展开，微向内倾的厚重石墙顶端紧束深红褐色边玛墙，与成排梯形黑框窗形成鲜明节奏。',
        markerPos: [-2.28, 2.50, .83],
        cameraPos: [-3.82, 2.67, 2.55],
        lookTarget: [-2.27, 2.49, .78],
      },
      {
        id: 'potala-stairs',
        label: '红山岩基与之字形石阶',
        partName: '玛布日山崖与南坡登殿仪道',
        detail:
          '白色护墙沿山坡折返，石级与休息平台随高差转向，并在东侧接入德阳厦。各段长度与踏步数为模型估算。',
        markerPos: [2.23, 1.37, 2.35],
        cameraPos: [3.70, 2.38, 5.12],
        lookTarget: [2.3, 1.38, 2.35],
      },
      {
        id: 'potala-deyangshar',
        label: '德阳厦东平台与入口',
        partName: '阿嘎土台面、矮墙、踏步与门廊',
        detail: '东侧平台约 1,500 平方米，为白宫前的开敞院落。模型表现登殿路、庭院与退入门廊的高差。',
        markerPos: [2.60, 2.22, 1.51],
        cameraPos: [3.56, 2.71, 2.93],
        lookTarget: [2.55, 2.22, 1.44],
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
      '两塔各有一座朝公园的 44 层副塔。双层天桥下方的四根斜撑在第 29 层接入球铰，桥端和中段支座可随两塔风致位移滑动或转动。',
    specs: [
      { label: '落成年份', value: '1998 年' },
      { label: '建筑高度', value: '451.9 米 · 88 层双塔' },
      { label: '平面与结构', value: '八角星幕墙平面、方形核心及 41–42 层天桥' },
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
        markerPos: [0, 3.17, .065],
        cameraPos: [.55, 3.35, 1.72],
        lookTarget: [0, 3.13, .04],
      },
      {
        id: 'petronas-star',
        label: '伊斯兰八角星平面与副塔',
        partName: '十六折面星瓣塔身与拉丝不锈钢遮阳带',
        detail:
          '八个 90 度锐角与八个半圆弧瓣交替围合出极富雕塑感的立面，密排不锈钢水平遮阳板在热带阳光下闪耀银亮金属光泽。',
        markerPos: [-.88, 3.20, .91],
        cameraPos: [-2.45, 3.75, 3.28],
        lookTarget: [-.93, 3.30, .58],
      },
      {
        id: 'petronas-spire',
        label: '逐级收分塔冠与双针尖',
        partName: '六处收分、锥冠与 73.5 米钢塔尖',
        detail:
          '双塔外缘分段向内收束。每支钢塔尖由锥冠承托，中央环球由十四道钢管组成，上方另有球体和针尖。',
        markerPos: [.999, 7.32, .06],
        cameraPos: [2.7, 8.14, 2.48],
        lookTarget: [1.0, 7.39, 0],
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
    height: '通高约 65 m',
    style: '俄国十六世纪帐篷顶与彩色洋葱顶群',
    architect: '波斯特尼克·雅科夫列夫（Postnik Yakovlev）',
    accentHex: '#D85A3F',
    tagline: '共用砖石高台的九座原建教堂与各具纹样的彩色铜顶',
    overview:
      '圣母代祷大教堂的九座原建教堂建于 1555 至 1561 年，共用砖石高台。现状还包含两座后来增建的下教堂、封闭外廊和东南侧钟楼。',
    engineeringNote:
      '四正向教堂采用八角塔体，四斜向教堂以方形基座托起圆形鼓座。中央帐篷顶与东南钟楼各有独立的屋面和开口。',
    specs: [
      { label: '落成年份', value: '1561 年' },
      { label: '高度口径', value: '通高约 65 米，中央教堂 47.5 米' },
      { label: '空间格局', value: '9 座原建教堂、2 座下教堂与钟楼' },
      { label: '地理坐标', value: '55.75° N, 37.62° E' },
    ],
    defaultCamera: { position: [-8.2, 3.8, -9.3], target: [0, 2.63, 0] },
    hotspots: [
      {
        id: 'basils-tent',
        label: '中央八角帐篷主殿',
        partName: '三层科科什尼克山花与镀金主穹顶',
        detail:
          '中央圣母代祷堂高出四周塔群。八角帐篷顶从科科什尼克山花起拱，上承镀金小洋葱顶与东正教十字架。',
        markerPos: [-.37, 4.43, -.23],
        cameraPos: [-3.2, 5.2, -3.4],
        lookTarget: [0, 4.33, 0],
      },
      {
        id: 'basils-domes',
        label: '八座彩色洋葱顶',
        partName: '彩绘铜板、螺旋棱纹与菱格凸面',
        detail:
          '1967 至 1969 年大修以手工成形的铜板接替旧铁板。北侧为蓝白竖棱，东侧为绿金螺旋，南侧为红白锯齿，西侧为红绿菱格。',
        markerPos: [-1.55, 3.62, -.29],
        cameraPos: [-4.02, 4.15, -2.55],
        lookTarget: [-1.15, 3.43, -.18],
      },
      {
        id: 'basils-podklet',
        label: '红砖拱廊基座与东南钟楼',
        partName: '抬升式地窖平台、罩廊阶梯与钟楼',
        detail:
          '厚重的红砖白饰高台将九座教堂连成整体，东南侧独立耸立的绿顶八角钟楼为紧凑的天际线增添错落平衡。',
        markerPos: [2.68, 1.96, 1.81],
        cameraPos: [4.6, 2.55, 4.4],
        lookTarget: [2.38, 1.76, 1.71],
      },
      { id: 'basils-porches', label: '西面阶梯门廊', partName: '砖拱、踏面与双帐篷屋顶',
        detail: '朝克里姆林宫的两处楼梯门廊通向外廊。下阶和中台上方覆盖独立的小帐篷顶。',
        markerPos: [-1.76, .66, -2.96], cameraPos: [-3.16, 1.08, -4.28], lookTarget: [-1.75, .73, -2.78] },
      { id: 'basils-lower', label: '两座下教堂', partName: '圣巴西尔下教堂与圣约翰下教堂',
        detail: '1588 与 1672 年的两处下教堂沿东侧分开。带小鼓座的是圣巴西尔下教堂，另一处低屋顶连接南侧钟楼一带。',
        markerPos: [2.56, .89, -1.71], cameraPos: [4.13, 1.65, -1.25], lookTarget: [2.16, .75, -.71] },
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
      '中央穹顶底圈有 40 扇拱窗，四座主墩与帆拱承托穹顶。东西两端接大半穹顶，南北外扶壁保留后世叠加的加固形态。',
    specs: [
      { label: '落成年份', value: '公元 537 年' },
      { label: '穹顶内冠标高', value: '55.60 米 · 跨约 31 米' },
      { label: '核心结构', value: '帆拱中央穹顶 + 东西级联半穹顶' },
      { label: '地理坐标', value: '41.01° N, 28.98° E' },
    ],
    defaultCamera: { position: [6.08, 3.24, 7.28], target: [-.22, 1.46, 0] },
    hotspots: [
      {
        id: 'hagia-dome',
        label: '四十窗帆拱中央穹顶',
        partName: '铅覆肋拱穹顶与环圈采光高窗',
        detail:
          '四十道径向肋拱撑起低缓饱满的铅皮穹顶，底部密排拱窗环绕成光带，顶端矗立镀金新月宝顶。',
        markerPos: [.16, 2.16, .91],
        cameraPos: [1.35, 2.92, 2.49],
        lookTarget: [.16, 2.21, .83],
      },
      {
        id: 'hagia-semidomes',
        label: '东西级联半穹顶与山墙',
        partName: '两座大半穹顶、四侧龛与阶梯外扶壁',
        detail:
          '两大半穹顶沿长轴排布，下接侧龛和东后殿。转向侧面可看窗墙、外扶壁的不同出挑和屋面高差。',
        markerPos: [1.39, 1.77, .33],
        cameraPos: [3.63, 2.81, 2.68],
        lookTarget: [1.41, 1.57, .29],
      },
      {
        id: 'hagia-minarets',
        label: '四角奥斯曼细长宣礼塔',
        partName: '单层阳台、支托与铅皮锥顶',
        detail:
          '四塔每塔一层外挑阳台。西侧双塔石身较粗，东北塔较细，东南塔用红砖。东北塔于 2026 年完成修缮。',
        markerPos: [1.96, 1.98, 1.68],
        cameraPos: [3.15, 2.27, 3.05],
        lookTarget: [1.96, 1.98, 1.63],
      },
      { id: 'hagia-narthex', label: '西侧双前厅', partName: '双门墙、深券与两段屋面',
        detail: '外前厅较低，内前厅较深，接主厅的内墙有九道门。中央保留尺寸较大的帝王门。',
        markerPos: [-2.77, .24, .09], cameraPos: [-4.12, .50, .58], lookTarget: [-2.75, .24, .09] },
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
    year: '1892',
    height: '65 m',
    style: '浪漫主义新罗曼式阿尔卑斯山巅城堡',
    architect: '爱德华·里德尔 · 克里斯蒂安·扬克',
    accentHex: '#9EB3C8',
    tagline: '盘踞巴伐利亚险峻岩脊的白石双翼宫殿与锥顶尖塔群',
    overview:
      '矗立于德国巴伐利亚阿尔卑斯山巅峭壁之上的新天鹅堡由路德维希二世兴建，以中世纪骑士传说与瓦格纳歌剧为灵感。建筑顺应狭长山脊自东向西逐级拔高：由醒目的红砖阶梯山墙门楼入内，经骑士屋、高大方塔与庭院，直达绝壁之上雪白挺拔的主宫殿与 65 米高的细长圆锥北塔。',
    engineeringNote:
      '两段五层宫楼顺岩脊以钝角相接，分别覆盖板岩坡屋面。临崖一端的两层券廊和挑楼面向山谷，45 米方塔立在庭院北侧。',
    specs: [
      { label: '兴建年份', value: '1869–1892 年' },
      { label: '建筑高度', value: '北塔高约 65 米 · 方塔 45 米' },
      { label: '主要建材', value: '巴伐利亚白石灰岩 + 红砖 + 蓝灰板岩顶' },
      { label: '地理坐标', value: '47.56° N, 10.75° E' },
    ],
    defaultCamera: { position: [-6.35, 4.18, -8.83], target: [-.12, 1.84, 0] },
    hotspots: [
      {
        id: 'neuschwan-palas',
        label: '白石主宫殿与西崖拱廊',
        partName: '双联陡坡板岩顶与双层罗曼券廊',
        detail:
          '宫楼的浅色外皮为石灰岩，墙体为砖砌。临崖两层券廊分别设踏面、拱券和挑托。',
        markerPos: [-3.39, 2.17, .16],
        cameraPos: [-5.15, 2.84, -.35],
        lookTarget: [-3.33, 2.15, .19],
      },
      {
        id: 'neuschwan-towers',
        label: '北塔与南楼梯塔',
        partName: '叠层挑台、老虎窗与板岩锥顶',
        detail:
          '北塔自基部至尖顶约 65 米，塔冠由支托、挑台和锥顶分段。南楼梯塔在另一侧接入宫楼。',
        markerPos: [-2.44, 3.15, -.87],
        cameraPos: [-3.61, 3.51, -2.40],
        lookTarget: [-2.35, 3.10, -.79],
      },
      {
        id: 'neuschwan-gate',
        label: '红砖阶梯山墙门楼',
        partName: '红砖门楼、透空门洞与下庭院',
        detail:
          '相比石灰岩外墙，门楼保留外露红砖。台阶式山花下的深门洞连通进场坡道与下庭院。',
        markerPos: [3.16, .92, -.01],
        cameraPos: [4.16, 1.05, .30],
        lookTarget: [3.15, .85, -.01],
      },
      { id: 'neuschwan-court', label: '上下庭院与方塔', partName: '庭院踏步、北侧方塔与未建礼拜堂基线',
        detail: '上下庭院分标高，方塔在北侧与骑士屋一线。设计中的礼拜堂留在地面轮廓。',
        markerPos: [1.70, 1.55, -.58], cameraPos: [2.79, 2.05, .30], lookTarget: [1.62, 1.52, -.55] },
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
    style: '巴洛克平面组织与新哥特式立面',
    architect: '伊姆雷·施泰因德尔（Imre Steindl）',
    accentHex: '#C95A49',
    tagline: '多瑙河东岸严整轴线对称的 96 米肋拱穹顶与尖塔林',
    overview:
      '绵延于布达佩斯多瑙河东岸的匈牙利国会大厦，以古典对称的院落平面承载新哥特式立面。石灰岩尖拱、深色板岩陡坡屋面与细密尖塔沿河展开，中央横翼托起 96 米高的十六边形穹顶。',
    engineeringNote:
      '十六边形穹顶厅居中，两座议会厅沿河岸长轴展开。十座庭院为内部采光，板岩屋面由铆接铁桁架支承，科苏特广场东入口经中央横翼通向穹顶厅。',
    specs: [
      { label: '落成年份', value: '1904 年' },
      { label: '建筑尺度', value: '长 268 米 · 宽 123 米 · 高 96 米' },
      { label: '核心结构', value: '十六瓣肋拱大穹顶 + 双议会厅对称轴' },
      { label: '地理坐标', value: '47.51° N, 19.05° E' },
    ],
    defaultCamera: { position: [5.9, 3.2, 11.9], target: [0, 1.54, -.11] },
    hotspots: [
      {
        id: 'budapest-dome',
        label: '96 米十六瓣肋拱穹顶',
        partName: '十六面鼓座、尖塔、肋条与灯笼',
        detail:
          '十六边形鼓座的尖券窗退入石框，周边以挑拱连接尖饰。棕红色穹面向上收束为灯笼与金属尖顶。',
        markerPos: [0, 2.86, .42],
        cameraPos: [2.54, 3.17, 3.41],
        lookTarget: [0, 2.61, .04],
      },
      {
        id: 'budapest-chambers',
        label: '对称双议会厅红顶翼楼',
        partName: '四角哥特塔尖与陡坡红瓦屋面',
        detail:
          '中央穹顶左右等距布置两座结构完全相同的议会大厅，各自配有陡峻的深红屋面与四座高耸转角尖塔。',
        markerPos: [2.41, 1.73, .74],
        cameraPos: [5.14, 2.61, 4.55],
        lookTarget: [2.44, 1.37, .35],
      },
      {
        id: 'budapest-arcade',
        label: '多瑙河滨尖拱长廊与尖塔林',
        partName: '连续扶壁、尖拱窗列与河岸石堤',
        detail:
          '绵延全长的石灰岩扶壁与林立屋檐的哥特小尖塔在多瑙河面拉出精致细密的竖向韵律。',
        markerPos: [-3.55, .76, .97],
        cameraPos: [-2.64, 1.20, 2.36],
        lookTarget: [-3.56, .74, .92],
      },
      {
        id: 'budapest-square',
        label: '科苏特广场三券主入口',
        partName: '退入铁门、跨宽台阶与双狮',
        detail: '官方主入口朝向科苏特广场。三道尖券围合退入的铁门，宽阶两端各有一座狮子。',
        markerPos: [.02, .56, -3.31],
        cameraPos: [-.79, .74, -4.91],
        lookTarget: [0, .59, -3.31],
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
      '南门廊两道弧梯通到主层平台，1948 年加建的杜鲁门阳台位于其上。北面的三角山花由四根前柱托住，车廊两侧开敞。屋顶设连续的透空石栏。',
    specs: [
      { label: '落成年份', value: '1800 年（1817 年重建）' },
      { label: '建筑尺度', value: '主楼宽 51.2 米 · 深 26.1 米 · 高 21.3 米' },
      { label: '柱式特色', value: '南半圆六柱 + 北山花四柱爱奥尼柱式' },
      { label: '地理坐标', value: '38.90° N, 77.04° W' },
    ],
    defaultCamera: { position: [5.1, 2.75, 9.3], target: [0, 1.08, .17] },
    hotspots: [
      {
        id: 'wh-south-portico',
        label: '南侧半圆爱奥尼柱廊',
        partName: '六柱弧形柱廊、杜鲁门阳台与双弧石阶',
        detail:
          '南立面最富辨识度的半圆形六柱柱廊柔化了方整官邸体量，两侧优美舒展的双弧形石阶直通南草坪。',
        markerPos: [.20, 1.23, 2.25],
        cameraPos: [2.2, 1.72, 4.12],
        lookTarget: [.16, 1.12, 2.12],
      },
      {
        id: 'wh-north-portico',
        label: '北侧古典山花门廊',
        partName: '四柱爱奥尼迎宾车廊与三角山花',
        detail:
          '面向拉斐特广场的北门廊由高耸爱奥尼圆柱撑起端庄的古典三角山花，定义出宾夕法尼亚大道一侧的仪典正立面。',
        markerPos: [0, .86, -1.35],
        cameraPos: [-.89, 1.01, -3.36],
        lookTarget: [0, .86, -1.35],
      },
      {
        id: 'wh-facade',
        label: '帕拉第奥窗楣与东西柱廊',
        partName: '交替三角/弧形窗楣、女儿墙与低矮侧翼',
        detail:
          '主楼立面十一跨高窗以三角与平弧山花交替装饰，东西两侧低平的白色柱廊翼楼稳固地托起中央主体。',
        markerPos: [1.49, 1.01, 1.37],
        cameraPos: [2.20, 1.28, 2.71],
        lookTarget: [1.49, 1.01, 1.32],
      },
      {
        id: 'wh-south-stair',
        label: '南台弧梯与底层券口',
        partName: '踏面、铁栏与粗面石砌弧墙',
        detail: '两道弧梯沿南门廊两侧下降到草坪。中央弧墙的三道下层入口保留门洞进深和分开的门扇。',
        markerPos: [1.35, .36, 2.03],
        cameraPos: [1.98, .75, 3.41],
        lookTarget: [1.24, .34, 2.04],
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
      '金门大桥于 1937 年通车。两座塔之间的主跨为 1,280 米，两侧悬吊跨各约 343 米。模型以竣工时的悬吊主体为范围，配以现行国际橘维护色。',
    engineeringNote:
      '桥面上方的四道横梁装有欧文·莫罗设计的装饰艺术饰板。桥面下方保留两层交叉撑。主缆在悬吊跨两端先由混凝土塔柱压住，再继续通往各自的锚碇。',
    specs: [
      { label: '落成年份', value: '1937 年' },
      { label: '桥塔高度', value: '227.4 米（海面以上）' },
      { label: '结构体系', value: '阶梯门式钢塔 + 抛物线双主缆悬索' },
      { label: '地理坐标', value: '37.82° N, 122.48° W' },
    ],
    defaultCamera: { position: [-5.8, 2.5, 10.8], target: [0, .48, 0] },
    hotspots: [
      {
        id: 'ggb-tower',
        label: '国际橘色装饰艺术桥塔',
        partName: '四道上部门梁与阶梯托腋',
        detail:
          '每塔两条蜂窝钢腿逐层收分。桥面以上四道门梁的正面带竖向折面，梁底与塔腿交接处有阶梯状托腋。',
        markerPos: [-3.23, .77, 0],
        cameraPos: [-4.2, .47, .26],
        lookTarget: [-3.2, .76, 0],
      },
      {
        id: 'ggb-cables',
        label: '索夹与双绳吊索',
        partName: '主缆、索夹和成对钢丝绳',
        detail:
          '每条主缆包裹 27,572 根平行钢丝。每道索夹悬挂一对钢丝绳。悬吊区索夹按 50 英尺节奏布置。',
        markerPos: [-2.21, .76, .069],
        cameraPos: [-2.30, .690, .215],
        lookTarget: [-2.21, .738, .069],
      },
      {
        id: 'ggb-deck',
        label: '桥面下的加劲桁架',
        partName: '上下弦、腹杆、横向楼梁与斜撑',
        detail:
          '桥面下的两列桁架深约 7.6 米。竖杆每 25 英尺重复，横向楼梁与斜撑可从桥下看见。',
        markerPos: [-2.88, .363, .069],
        cameraPos: [-2.77, .235, .20],
        lookTarget: [-2.89, .351, .024],
      },
      {
        id: 'ggb-saddle', label: '塔顶铸钢鞍座', partName: '主缆的塔顶过渡支承',
        detail: '两道主缆分别越过两根塔腿顶部的铸钢鞍座。主缆在两侧斜率不同，鞍座使转折连续。',
        markerPos: [-3.2, 1.132, .069],
        cameraPos: [-3.30, 1.196, .187],
        lookTarget: [-3.2, 1.13, .069],
      },
      {
        id: 'ggb-fender', label: '南塔椭圆防撞墩', partName: '防撞圈、混凝土墩座与塔腿',
        detail: '南塔墩座独立立在椭圆混凝土防撞圈内。北塔紧邻岸边，其墩座没有这道外围防撞圈。',
        markerPos: [-3.20, .024, .195],
        cameraPos: [-3.63, .17, .54],
        lookTarget: [-3.2, .057, .006],
      },
      {
        id: 'ggb-anchor', label: '南跨端与锚碇', partName: 'S1 压缆端、入锚索段与南锚碇外壳',
        detail: '悬吊桥面终止于 S1 塔柱。主缆穿过压缆端，跨过 Fort Point 拱所在区段，再进入南锚碇外壳。',
        markerPos: [-4.95, .345, .069],
        cameraPos: [-4.4, .57, .42],
        lookTarget: [-5.19, .296, .039],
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
    height: '30 m · 混凝土柱',
    style: '现代主义双曲面钢筋混凝土结构',
    architect: '奥斯卡·尼迈耶（Oscar Niemeyer）',
    accentHex: '#59B4D1',
    tagline: '十六根向苍穹张开的白色双曲混凝土拱肋与彩绘玻璃光冠',
    overview:
      '奥斯卡·尼迈耶设计、若阿金·卡多佐计算的十六根变截面混凝土柱由基础环起弯，收腰后再次张开。1990 年安装的玛丽安娜·佩雷蒂彩绘玻璃为中殿引入蓝、绿和乳白色天光。',
    engineeringNote:
      '直径约 60 米的底环受拉，收腰处的内藏环受压。参观者从广场经暗坡道进入下沉中殿，水池外侧另设四钟钟楼和卵形洗礼堂。',
    specs: [
      { label: '落成年份', value: '1970 年' },
      { label: '建成柱高', value: '约 30 米 · 抗拉环直径 60 米' },
      { label: '核心结构', value: '16 根变截面混凝土柱' },
      { label: '地理坐标', value: '15.80° S, 47.88° W' },
    ],
    defaultCamera: { position: [6.8, 3.8, 9.4], target: [-.28, 1.32, 0] },
    hotspots: [
      {
        id: 'brasilia-ribs',
        label: '十六根双曲白色混凝土拱肋',
        partName: '收腰压缩环与向天绽放的回旋镖柱列',
        detail:
          '十六根完全相同的曲面混凝土巨柱通过收腰处的环梁彼此抵消推力，向上挑出轻盈尖锐的冠冕轮廓。',
        markerPos: [-.69, 1.99, .49],
        cameraPos: [-2.42, 2.48, 2.96],
        lookTarget: [-.45, 1.91, .34],
      },
      {
        id: 'brasilia-glass',
        label: '蓝绿彩绘玻璃穹幕与十字架',
        partName: '肋间曲面采光玻璃帆与顶部天窗',
        detail:
          '十六跨屋面沿柱间分开。外层玻璃、内侧彩色图样和细金属骨架在拆解模式可分别查看。图样为展陈近似。',
        markerPos: [.82, .98, .86],
        cameraPos: [2.83, 1.38, 2.43],
        lookTarget: [.82, .98, .86],
      },
      {
        id: 'brasilia-annex',
        label: '环形水池、钟楼与蛋形洗礼堂',
        partName: '倒影水池、现代主义钟塔与卵形副殿',
        detail:
          '碧蓝环形水池将洁白圣殿轻轻托离地面，广场一侧以极简片墙钟楼与卵形混凝土洗礼堂构成平衡构图。',
        markerPos: [3.24, 1.64, 1.57],
        cameraPos: [5.83, 2.15, 3.02],
        lookTarget: [3.31, 1.19, 1.30],
      },
      {
        id: 'brasilia-entry',
        label: '下沉坡道与入口暗廊',
        partName: '低于广场的坡面、侧墙与顶盖',
        detail: '坡道从广场下降，经有顶暗廊进入中殿。低角可看洞口、坡面和上方水池边缘的不同标高。',
        markerPos: [-.45, .36, 3.51],
        cameraPos: [-.70, .53, 4.73],
        lookTarget: [-.45, .31, 3.49],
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
    tagline: '集市东墙上的三塔、棕榈木梁与鸵鸟蛋塔饰',
    overview:
      '现存杰内大清真寺于 1907 年重建，以晒干泥砖和泥灰砌筑于高台之上。朝集市的东墙上有三座收分塔、成排扶壁和外伸的棕榈木梁，塔尖设白色鸵鸟蛋。',
    engineeringNote:
      '外伸棕榈木梁为年度集体涂泥提供攀登和支撑点。泥灰修补会改变颜色与边缘轮廓。模型表面以 2021 年实景为参照。',
    specs: [
      { label: '落成年份', value: '1907 年' },
      { label: '建筑尺度', value: '高台宽 75 米 · 主塔高约 16 米' },
      { label: '建造材料', value: '晒干生土泥砖（Banco）+ 棕榈木横梁' },
      { label: '地理坐标', value: '13.91° N, 4.56° W' },
    ],
    defaultCamera: { position: [5.8, 3.15, 10.4], target: [0, .81, .15] },
    hotspots: [
      {
        id: 'djenne-towers',
        label: '三塔祈祷墙与鸵鸟蛋塔饰',
        partName: '中央米哈拉布塔、两侧塔与白色鸵鸟蛋',
        detail:
          '中央塔最高，两侧塔略低。其间排列收分扶壁，转角处以更宽的扶壁收头。',
        markerPos: [0, 1.74, 2.42],
        cameraPos: [2.1, 2.17, 6.1],
        lookTarget: [0, 1.22, 2.44],
      },
      {
        id: 'djenne-toron',
        label: '外露棕榈木脚手梁（Toron）',
        partName: '塔身和扶壁上的外伸棕榈木',
        detail:
          '近看可辨认梁端、墙体收分以及梁在涂泥墙面上的投影。逐根长度与间距为照片估算。',
        markerPos: [.18, 1.08, 2.64],
        cameraPos: [1.18, 1.35, 3.98],
        lookTarget: [.18, 1.08, 2.62],
      },
      {
        id: 'djenne-terrace',
        label: '生土高台与北入口',
        partName: '抬升台基、侧墙门洞及深门槛',
        detail:
          '沿台基外缘可同时看见台阶、收分侧墙和北入口的洞深。',
        markerPos: [2.46, .52, 1.08],
        cameraPos: [4.27, .83, 1.24],
        lookTarget: [2.44, .52, 1.08],
      },
      {
        id: 'djenne-court',
        label: '西内院、平屋顶与通风陶盖',
        partName: '三边廊、院落及架在祈祷厅上方的泥屋顶',
        detail: '从后上方可分辨露天内院与东侧祈祷厅。拆解时可查看屋顶和厅内承重关系的示意。',
        markerPos: [0, .54, -1.65],
        cameraPos: [2.44, 3.87, -4.45],
        lookTarget: [0, .75, -.86],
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
