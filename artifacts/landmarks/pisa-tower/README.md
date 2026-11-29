# 比萨斜塔

入口为 [世界建筑](http://127.0.0.1:3000/#landmarks)，选择「比萨斜塔」。范围是 2001 年结构加固后可见的钟楼单体。模型使用 8 m/单位。地面、Catino、首层、六层外廊和钟室独立建模。入口侧为 +Z，向南的主要倾斜方向为 +X；方位角按激光剖面与西侧照片的相对关系取近似。

## 资料与构件核对

- **已证实 · 数量与轴线。** 首层 15 根贴壁柱、六层各 30 根柱、顶部 12 根柱。ISPRS 激光测绘的图 3、5、6、7 给出随高度变化的局部倾斜、偏移、剖面与檐口。对剖面读数做了地面归一，一层外廊标高取 10.6 m，后续外廊依次取 16.4、22.25、28.18、34.02、39.78 m，钟室上沿约 56 m。剖面读图和归一带来约半米到一米的不确定度。19.6 m 是地下基础底盘直径，地上首层直径按图 6 取约 15.3 m。射线测试逐层穿过全部 180 个柱间开口，并在各柱位确认实体。[激光测绘，第 19–20 页](https://www.isprs.org/proceedings/xxxiv/5-W12/proceedings/04.pdf#page=3) · [修复委员会剖面，图 2](https://www.issmge.org/uploads/publications/1/30/2001_04_0071.pdf) · [修复与材料档案](https://idm-openldap-trans-01.unipi.gr/xmlui/bitstream/handle/123456789/39951/pisa.pdf?isAllowed=y&sequence=1)
- **已证实 · 首层入口。** 墙体预留洞口，木门退在石框后面。首层盲拱、菱形嵌饰、门楣、半圆龛内十字与门槛分别可见。门翼、彩石带和 Catino 台阶为照片比例估算。两侧动物浮雕及右上船只浮雕有官方记载，细刻尚未建模。近景看「入口与盲拱」。[比萨市建筑条目](https://www.turismo.pisa.it/en/place/tower-of-pisa) · [2006 年入口照片](https://commons.wikimedia.org/wiki/File:Leaning_tower_door.JPG)
- **已证实 · 柱廊关系。** 外侧柱、柱脚、柱头、双层拱缘、券顶、步道及内筒形成可读进深。图 6 每圈通道宽度约 1.85–2.03 m。上部楼层门洞的准确轴位仍未确认，外廊石材的逐块替换与柱头雕饰待测。近景看「柱廊与券顶」。[激光测绘，图 6](https://www.isprs.org/proceedings/xxxiv/5-W12/proceedings/04.pdf#page=3)
- **已证实 · 钟室构造。** 大小开口上下错列，外侧檐口与栏杆围住露天内腔。以比萨市资料的七钟为准，早期资料另有六钟表述。模型设置七个钟体，包括居内的大钟，木钟轭、铁箍和钟舌分件。小钟高低、各钟方位、铭文和栏杆柱数仍是估算。用独立的 2026 年钟室照片核对钟轭两端承托、石灰色条带和拱口通透，并补做内壁石带与铁支座。近景看「露天钟室」或俯视后放大。[比萨世遗资料](https://www.turismo.pisa.it/index.php/en/world-heritage/piazza-del-duomo/presentation) · [钟室外观](https://commons.wikimedia.org/wiki/File:Pisa_-_Leaning_Tower_-_Top.jpg) · [独立钟室照片](https://commons.wikimedia.org/wiki/File:Bell_in_the_belfry_of_the_Leaning_Tower_of_Pisa,_Italy,_April_2026.jpg)
- **估算 · 石材和磨损。** 浅色大理石、深灰色石带、木门及铜锈以程序化材料表示。石缝与拼带沿环形曲面铺设。各块石料的替换年代、色差、细刻、门洞里的螺旋楼梯和钟室内完整上下交通仍缺可用测绘。

## 对照与许可

前后均为同一网页机位。Chrome 视口 1440 × 900、DPR 1，介绍栏展开时画布 1060 × 836，垂直 FOV 40°。位置、视线向量、取景偏移及近裁面记录在 [改造前](before/cameras.json)、[白模](white/cameras.json) 和 [改造后](after/cameras.json)。不同照片的视角和镜头畸变只支持形体及构件核对。正面端点叠图用地面和钟沿对齐，照片中的层宽仍受透视影响。

- [正面](comparisons/front.jpg) · [侧面](comparisons/side.jpg) · [背面](comparisons/back.jpg) · [俯视](comparisons/top.jpg) · [低视角](comparisons/low.jpg)
- [门洞](comparisons/portal.jpg) · [拱廊](comparisons/loggia.jpg) · [钟室](comparisons/belfry.jpg) · [独立钟室照片](comparisons/belfry-holdout.jpg) · [正面叠图](comparisons/elevation-overlay.jpg)
- 对照图使用 Lo Sky（2016，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）、Adnergje（2006，[CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/)）、PaestumPaestum（2024，CC BY 4.0）、John Samuel（2016，[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)）、Lonewolf1976（2006，[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)）、Ingo Mehling（2021，CC BY-SA 4.0）、Mathieu Chollet（2026，CC BY-SA 4.0）和 CyArk（2011，CC BY-SA 3.0，[archive.cyark.org](http://archive.cyark.org)）。实景图在对照中按标注缩放或裁切，参考图及其改编部分沿用各图许可。运行站点采用本地参数化几何和现有材质程序。[正面](https://commons.wikimedia.org/wiki/File:Leaning_Tower_Pisa_-_Front_view.jpg) · [侧向](https://commons.wikimedia.org/wiki/File:Tower_of_Pisa.jpg) · [外侧](https://commons.wikimedia.org/wiki/File:Exterior_of_the_Leaning_Tower_(Pisa)_in_April_2024.jpg) · [低视角](https://commons.wikimedia.org/wiki/File:Exterior_of_the_Leaning_Tower_(Pisa)_01.jpg) · [CyArk 俯视](https://commons.wikimedia.org/wiki/File:Aerial-perspective-of-the-piazza-del-duomo-created-from-laser-scan-data.jpg)

## 源码与验收

- [独立建模](../../../src/components/landmarks/pisaTower.ts) · [几何专项测试](../../../src/components/landmarks/pisaTower.test.ts) · [地标数据](../../../src/data/landmarks.ts) · [画布和相机](../../../src/components/landmarks/LandmarksCanvas3D.tsx)
- [浏览器实测](acceptance.json) · [最大缩放环绕](acceptance/max-zoom-orbit.png) · [390 px](acceptance/mobile-390.png) · [320 px](acceptance/mobile-320.png)
