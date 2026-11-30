# 埃菲尔铁塔 · 模型与网页验收

在 [世界建筑](http://127.0.0.1:3000/#landmarks) 选择 02 埃菲尔铁塔。范围冻结在 2026-11-30 可见的塔身、四个基座垫块、平台和天线。1 模型单位 = 41.25 m。原点是四脚中心地坪，+Z 向特罗卡德罗，+X 朝面向特罗卡德罗时的右侧。线上运行资产为自建几何和程序材质。

## 已核对与待核对的构件

- **c01–c03 塔脚与四道装饰拱。** 《La Tour Eiffel en 1900》图版 1 的图 1–4 和第二章确定四座塔脚、中心距 101.40 m、下段每座方箱宽 15 m、面内倾角 65°47′49″、对角平面角约 54.59°、四道直径 74 m 的装饰拱。底部总宽 124.90 m 记在外缘测量线上，与铁腿中心距口径不同。移除旧模型通铺广场，分开石基、四组铸铁承座、主弦及拼接板。V06 能看到承座与主弦接合，V07 能看到拱脚。现状承座断面、外露高度、铆钉行数和拱弦离各平面的偏移仍待节点图。 [图版 1及第二章](https://upload.wikimedia.org/wikipedia/commons/8/83/La_Tour_Eiffel_en_1900_%28IA_latoureiffelen1900eiff%29.pdf) · [业主基础资料](https://www.toureiffel.paris/en/news/history-and-culture/foundations-and-basements-eiffel-tower)
- **c04–c06 三处平台。** 一层、二层、技术平台分别为 57.63、115.73 和 195.93 m，以原始图版和地坪标高核对。平台外缘一层用 70.69 m，二层采用图解的 40.96 m，原图注与近代平台改造口径有小差异。V08 可看到一层留空、玻璃步道、玻璃围护和立体承重边梁。二层从近景导览可看到两道步道和退进玻璃。展亭位置与中庭 33.8 m 开口为估算，未将 72 块科学家名字板逐字铭刻。 [尺寸图解](https://www.arc.ed.tum.de/fileadmin/w00cgv/ltg/pdf/VL_Weltausst._III_Paris_1889.pdf) · [一层现状](https://www.toureiffel.paris/en/explore/first-floor)
- **c07–c09 顶部和格构。** 二层四腿上端合成方箱，截面由 31.70 m 收至顶层 10 m。用图版估算节间，校准 276.13 m 平台、18.65 m 外缘和 330 m 现状总高。观察 V05 与 V09 可看方箱、观景室、穹亭、桅杆与 2022 年 324–330 m 的末端天线。塔身铆接主弦、拼接片和双斜杆分件；逐杆断面、现行设备与穹顶骨架仍需详图。广播设备外观为近似。 [业主与 2022 年天线](https://www.toureiffel.paris/en/news/events/eiffel-tower-grows-330-meters-tall)
- **c10–c11 楼梯与涂层。** 南腿建了可读的 327＋347 级楼梯与休息平台，级数对应业主现行资料，梯段折向和平台深度为估算。北、东、西三腿及南腿侧边表现轨道，二至三层保留内部竖直轨道。二层以上维护楼梯和所有轿厢未逐件重建。2024 可见的黄棕涂层采用底部稍深、顶部稍浅的屏幕近似。旧有铜褐色和 2022 维护中的照片颜色分别留作年代对照。 [楼梯](https://www.toureiffel.paris/en/news/visit/take-stairs-and-discover-eiffel-tower-new-way) · [电梯](https://www.toureiffel.paris/en/the-monument/lifts) · [涂装](https://www.toureiffel.paris/en/the-monument/painting-eiffel-tower)

## 复拍与许可

- [正面改造前](before/V01-trocadero.png)／[白模](white/V01-trocadero.png)／[改造后](after/V01-trocadero.png)。另有[侧面](after/V03-west.png)、[背面](after/V04-back.png)、[俯视](after/V05-overhead.png)、[低角](after/V02-mars.png)、[塔脚](after/V06-foot.png)、[拱下](after/V07-arch.png)、[一层](after/V08-first-deck.png) 和[顶层](after/V09-summit.png)。[旧相机](before/cameras.json) 与[新相机](after/cameras.json) 同单位、同机位，保存 FOV、DPR、近裁与页面视口偏移。
- **2025 特罗卡德罗。** Shitvia 于 2025-05-22 拍摄，CC BY-SA 4.0，保留 1280 px 缩略图。以尖端和一二层平台边角拟合，五点误差 1.2–5.2 px。顶层边角和拱冠保留点为 2.8–5.6 px。两处低脚落在树木与平台遮挡中，手选可见位置和基座投影差 41–43 px，塔脚依档案而非照片确认。 [原图与作者](https://commons.wikimedia.org/wiki/File:Torre_Eiffel_Par%C3%ADs_2025_02.jpg) · [许可](https://creativecommons.org/licenses/by-sa/4.0/) · [实景](references/trocadero-2025.jpg) · [标点](comparison/trocadero-points.png) · [模型](comparison/trocadero-model.png)
- **2022 蒙帕纳斯独立照。** Pointois 于 2022-05-17 拍摄，CC BY-SA 4.0，沿用研究包缩放图。五个拟合点误差 4.1–9.8 px，顶层边角和拱冠的保留点误差 9.1–14.1 px。照片下部有树木与施工覆盖，基座诊断点误差 41–61 px。顶层位置和平台间距可辨，窗格、楼梯和个别斜撑需近照。 [原图与作者](https://commons.wikimedia.org/wiki/File:Eiffel_Tower_from_Montparnasse_Tower,_May_2022.jpg) · [实景](../research/eiffel/references/holdout-from-montparnasse.jpg) · [标点](comparison/montparnasse-points.png) · [模型](comparison/montparnasse-model.png)
- 照片与标点图仅放验收档案，衍生标点沿用各自 CC BY-SA 4.0 许可。估计相机限定在可行的相对距离、高度和 FOV，未拟合滚转或镜头畸变。光照、摄影色偏和维修阶段保留为对照限制。 [配准参数](comparison/registration.json)

## 网页控件与性能

Windows Chrome 158、ANGLE D3D11 / RTX 3050 Laptop GPU，1440 × 900、DPR 1。点击至首次帧提交 2.60 s。全景 52 次绘制 / 54,956 三角面，塔脚近景 29 次 / 44,288，阴影更新最多 100 次 / 109,780。滚轮把相机拉到距目标 0.16 单位，近裁 0.016。120 帧鼠标拖动环绕的间隔中位数 6.05 ms，P95 6.5 ms，没有超过 32 ms 的样本。生产下载 2,851,033 字节，选中铁塔额外 0 字节。 [原始验收](acceptance.json)

五个导览点和普通滚轮、右键平移可用，390 × 844 与 320 × 700 模拟通过双指缩放，未测实体设备。三种显示、三种光照、拆解、相机预设、Escape 与返回焦点均已验收。生产阻断地球日面纹理后索引仍可选建筑，反复切换及离开重入无意外的请求和 WebGL 错误。 [最大缩放](acceptance/max-zoom-orbit.png) · [390 px](acceptance/mobile-390.png) · [320 px](acceptance/mobile-320.png)

```powershell
python artifacts/landmarks/capture-batch.py white eiffel
python artifacts/landmarks/capture-batch.py after eiffel
python artifacts/landmarks/eiffel/compare.py
python artifacts/landmarks/pisa-tower/acceptance.py --landmark eiffel --production http://127.0.0.1:4187/night-web/
```
