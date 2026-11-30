# 新天鹅堡 · 模型与网页验收

在 [世界建筑](http://127.0.0.1:3000/#landmarks) 选择新天鹅堡。模型采用 1892 年门楼、Palas、妇女居所和方塔均已建成的范围，按永久外部形制展示。施工设备、玛丽恩桥、周围山体与室内陈设未纳入。每单位 20 m，+X 沿庭院长轴向东门，+Z 朝山谷。岩脊基底为局部展示原点。工程报告总建筑长约 130 m，申遗评估给独立方塔 45 m。 [业主建造史与平面](https://www.neuschwanstein.de/englisch/palace/history.htm) · [Walter Neiser 的工程图文 pp.27–28](https://redpathdeilmann.com/wp-content/uploads/2024/12/Nr_39_April_1985_01.pdf) · [ICOMOS 评估](https://whc.unesco.org/document/221034)

## 构件核对

- **c01–c02。** 以工程总图比例尺和约 130 m 全长读取墙基，地面位置的图读误差约 1–2 m。Palas 两段沿岩脊在短连廊以钝角相接，模型折转约 13°，读图估算约 11–15°。按工程文字保留五层宫楼。V02、V03、V05、V06 可看出西端转折、主脊折角、高低错台、房基与岩槽的关系。岩脊顶与侧坡为由两向图像估算的局部地形，未取得数字地形及逐点高度。
- **c03–c05、c08。** 方塔改至上庭院北线，搭接北侧连接翼。由上庭院标高至最高饰件 45 m，塔身上部四面悬挑，接圆顶室和低锥帽。V05、V08、V10 能分辨方塔与上下两庭院，以及宫楼北塔、南楼梯塔、两处西端挑楼、相邻屋面的叠接。北圆塔继续采用约 65 m 的资料包估值，基准、塔冠挑层标高与老虎窗数仍需现场测绘。屋面板岩为程序材质，各坡收边、山墙、老虎窗和金属脊件分开。
- **c06–c07、c10。** 东门外台阶山墙、两侧圆塔、深门洞、门槛和入场坡道分别成形。V07 可从洞口看到后部，V08 可看由下庭院升入上庭院的相对位置。骑士屋位北、妇女居所位南。未建的主塔和礼拜堂仅留地面线。逐级台阶、坡度、较晚连廊和妇女居所屋檐需要带标高平面与立面核对。 [业主平面与建造记录](https://www.neuschwanstein.de/englisch/palace/history.htm)
- **c09、c11。** 西端两层通透拱廊与石柱、踏面、挑托、铁栏和端部挑楼分件，V09 能看拱后的进深。典型窗以真实窗洞、独立窗柱和后置玻璃表达。两层各五跨的程序排布和逐面窗距仍为估算，需清晰的西立面图和无遮挡图确认。业主记载浅石灰岩为外皮，内部为砖砌，王座厅有包覆的钢构。当前展示外皮及洞内收口，王座厅的具体钢构未纳入。 [业主材料和结构记录](https://www.neuschwanstein.de/englisch/palace/history.htm)

## 复拍、实景与许可

- [改前](before/cameras.json)、[白模](white/cameras.json)、[改后](after/cameras.json) 保存姿态、FOV、近裁、视口和 DPR。旧坐标保留东西朝向，新坐标按 20 m/单位和庭院轴重置。全景包络缩近，四个节点机位按位置重拍。 [西北](after/V01-northwest.png) · [北](after/V02-north.png) · [南](after/V03-south.png) · [东](after/V04-east.png) · [俯视](after/V05-roofs.png) · [低角](after/V06-low.png) · [东门](after/V07-gate.png) · [庭院](after/V08-courtyard.png) · [西廊](after/V09-west-loggia.png) · [北塔](after/V10-north-tower.png)
- **西北航拍。** Carsten Steger，2023-06-24，CC BY-SA 4.0，960 × 597。四点拟合 5.5–27.6 px，方塔挑层保留点 19.8 px，北塔的上圈和北连翼山墙仍差 41–42 px。航拍核实建筑顺序及方塔落位，塔冠具体标高尚未通过。 [作品](https://commons.wikimedia.org/wiki/File:Aerial_image_of_Neuschwanstein_Castle_(view_from_the_northwest).jpg) · [许可](https://creativecommons.org/licenses/by-sa/4.0/) · [实景](references/north-aerial-2023.jpg) · [标点](comparison/north-points.png) · [模型](comparison/north-model.png)
- **南侧留照。** Brutebuster，2012-09-21，CC BY-SA 3.0，沿用 720 × 482 研究照。四点拟合误差 7.1–16.1 px，方塔挑层保留点 7.4 px。东山墙约 30.1 px，妇女居所檐部约 74.0 px。相机高达到拟合下界，北塔脚手架和树冠遮挡外墙。东坡和妇女居所的相对标高未通过定量，需带楼层标高的南立面和当前无遮拦的南侧高位照片。 [作品](https://commons.wikimedia.org/wiki/File:Neuschwanstein_Castle_Rear_View.jpg) · [许可](https://creativecommons.org/licenses/by-sa/3.0/) · [实景](../research/neuschwanstein/references/holdout-neuschwanstein-south.jpg) · [标点](comparison/south-points.png) · [模型](comparison/south-model.png) · [配准数据](comparison/registration.json)
- **窗节点。** Wilfredor，2024-02-03，CC0，960 × 650。研究包原值将这张照片记作西北全景，实际是三跨罗曼券窗近照，用于石框、分柱和后置玻璃的定性核对。照片、标点图仅进验收目录，运行几何和材质均自建。 [作品](https://commons.wikimedia.org/wiki/File:Exterior_of_Neuschwanstein_Castle.jpg) · [本地实景](references/stone-windows-2024.jpg)

## 网页控件与性能

Windows Chrome 158、RTX 3050 Laptop GPU、ANGLE D3D11，1440 × 900、DPR 1。首帧 1.38 s，稳态 40 次／106,408 面，更新阴影时 78 次／212,812 面，门洞近景 22 次／102,860 面。拖动环绕中位 6.0 ms、P95 6.5 ms，120 个间隔无超过 32 ms 的帧。生产整站未压缩 2,913,666 B，本建筑选中新增 0 B。桌面与 390、320 px 模拟通过四观察点、普通滚轮近距与平移环绕、顶部白模、线框、三光照、拆解复位、双指手势、键盘/焦点、故障和重进。 [原始结果](acceptance.json)

改动入口为 [neuschwanstein.ts](../../../src/components/landmarks/neuschwanstein.ts)、[architectureBuilders.ts](../../../src/components/landmarks/architectureBuilders.ts)、[eurasianMasterpieces.ts](../../../src/components/landmarks/eurasianMasterpieces.ts)、[LandmarksCanvas3D.tsx](../../../src/components/landmarks/LandmarksCanvas3D.tsx)、[landmarks.ts](../../../src/data/landmarks.ts) 和以下复拍脚本。

```powershell
python artifacts/landmarks/capture-batch.py white neuschwanstein
python artifacts/landmarks/capture-batch.py after neuschwanstein
python artifacts/landmarks/neuschwanstein/compare.py
python artifacts/landmarks/pisa-tower/acceptance.py --landmark neuschwanstein --production http://127.0.0.1:4187/night-web/
```
