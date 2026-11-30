# 哈利法塔 · 模型与网页验收

在 [世界建筑](http://127.0.0.1:3000/#landmarks) 选择哈利法塔。范围为 2010 年开放的塔体、相连裙房、入楼结构、钢冠和 828 m 塔尖。室内、城市平台以外的场地、商场和喷泉省略。每单位 100 m，地坪为零，+Z 为一翼的展示方向附近。工作坐标按平面示意定向，未测地理方位。SOM 的 160 层、CTBUH 展示 163 层和施工论文 162 层采用各自口径。 [设计方](https://www.som.com/projects/burj-khalifa/) · [施工论文](https://ascelibrary.org/doi/10.1061/41130%28369%29270)

## 构件核对

- **c01–c03、c07、c10。** 依据 2010 年刊载的三组 SOM 平面和总体图（印刷页 82–83），分别校准核心处收谷、酒店层三翼、较窄的住宅/办公层与相连裙房。入楼方向按总图位置分区，平面由图读与约 158 × 148 m 城市测绘包络交叉检查，未将地图顶点转入几何。V05 能看翼向和退台前后关系，V06、V07 可看裙房台面、三入口和雨棚分层。屋檐外挑及门分格为估算，地下工程档案中的 192 桩和筏板未进入外观模型。 [平面与总图，PDF 7–8 页](https://www.fmsp.com/pdf/BurjKhalifa_ArchRec_Aug2010_web.pdf) · [地基尺寸](https://www.burjkhalifa.ae/the-tower/structures/) · [OpenStreetMap 外包络](https://www.openstreetmap.org/way/446646206)
- **c03–c06。** 采用业主 26 级截面变化和 7 组双层机械层。V01–V05 看三翼按不同标高交替退台，V08 可看内退玻璃、分开的窗间板、竖向金属鳍条、楼板边和百叶。专项检查从已生成几何数出 26 个独立退台标高和 7 组机械带。层距和逐带标高取图版、现场轮廓及施工期分段资料的估值；玻璃片约 26,000 与窗单元约 24,348 为两个口径，模型未逐片计数。512 m 为公开的幕墙安装纪录，模型继续表现高区可见外包层。 [业主建筑资料](https://www.burjkhalifa.ae/the-tower/architecture-design/) · [施工期分段附图](https://cantilever.wordpress.com/wp-content/uploads/2008/06/som_tallest.pdf)
- **c08–c09。** V09、V10 能看 156 层附近混凝土与钢构过渡、罩壳、接环、检修盖和 555 m 观景层边缘。已证实通高 828 m 和 148 层 555 m。爬梯、航空灯样式、每道套筒的实际连接和各可见钢段标高待塔冠装配图。高层轮廓的主体钢构与屋面饰壳已分开，细针外径暂按照片估算。 [业主事实表](https://www.burjkhalifa.ae/img/fact-sheet.pdf) · [与 SOM 合作的建造展档案](https://www.skyscraper.org/exhibitions/worlds-tallest-building-burj-dubai/)

## 复拍、实景与许可

- [改前](before/cameras.json)、[白模](white/cameras.json)、[改后](after/cameras.json) 保存姿态、FOV、近裁、视口与 DPR。总高比例保持，较窄的足迹和入楼侧位用于迁移近景。 [代表斜视](after/V01-front.png) · [侧视](after/V02-side.png) · [反向](after/V03-rear.png) · [顶视](after/V05-top.png) · [低角](after/V06-low.png) · [入口](after/V07-entry.png) · [幕墙](after/V08-curtain.png) · [塔冠](after/V09-crown.png) · [观景层](after/V10-observation.png)
- **远景。** Laika ac，2015-01-02，摄影著作为 CC BY-SA 2.0。以 750 × 500 图幅记录坐标，四对锚点 2.2–10.5 px，另两处肩线 17.1–18.0 px。拟合相机达高度和 Z 上界及 FOV 下界，远景楼房遮住入楼平面。 [原照与限制](https://commons.wikimedia.org/wiki/File:Burj_Khalifa_(16260269606).jpg) · [同机位网页模型](comparison/historic-model.png)
- **地铁站留照。** Aspere，2024-08-06，摄影著作为 CC0。照片留在研究包，750 × 422 图幅四锚点误差 6.8–23.1 px，另外两处约 18.3–19.9 px。相机两个参数达限，广角畸变及前方楼挡住塔底。该视角支持塔顶与可见退台的相对次序，未通过逐翼肩线定量。裙房与精确退台仍需无遮挡长焦和竣工立面。两原页都注明建筑版权的适用限制，本轮保留原页链接和点位数据，未新增原照及叠加照片衍生图。运行模型为自建几何和材质。 [原照与限制](https://commons.wikimedia.org/wiki/File:Front_view_from_Burj_Khalifa_Metro_Station.jpg) · [同机位网页模型](comparison/station-model.png) · [配准数据](comparison/registration.json)

## 网页控件与性能

Windows Chrome 158、RTX 3050 Laptop GPU、ANGLE D3D11，1440 × 900、DPR 1。首帧 1.50 s，稳态 65 次／249,320 面，阴影帧 128 次／498,636 面，入口近景 18 次／73,384 面。拖动环绕中位数 6.1 ms、P95 6.4 ms，120 个间隔无超过 32 ms 的帧。生产未压缩总传输 2,920,610 B，选中新增 0 B。桌面与 390、320 px 模拟通过四观察点、近距与环绕平移、顶视、三模式与光照、拆解复位、键盘焦点、双指手势、资源故障和重进。 [原始报告](acceptance.json)

代码入口为 [burjKhalifa.ts](../../../src/components/landmarks/burjKhalifa.ts)、[burjKhalifa.test.ts](../../../src/components/landmarks/burjKhalifa.test.ts)、[modernArchitecture.ts](../../../src/components/landmarks/modernArchitecture.ts)、[architectureBuilders.ts](../../../src/components/landmarks/architectureBuilders.ts)、[LandmarksCanvas3D.tsx](../../../src/components/landmarks/LandmarksCanvas3D.tsx) 和 [landmarks.ts](../../../src/data/landmarks.ts)。

```powershell
python artifacts/landmarks/capture-batch.py white burj-khalifa
python artifacts/landmarks/capture-batch.py after burj-khalifa
python artifacts/landmarks/burj-khalifa/compare.py
python artifacts/landmarks/pisa-tower/acceptance.py --landmark burj-khalifa --production http://127.0.0.1:4187/night-web/
```
