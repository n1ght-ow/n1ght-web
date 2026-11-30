# 吉隆坡双子塔 · 模型与网页验收

在 [世界建筑](http://127.0.0.1:3000/#landmarks) 选择吉隆坡双子塔。以 1998 年建成的双塔及可见现状为范围，含塔脚、临公园入口、双层天桥、两座副塔及屋冠。+X 沿桥向一座塔，+Z 向公园。每单位约 54.98 m，地面至塔尖 451.9 m；业主的 451.8／452 m 是另一舍入口径。室内、基础、商场其它翼与外部池景省略。 [CTBUH 尺寸口径](https://www.skyscrapercenter.com/building/petronas-twin-tower-1/149) · [阿迦汗档案图集，PDF 27–28 页](https://s3.amazonaws.com/media.archnet.org/system/publications/contents/8922/original/AS07032.pdf)

## 构件核对

- **c01、c06、c07、c09。** 43 层和 76 层平面、剖面以及双塔概念图确认 8 个尖和 8 个弧瓣、相对镜向转角、两座朝公园的副塔。模型转角各约 8.5°，主塔中心距约 113 m，由星瓣宽度及桥跨推得，估算区间约 108–117 m；主塔包络宽与两塔绝对方位待总平面定标。程序按各塔 88 层、44 层副塔、主塔约六次收分分段。访客层 170 m 与最高占用层 375 m 为锚点，其间楼层和退台准确高度未逐层量测。V01–V05、V07、V10 可看星角、玻璃、窗框、裙板与出挑钢遮阳的深度。33,000 为档案的工程面板总数，逐窗分格采用估算。 [图集文字与典型楼层平面](https://s3.amazonaws.com/media.archnet.org/system/publications/contents/8922/original/AS07032.pdf)
- **c02–c05、c11。** V05、V09 可见裙房、圆副塔至主楼的连接、分段入口与公园侧弧形檐棚、独立支柱。核心为方形、外圈 16 根主柱，与不锈钢幕墙竖框分属不同系统。模型的可见外部几何未独立重建内部筒柱和环梁。大厅开口分段、檐口宽与副塔并接尺寸需现场平立面或竣工图。 [工程机构结构说明](https://www.thorntontomasetti.com/project/petronas-twin-towers)
- **c08 天桥。** 170 m 处下层桥面、58.44 m 桥跨、5.29 m 宽、9.45 m 名义桥高。V05、V06、V06a 可看双层桥体、中段留缝、四根斜撑、29 层球铰、桥端滑移件。63° 采用工程图文，斜撑截面、锚固盒、桥端收口按公开细节近似。档案称斜撑拱两个起拱转动支点，桥梁跨中另有转销，模型分开表达。 [阿迦汗结构报告，印刷页 9](https://s3.amazonaws.com/media.archnet.org/system/publications/contents/8922/original/AS07032.pdf)
- **c10 冠部。** V08 可辨锥冠、长 73.5 m 的钢尖件、14 道环球钢管与顶球。CIDB 将环球记作直径 2.6，结构设计者报告记钢管直径 0.30 m、七种弯制半径在 1.8–2.9 m；模型采用构件半径范围，每道精确半径及仰角从照片估算。顶球保留 CIDB 的 1.9 m 口径。 [结构设计论文，Fig. 10](https://doi.org/10.1002/%28SICI%291099-1794%28199712%296%3A4%3C245%3A%3AAID-TAL103%3E3.0.CO%3B2-T) · [CIDB，第 91 页](https://www.cidb.gov.my/wp-content/uploads/2022/11/CIDB-full-layout-12.54pm-lowres_compressed.pdf)

## 复拍、实景与许可

- [改前](before/cameras.json)／[白模](white/cameras.json)／[改后](after/cameras.json) 保存位置、目标、FOV、近裁和 DPR。V06–V09 按桥体中心标高和新副塔、冠部的位置迁移，增拍球铰。 [正面](after/V01-front.png) · [侧](after/V02-side.png) · [背](after/V03-rear.png) · [俯视](after/V04-top.png) · [低角](after/V05-low.png) · [天桥](after/V06-bridge.png) · [球铰](after/V06a-bearing.png) · [窗](after/V07-curtain.png) · [塔尖](after/V08-pinnacle.png) · [入口](after/V09-lobby.png)
- **公园侧。** Azreey，2020-12-27，CC BY-SA 4.0，保存 500 px 宽版本，450 × 1000 标注。两塔尖、桥两端拟合 0.5–2.3 px，桥下跨中 4.4 px，两侧锚脚约 11.5–11.8 px。估计相机触及高度上界且垂直 FOV 约 107°，广角和树冠遮挡限制首层和锚点的测量。 [作品](https://commons.wikimedia.org/wiki/File:Petronas_Twin_Towera_from_KLCC_Park.jpg) · [许可](https://creativecommons.org/licenses/by-sa/4.0/) · [实景](references/park-2020.jpg) · [标点](comparison/park-points.png) · [模型](comparison/park-model.png)
- **单塔高位保留照。** Jorge Láscar，2014-04-22，CC BY 2.0，沿用研究包。550 × 824 标注，四拟合点 1.3–11.8 px，环球外缘保留点 1.6–1.9 px，下一收分保留点约 37 px。环球宽度初看按 CIDB 口径偏小，复核结构论文后调整。**该收分标高未通过定量**，需要带楼层和标高的冠部正投影。高位照片用于核对塔冠与连续收分，单塔画幅不足以复核中心距。 [作品](https://commons.wikimedia.org/wiki/File:Petronas_Towers_(18788992518).jpg) · [实景](../research/petronas-towers/references/holdout-petronas-crown.jpg) · [标点](comparison/crown-points.png) · [模型](comparison/crown-model.png) · [配准数据](comparison/registration.json)
- **入口下方。** Jorge Láscar，2014-04-20，CC BY 2.0，缩至 1280 px，定性核对副塔的前后关系、弧形入口檐棚、桥下四支撑。三张图及标点衍生图只用于验收，沿用各自许可。网页为自建几何和程序材质。 [作品](https://commons.wikimedia.org/wiki/File:The_Petronas_Towers,_the_tallest_twin_towers_of_the_world_(18793138848).jpg) · [实景](references/low-2014.jpg) · [模型](comparison/low-model.png)

## 网页控件与性能

Windows Chrome 158、RTX 3050 Laptop GPU、ANGLE D3D11，1440 × 900、DPR 1。点击到首帧 2.48 s，稳态 64 次／403,032 三角面，阴影更新帧 126 次／806,060 面，天桥近景 18 次／220,924 面。拖动环绕帧间隔中位数 6.1 ms、P95 6.4 ms，120 个样本无超过 32 ms 的帧。生产整站未压缩 2,897,106 B，选中新增 0 B。桌面与 390、320 px 模拟通过三观察点、环绕平移、近距、顶视、三模式、三光照、拆解复位、键盘焦点、双指缩放、故障与重进。 [原始结果](acceptance.json)

```powershell
python artifacts/landmarks/capture-batch.py white petronas-towers
python artifacts/landmarks/capture-batch.py after petronas-towers
python artifacts/landmarks/petronas-towers/compare.py
python artifacts/landmarks/pisa-tower/acceptance.py --landmark petronas-towers --production http://127.0.0.1:4187/night-web/
```
