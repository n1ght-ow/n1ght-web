# 泰姬陵 · 模型与网页验收

在 [世界建筑](http://127.0.0.1:3000/#landmarks) 选择 03 泰姬陵。冻结 1653 年主体、采用 19 世纪替换的青铜鎏金尖顶与清洁后大理石的屏幕近似。包括主陵外部、四塔、白台基及局部红砂岩台地。+Z 向花园、−Z 向河，+X 向东。三轴统一为每单位 14.45 m，Y=0 为登台的参考地面。

## 构件核对

- **c01–c03 台地、白台基和登台。** 白台基暂采 95.65 m，采用官方 22 ft 换算后的约 6.7 m 高；另有约 95.4 m 和 6 m 的读数。红砂岩只建本体周围的裁切范围。白台基设有进深的盲拱，南端两道楼梯与部分覆盖的石券分件，踏步数、遮挡段长以及转折待平面和剖面详图。V04、V10 能看到台基分层、两道出口与踏面。 [业主外部](https://www.tajmahal.gov.in/the-taj-exteriors.aspx) · [英制尺寸](https://www.tajmahal.gov.in/outlying-building.aspx)
- **c04–c06、c11–c12 主陵立面。** 主陵外包 57.3 m，保留四主面与四切角。四向中央拱作深券，近看能区分侧壁、曲面内顶、上下窗的石套、南向入口和有真实透孔的格屏。两边及切角的双层拱龛改为退进墙背。南侧 2014 照片可辨可见格框近方形；厅内六角网格和其余方向的逐孔纹样待授权测绘。书法保留带的位置与厚度，拱肩以少量自绘植物表示镶嵌尺度，未转写经文和逐纹复制。V07 可与正门实景比较。 [Koch 图 109、111](https://ignca.gov.in/Asi_data/79132.pdf)
- **c07–c10 主穹顶、四穹亭、四塔。** 参照剖面轮廓与正面照片校正鼓座和外穹，总高至尖顶为 73 m。按官方 23 ft 取鼓座 7.01 m，外壳与上部莲瓣、尖顶分件；历史资料的穹顶高度有不同起算面，内壳未纳入外部模型。四亭有八柱和透空拱，四塔各以两道环廊分三段，顶层另有带拱檐的柱亭。四塔高按 137 ft 约 41.76 m；实际轴偏缺可靠四塔测量，本轮采用垂直轴。V05、V06、V08 可看穹亭布局、环廊下支撑、各段石环和尖顶。 [官方外部](https://www.tajmahal.gov.in/the-taj-exteriors.aspx) · [Koch 图 109](https://ignca.gov.in/Asi_data/79132.pdf)

## 复拍和授权

- [改造前](before/cameras.json)／[白模](white/cameras.json)／[改造后](after/cameras.json)保留原位、目标、FOV、近裁、DPR。 [南面](after/V01-south.png) · [西南斜视](after/V02-west.png) · [河侧背面](after/V03-river.png) · [低角](after/V04-low.png) · [顶视](after/V05-top.png) · [宣礼塔](after/V06-minaret.png) · [尖拱](after/V07-iwan.png) · [穹顶](after/V08-roof.png) · [南阶](after/V10-plinth-stair.png)
- **南轴配准。** Rakesh Kumar，2011-06-11，CC BY-SA 3.0，800 × 600。五处尖顶、近塔、台基角点的拟合误差 5.5–11.1 px。用两远塔、两穹亭和大拱顶检查，远塔约 7.7–13.7 px，穹亭和大拱顶经首轮修正后为 4.9–6.3 px。旧图有轻微侧偏和滚转，针孔模型未求解滚转。 [作品页与许可](https://commons.wikimedia.org/wiki/File:Taj_Mahal_(Front_view),_Agra,_India.jpg) · [实景](references/south-2011.jpg) · [标点](comparison/south-points.png) · [网页模型](comparison/south-model.png)
- **节点实景。** Greeshma 于 2009-04-29 拍摄南斜面，CC BY-SA 3.0，缩至 1280 px；Biswarup Ganguly 于 2014-05-14 拍摄南端深拱，选用 CC BY 3.0，缩至 960 px。对照切角、窗台、开口、镶嵌与剖面，斜照树冠遮住局部，近图未覆盖其余三面。 [斜视作品页](https://commons.wikimedia.org/wiki/File:TajMahalSouthFacade.jpg) · [斜视](references/south-oblique-2009.jpg) · [入口作品页](https://commons.wikimedia.org/wiki/File:Southern_Portal_-_Taj_Mahal_-_Agra_2014-05-14_3793.JPG) · [入口](references/south-portal-2014.jpg)
- **河侧保留照。** Vanished2009，2013-08-18，CC BY-SA 4.0。五处总体尖端拟合为 0.7–4.6 px，穹亭和大拱保留点为 3.5–4.0 px，图幅 960 × 624。白台基和河岸罩在树丛后，外轮廓可查，背面浮雕与平台高度仍待近照。标点图相同方式共享，网页使用自建几何和程序材质。 [作品页](https://commons.wikimedia.org/wiki/File:Taj_@_mehtab_garden.jpg) · [实景](../research/taj-mahal/references/holdout-mehtab-garden.jpg) · [标点](comparison/river-points.png) · [网页模型](comparison/river-model.png) · [配准记录](comparison/registration.json)

## 网页控件与性能

Windows Chrome 158、RTX 3050 Laptop GPU、ANGLE D3D11、1440 × 900、DPR 1。点击至首帧 1.11 s，稳态 43 次／121,148 三角面，阴影更新 84 次／242,292 三角面，近景 20 次／77,156 三角面。拖动环绕中位数 6.1 ms、P95 6.3 ms。生产整站未压缩传输 2,868,899 B，选中新增 0 B。 [原始验收](acceptance.json)

桌面和 390、320 px 窄屏模拟通过四个观察点、近距滚轮、环绕、平移、触控、三模式、三光照、拆解复位、键盘、焦点返回、资源故障与重进。实体手机待测。 [近景](acceptance/max-zoom-orbit.png) · [390 px](acceptance/mobile-390.png) · [320 px](acceptance/mobile-320.png)

```powershell
python artifacts/landmarks/capture-batch.py white taj-mahal
python artifacts/landmarks/capture-batch.py after taj-mahal
python artifacts/landmarks/taj-mahal/compare.py
python artifacts/landmarks/pisa-tower/acceptance.py --landmark taj-mahal --production http://127.0.0.1:4187/night-web/
```
