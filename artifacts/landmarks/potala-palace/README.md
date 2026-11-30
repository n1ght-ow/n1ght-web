# 布达拉宫 · 模型与网页验收

在 [世界建筑](http://127.0.0.1:3000/#landmarks) 选择布达拉宫。展示 1933 年增建后延续至今的白宫、红宫、德阳厦、南坡和近接岩台。现行饰面参考传统工法。雪城院落内部、后山水体、殿内灵塔和壁画省略。以山脚为渲染零点，+Z 朝南，1 单位为 28 m。模型最高点锚定中科院 115.703 m，沿用 13 层的主楼口径。UNESCO 评估页另记谷底上约 110 m，档案的 320 × 200 m 用于上山宫台与近接包络的量级检查。两文字尺度的量测起点未给出同一剖面。 [UNESCO 档案，第 2 页及末两页](https://whc.unesco.org/document/154063) · [中国科学院地理资源所](https://english.igsnrr.cas.cn/ecg/cnwh/202011/t20201119_251657.html)

## 构件核对

- **c01、c02、c10。** 山体由逐标高变化的岩台轮廓拼接，重做南坡连续折返石路、两侧护墙、休息坪和通进德阳厦的上段。V02、V03、V06、V07 可见石踏面、护墙及落地挡土体。V11 检查南门的洞深、门肩及前沿，并表现东西门与两处角楼。档案与照片支持高差顺序和门墙关系。阶数、道路每段长宽、山体等高线及角楼尺寸是估计。 [管理方参观线路](https://wlt.xizang.gov.cn/xccx/lytg/202601/t20260123_520569.html) · [管理处参与的研究图 1](https://dds.sciengine.com/cfs/files/pdfs/2096-3491/AEE8B80B2AF24A96A2B7274DD1AA15DF.pdf)
- **c03–c05。** 约 1,500 m² 的德阳厦采用文档面积，矩形边长、东侧高差和白宫门廊的进深按照片估计。V05、V08 可见庭院平面、凹入门洞、木级和挡墙。红宫相对偏西且更高，白宫和两侧白墙分别分层，后侧连续回折保留显著坡降。V01、V02、V04 核对山体和外部体量接合。东大殿 25.8 × 27.8 m 作为室内尺度线索，模型未拟定原址内部隔间。 [白宫与阿嘎土地坪](https://chiculture.org.hk/index.php/sc/china-five-thousand-years/3257) · [参与 1981 年测绘的建筑师与图版](https://www.thepaper.cn/newsDetail_forward_13797929)
- **c06–c09。** V09 可见坡墙、梯形深窗、窗台、披檐与止挡窗芯；各面窗数与实际盲窗归属仍待立面图。边玛檐带分白宫与红宫，白浆以竖向冲刷微几何表现，年度色差待实地核。V10 可见低矮鎏金铜顶、支承、瓦纹、脊帽、宝饰及檐带圆饰。模型示意五处覆金顶殿屋，五座殿屋有中科院文字证据，个别殿屋可能有多级屋盖。照片常按屋盖轮廓计七处，缺逐顶座标和修缮后的铜瓦拼装图。 [Rubin Museum 历史构造](https://rubinmuseum.org/projecthimalayanart/essays/potala-palace/) · [Wu 等，2026 年白浆研究](https://link.springer.com/article/10.1186/s43238-026-00260-0)

## 复拍与许可

- [改前](before/cameras.json)、[白模](white/cameras.json)、[改后](after/cameras.json) 各十一机位。保留南向及山脚零标高，展示底台加宽、总高降低，换算后的机位按构件可见性调整。 [南面](after/V01-front.png) · [西南](after/V02-southwest.png) · [西端](after/V03-west.png) · [北面](after/V04-north.png) · [俯视](after/V05-high.png) · [低角](after/V06-low.png) · [石路](after/V07-stairs.png) · [入口](after/V08-entry.png) · [藏窗](after/V09-windows.png) · [金顶](after/V10-roofs.png)
- **西南参考，2006。** Ondřej Žváček，CC BY 2.5。1120 × 746 比较图的四锚点残差 7.2–30.6 px，三处保留点约 65、73、137 px。取景 Z 达限，西端檐线及东平台定位仍未定量通过。前景街市与白塔在范围外，照片有遮挡和强近大远小。 [照片](references/southwest-2006.jpg) · [标点](comparison/southwest-points.png) · [同机位网页](comparison/southwest-model.png) · [原页](https://commons.wikimedia.org/wiki/File:Potala.jpg) · [许可](https://creativecommons.org/licenses/by/2.5/)
- **北侧留照，2005。** Thomas Kraus，PD-self。1120 × 776 比较图四锚点残差 13.6–40.4 px，两处保留点 38.3–44.4 px。相机高度达限，先用于检查白墙连续性与依山关系，再加北侧三个回折体量。局部轮廓仍待有方位信息的北立面和测绘等高线。独立照对当前白色涂层与金顶年代无证明力。 [照片](../research/potala-palace/references/holdout-potala-rear.jpg) · [标点](comparison/north-points.png) · [同机位网页](comparison/north-model.png) · [配准数据](comparison/registration.json) · [原页](https://commons.wikimedia.org/wiki/File:Potala-from-behind_07-2005.jpg)
- 参考照片仅归档，配准图缩放并添加观测点。运行模型为自建几何和材质，档案图版和出版物照片仅浏览与链接引用。

## 网页控件与性能

Windows Chrome 158、RTX 3050 Laptop GPU、ANGLE D3D11，1440 × 900、DPR 1。点击到首帧 0.77 s，稳态 46 次／98,742 面，阴影帧 90 次／197,480 面，庭院近景 39 次／81,242 面。环绕中位数 6.1 ms、P95 6.4 ms，近景拖动 P95 6.5 ms。生产子路径全站未压缩 2,929,028 B，选中增加 0 B。桌面、390 及 320 px 模拟通过实际控件、四导览、三种光照和显示模式、环绕平移与双指放大、离开重进、键盘焦点及故障恢复。 [原始报告](acceptance.json)

代码为 [asianPalaceLandmarks.ts](../../../src/components/landmarks/asianPalaceLandmarks.ts)、[landmarks.ts](../../../src/data/landmarks.ts)、[LandmarksCanvas3D.tsx](../../../src/components/landmarks/LandmarksCanvas3D.tsx) 和 [边界专项](../../../src/components/landmarks/architectureBuilders.test.ts)。

```powershell
python artifacts/landmarks/capture-batch.py white potala-palace
python artifacts/landmarks/capture-batch.py after potala-palace
python artifacts/landmarks/potala-palace/compare.py
python artifacts/landmarks/pisa-tower/acceptance.py --landmark potala-palace --production http://127.0.0.1:4187/night-web/
```
