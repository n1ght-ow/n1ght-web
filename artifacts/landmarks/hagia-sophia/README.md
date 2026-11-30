# 圣索菲亚大教堂 · 模型与网页验收

在 [世界建筑](http://127.0.0.1:3000/#landmarks) 选择圣索菲亚大教堂。展示 537 年历史主体、562 年重建穹顶和后续构造层叠至今日的永久外部，包含 2026 年修缮后的东北宣礼塔形制。施工围罩、周边陵墓、喷泉、室内装饰及逐柱布局未纳入。每单位 20 m，原点为中央方间中心地坪，+X 礼仪东，+Z 礼仪南，建筑长轴在地理上为西北—东南。 [官方尺寸](https://muze.gen.tr/muze-detay/ayasofya) · [业主修缮公告](https://www.vgm.gov.tr/news/northeast-minaret-of-the-hagia-sophia-grand-mosque-completed)

## 构件核对

- **c01、c02、c09。** 外前厅至后殿端取 100 m，69.5 m 宽含侧廊。Archnet 的 73.5 m 对应含侧廊的主殿长度；Van Nice 的四墩内侧方间平均约 30.97 m。四墩、四帆拱及东西大拱可在拆解时分辨，外廊与外扶壁分组。显见器件的墙厚与倾斜仍为估算，官方下 40／上 64 的柱数只作档案说明。原始测绘集第 1 图版的旧在线入口返回 403，本批用作者公开轴测和以同套测绘为底的原论文图 1 校对，后者只覆盖本体平面。 [Van Nice，1963，印刷页 137–138](https://www.usmodernist.org/AF/AF-1963-05.PDF) · [原论文平面，图 1](https://rcin.org.pl/Content/86853/WA308_87255_P357_Georadar-study-of-ea.pdf) · [Archnet 本体与侧廊尺寸](https://www.archnet.org/sites/1989)
- **c03、c11。** 以 31.87 m 南北／30.86 m 东西作模型内跨，按约 31 m 的方间校核，将官方英文的 radius 按跨度理解。Archnet 的基部截面 32.7／32.2 m 和 Van Nice 的测绘有不同断面与变形口径。55.60 m 到内冠，外表皮及顶部金饰另分。V05、V07 可见铅板放射接缝、40 个拱口及后置玻璃、独立外伸扶肋。专项射线穿过 40 个窗洞并击中各自后置玻璃，偏置后命中窗侧砌体。实际铅片宽、搭接横缝和历史各分区的起拱高仍需近年剖面与屋面图。 [文化与旅游部尺寸](https://muze.gen.tr/muze-detay/ayasofya) · [Archnet 鼓座口径](https://www.archnet.org/sites/1989) · [Van Nice 屋面照片](https://www.usmodernist.org/AF/AF-1963-05.PDF)
- **c04–c08。** V01–V05 与 V10 可辨东后殿、东西大半穹顶、四侧龛、南北不同出挑的阶梯扶壁和两段西前厅。西留照发现原模型漏掉后置大拱窗和两旁小顶，补出大券、厚壁、石栅、后置玻璃和两旁小顶。V08 能看西门窗收口，内墙按记载分为九道门，中门独立放大。山墙窗列、后殿三窗的具体位置和前厅逐道门墙用公开图像估算，需立面或分层实测图逐项核对。 [西前厅与九门档案](https://www.archnet.org/sites/1989)
- **c10。** 四宣礼塔各一圈阳台，塔身、悬挑支托和锥顶分件，V06 和 V09 可直接看数量与材质差别。西两塔以官方约 60 m 口径建模，东北较细的石塔与东南砖塔的绝对高度、四塔轴位误差仍待当前总测平面与测高。修缮公告用于核实东北塔的修复状态，施工中的罩棚不进入模型。 [官方塔身与 60 m 资料](https://muze.gen.tr/muze-detay/ayasofya) · [东北塔修缮完成](https://www.vgm.gov.tr/news/northeast-minaret-of-the-hagia-sophia-grand-mosque-completed)

## 复拍、实景与许可

- [改前](before/cameras.json)、[白模](white/cameras.json)、[改后](after/cameras.json) 保存姿态、FOV、近裁、视口和 DPR。旧模型与现模型共用方位，重定为每单位 20 m 后机位按包络缩近，再按各节点曲率和标高重取近景。 [西](after/V01-west.png) · [南](after/V02-south.png) · [东](after/V03-east.png) · [北](after/V04-north.png) · [俯视](after/V05-roofs.png) · [低角](after/V06-low.png) · [鼓座](after/V07-drum.png) · [西门](after/V08-entry.png) · [阳台](after/V09-minaret.png) · [扶壁](after/V10-buttress.png)
- **西侧日暮。** Jorge Láscar，2012-08-28，CC BY 2.0，保存 960 px 宽版。760 × 505 标注，四锚点 1.1–23.1 px，保留的半穹顶肩部与两塔阳台 1.7–8.3 px。拟合达到相机高度下界，前景楼房遮住底层。 [作品](https://commons.wikimedia.org/wiki/File:Hagia_Sophia_(8395709547).jpg) · [许可](https://creativecommons.org/licenses/by/2.0/) · [实景](references/west-2012.jpg) · [标点](comparison/west-points.png) · [模型](comparison/west-model.png)
- **西北留照。** Stegop，2010-08-15，CC BY-SA 4.0，沿用研究包 1200 px 宽版本。760 × 584 标注，四锚点 10.8–24.4 px，西大拱窗顶 38.5 px，鼓座左肩 31.2 px，西北塔阳台 22.6 px。留照打开后用于补建西大拱窗，窗顶定量仍未通过。两照片均在西侧，能补视差但不能量定东侧错位。需修缮后东侧独立照片、北侧正投影和带塔位的测绘总平面。照片和衍生标注只用于验收，运行模型为自建几何与程序材质。 [作品](https://commons.wikimedia.org/wiki/File:Agia_Sofia_seen_from_Northwest_51.jpg) · [许可](https://creativecommons.org/licenses/by-sa/4.0/) · [实景](../research/hagia-sophia/references/holdout-hagia-sophia-nw.jpg) · [标点](comparison/northwest-points.png) · [模型](comparison/northwest-model.png) · [配准数据](comparison/registration.json)

## 网页控件与性能

Windows Chrome 158、RTX 3050 Laptop GPU、ANGLE D3D11，1440 × 900、DPR 1。首帧 1.98 s，稳态 83 次／95,816 面，阴影更新帧 164 次／191,628 面，西门近景 45 次／51,992 面。拖动环绕中位数 6.0 ms、P95 6.4 ms，120 个间隔无超过 32 ms 的帧。生产整站未压缩 2,907,852 B，选中新增 0 B。桌面、390 与 320 px 模拟通过四观察点、约 0.16 单位近距、环绕平移、顶视、三模式、三种光照、拆解复位、焦点返回、双指缩放、故障恢复和退出重进。 [原始结果](acceptance.json)

改动入口为 [hagiaSophia.ts](../../../src/components/landmarks/hagiaSophia.ts)、[hagiaSophia.test.ts](../../../src/components/landmarks/hagiaSophia.test.ts)、[architectureBuilders.ts](../../../src/components/landmarks/architectureBuilders.ts)、[eurasianMasterpieces.ts](../../../src/components/landmarks/eurasianMasterpieces.ts)、[LandmarksCanvas3D.tsx](../../../src/components/landmarks/LandmarksCanvas3D.tsx)、[landmarks.ts](../../../src/data/landmarks.ts) 和以下复拍脚本。

```powershell
python artifacts/landmarks/capture-batch.py white hagia-sophia
python artifacts/landmarks/capture-batch.py after hagia-sophia
python artifacts/landmarks/hagia-sophia/compare.py
python artifacts/landmarks/pisa-tower/acceptance.py --landmark hagia-sophia --production http://127.0.0.1:4187/night-web/
```
