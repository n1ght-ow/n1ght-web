# 圣巴西尔大教堂 · 模型与网页验收

在 [世界建筑](http://127.0.0.1:3000/#landmarks) 选择圣巴西尔大教堂。展示 1555–1561 年主体和后来形成的现存外观，包括两座下教堂、封闭外廊和东南钟楼。原点在中央代祷堂轴心，+X 为礼仪东，+Z 为礼仪南。约 65 m 的全楼通高对应 6 单位，馆方所列 47.5 m 为中央教堂的另一高度口径。内部圣像屏与周边广场设施未纳入。 [馆方概况与教堂平面](https://shm.ru/museum/hvb/)

## 构件核对

- **c01、c06–c08。** 按馆方两层平面及保护图版重建多边外缘，分出 1588 年东北圣巴西尔下堂、1672 年东南圣约翰下堂、连续高台和外廊。V04、V05、V08 能见两下堂相对于上层围塔的偏位，V06 可见廊窗的窗台、侧墙深度和后置玻璃。外廊八根主柱关系有馆方依据，逐面次级窗数及地坪高差仍为估算。旧研究包 c07 的北／西北表述已按馆方平面更新到本轮模型。 [馆方分层平面](https://shm.ru/upload/iblock/4ff/7r5lnrkbwekhdqwkg5syl0yvggmrhhiy/plan_sobora.pdf) · [莫斯科保护图版 pp.115–117](https://www.mos.ru/upload/documents/files/7141/AKTGIKEKrasnayapldd53spril%281%29.pdf)
- **c02–c05、c11。** 中央八角帐篷顶、四座正向大堂与四座斜向小堂分别落在档案轴位。V01、V03、V05 与 V09 可辨北蓝白竖棱、东绿金螺旋、南红白锯齿和西红绿凸菱格，白石压边与鼓座分件。四座斜向小堂的逐片纹饰及各顶矢高仍属估算。彩色洋葱顶采用 1967–1969 年修缮的彩绘铜板口径，馆方记录铜板厚 1 mm，模型表现可见表面、接缝和凸棱。 [馆方建筑与修缮史](https://shm.ru/arkhitektura-i-zhivopis-pokrovskogo-sobora/)
- **c09–c10。** V07 可见西边南北两处楼梯的踏面与双帐篷小顶、券脚和拱底；较小北门廊分开。V10 从外侧看东南钟楼开敞钟层、八角帐篷和三层坡面小洞。钟的数量和不可见面的细部待钟楼逐面图；踏步数量和拱顶起拱标高暂为估算。 [馆方两层平面](https://shm.ru/upload/iblock/4ff/7r5lnrkbwekhdqwkg5syl0yvggmrhhiy/plan_sobora.pdf) · [钟楼近照](https://commons.wikimedia.org/wiki/File:Bell_tower_of_St_Basil_Cathedral_in_Moscow_and_tower_cranes.jpg)

## 复拍、实景与许可

- [改前](before/cameras.json)、[白模](white/cameras.json)、[改后](after/cameras.json) 保存姿态、FOV、近裁、视口和 DPR。前六机位沿用原点和朝向。V07–V10 移到具体构件旁。 [红场](after/V01-red-square.png) · [西](after/V02-west.png) · [南](after/V03-south.png) · [东](after/V04-east.png) · [俯视](after/V05-top.png) · [低角](after/V06-low.png) · [西阶](after/V07-west-stair.png) · [下堂](after/V08-lower-churches.png) · [铜顶](after/V09-domes.png) · [钟楼](after/V10-belfry.png)
- **红场。** A.Savin, Wikipedia，2009-07-19，CC BY-SA 3.0，保存 960 px 宽版本。531 × 850 标注上，四个可辨十字锚点残差 4.5–16.1 px，北门廊小顶保留点 50.8 px，中央帐篷肩线 43.0 px，北西小堂十字 26.9 px。树木和雕像挡住台脚。本视角通过构件身份与顺序核对，几处保留点仍需带标高的北立面。 [作品](https://commons.wikimedia.org/wiki/File:Basil-cathedral-morning.jpg) · [许可](https://creativecommons.org/licenses/by-sa/3.0/) · [实景](references/red-square-2009.jpg) · [标点](comparison/red-square-points.png) · [模型](comparison/red-square-model.png)
- **南侧保留照。** Ludvig14，2014-03-22，CC BY-SA 3.0，照片页相机坐标 55.751744, 37.623318。第一次配错礼拜塔及相机方向，采用西门廊与东南钟楼的可见顺序复核，并用于修正各顶归属。最终 782 × 800 图上，四锚点残差 6.1–26.4 px，中央小金顶底边 8.4 px，钟楼十字和钟层分别 44.3 和 76.4 px。钟层高度和钟楼与围塔的相对位置未通过定量，需要钟楼测量立面与低位偏东的第二张标定照。 [作品](https://commons.wikimedia.org/wiki/File:Moscow_StBasilCathedral_d28.jpg) · [实景](../research/st-basils/references/holdout-st-basils-se.jpg) · [标点](comparison/south-points.png) · [模型](comparison/south-model.png) · [配准数据](comparison/registration.json)
- **钟楼特写。** Dmitry Ivanov，2017-07-23，CC BY-SA 4.0，保存 960 px 宽版本。透视限制下定性核对开放钟层与坡顶三道洞饰。照片和带标注的衍生图只用于验收并沿用各自许可，运行模型使用自建几何和材质。 [作品](https://commons.wikimedia.org/wiki/File:Bell_tower_of_St_Basil_Cathedral_in_Moscow_and_tower_cranes.jpg) · [许可](https://creativecommons.org/licenses/by-sa/4.0/) · [实景](references/bell-2017.jpg) · [模型](comparison/belfry-model.png)

## 网页控件与性能

Windows Chrome 158、RTX 3050 Laptop GPU、ANGLE D3D11，1440 × 900、DPR 1。点击到首帧 1.35 s，稳态 98 次／93,756 面，阴影更新帧 194 次／187,508 面，西廊近景 47 次／36,568 面。拖动环绕中位数 6.1 ms、P95 6.5 ms，120 个间隔无超过 32 ms 的帧。生产整站未压缩 2,901,468 B，选中新增 0 B。桌面与 390、320 px 模拟通过五观察点、平移环绕、约 0.14 单位近距、顶视、三模式、三种光照、拆解复位、键盘焦点、双指缩放、失败恢复与重进。 [原始结果](acceptance.json)

改动入口为 [stBasils.ts](../../../src/components/landmarks/stBasils.ts)、[architectureBuilders.ts](../../../src/components/landmarks/architectureBuilders.ts)、[eurasianMasterpieces.ts](../../../src/components/landmarks/eurasianMasterpieces.ts)、[LandmarksCanvas3D.tsx](../../../src/components/landmarks/LandmarksCanvas3D.tsx)、[landmarks.ts](../../../src/data/landmarks.ts) 与以下复拍脚本。

```powershell
python artifacts/landmarks/capture-batch.py white st-basils
python artifacts/landmarks/capture-batch.py after st-basils
python artifacts/landmarks/st-basils/compare.py
python artifacts/landmarks/pisa-tower/acceptance.py --landmark st-basils --production http://127.0.0.1:4187/night-web/
```
