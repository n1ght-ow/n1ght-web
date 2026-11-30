# 匈牙利国会大厦 · 模型与网页验收

在 [世界建筑](http://127.0.0.1:3000/#landmarks) 选择匈牙利国会大厦。范围为 1904 年竣工的单体建筑、沿多瑙河石岸与科苏特广场前庭，外观取 2025 年修缮后的石材状态。中央穹顶厅、十座庭院、双议会厅、东西入口和屋顶轮廓进入模型，室内、城市道路与广场纪念设施省略。长轴为 X，多瑙河在 +Z，官方东入口在 -Z。1 单位为 26 m，外部包络取 268 m，通行值为 123 × 96 m。官方技术资料另有 265 m 口径，可能排除端部突出体或台阶，尚未取得同基准逐层图，模型不混用。 [国家银行 2026 指南，PDF 第 6 页](https://www.mnb.hu/letoltes/budapest-guide-2026.pdf) · [匈牙利国家档案馆](https://mnl.gov.hu/mnl/ol/hirek/az_allando_orszaghaz_tervei?theme=mnl)

## 构件核对

- **c01、c02。** V01、V03、V04、V05 核对 268 × 123 m 包络、四层主体、中央横翼和沿河连续台地。十座庭院依 1906 年一层图和 1888 年定稿的十院制度重排，庭院墙有实体洞深、三层窗和内侧收口。V05 可看开院与屋面分段。各院净宽、柱网和非公共室内仍为平面尺度推算。 [Sisa，2019，第 12–14、27 页](https://real.mtak.hu/34570/1/Sisa_The_Parliament_House_of_Hungary_u.pdf)
- **c03、c09。** V01、V08 可近看沿河尖券、退入玻璃、窗台、窗罩和部分开放廊列。1906 年图版展示开放柱廊，因此沿河两段低位开口保留通深，上列窗强调石框与竖棂。现有照片不足以逐面点验全部开间，模型不把原先近似的 30 跨冒充实测。立面逐窗总数、雕饰和一、二层局部变体仍待竣工立面。 [1906 年图版，PDF 第 54、63–65 页](https://terc.hu/oldal/a-magyar-orszaghaz)
- **c04、c10、c12。** V02、V06、V09 检查科苏特广场横翼、三座尖券门、退入铁门、中央宽阶和双狮台座，并补出上部券窗、圆饰与山花。外部石雕实际为 90 件，室内 162 件，二者合计 242 件。模型只保留影响立面轮廓的山花、圆饰和双狮，不宣称逐件复刻历史人物或纹章。门格、狮身低模造型、台阶精确级数与雕塑题名仍待馆方详图。 [Sisa，外部与内部雕塑统计](https://real.mtak.hu/34570/1/Sisa_The_Parliament_House_of_Hungary_u.pdf)
- **c05–c08。** V03、V04 核双议会厅位置和端部馆体；V05、V07 检查十六边形鼓座、深窗、挑拱、尖饰、十六道穹肋、灯笼与总高。研究资料确认斜屋面由 Schlick 工厂铆接铁桁架支承，原设计比较过彩釉瓦与石板，实际采用板岩。模型以程序化深棕灰石材表现板岩，不能视为瓦型样品。穹顶外围尖饰的四处独立大尖塔可辨，连续小尖塔仍按照片节奏估算，不强行认定十六座。战后一次战损修复也意味着 1904 年与现今穹顶细部不能逐件混配。 [London and Budapest: A Tale of Two Parliaments](https://www.academia.edu/97790375/London_and_Budapest_A_Tale_of_Two_Parliaments) · [Ars Hungarica 2022](https://real-j.mtak.hu/25207/8/2022-3%20nyomda%20kicsi.pdf)

## 复拍、实景与许可

- [改前](before/cameras.json)、[白模](white/cameras.json)、[改后](after/cameras.json) 各九机位。改前保留河岸与广场双向总览，改后补穹顶和入口近景。展示 Z 轴、原点及相机姿态可直接复拍。 [河岸](after/V01-river.png) · [东入口](after/V02-east.png) · [南端](after/V03-south.png) · [北端](after/V04-north.png) · [屋顶](after/V05-roofs.png) · [低角](after/V06-low.png) · [穹顶](after/V07-crown.png) · [河岸券廊](after/V08-river-bay.png) · [三券入口](after/V09-main-entrance.png)
- **多瑙河长立面，2025-01-11。** Kilyann Le Hen，CC BY 4.0。以穹顶尖、鼓座前檐和左右四座中央尖塔拟合四点，残差 5.2–9.6 px。两座端馆屋顶肩线残差 26.4、34.9 px，岸脚端点残差 24.0、16.7 px。照片并非完全正投影，长立面还有沿河向转角，低层遮挡和透视会积累到两端。中央穹顶与核心轴线通过，全长端部定量仍待无畸变的正立面或原始立面图。 [照片](references/danube-2025.jpg) · [标点](comparison/river-points.png) · [同机位网页](comparison/river-model.png) · [配准数据](comparison/registration.json) · [原页](https://commons.wikimedia.org/wiki/File:Hungarian_Parliament_Building_from_across_the_Danube,_2025-01-11.jpg)
- **科苏特广场独立照，2025-07-01。** A.Donaire2005，CC BY 4.0。用作官方入口、东立面、中央穹顶与两翼关系的独立检查，不参与长轴定量。照片中广场视角使穹顶位于东门左侧，网页同方向可见相同遮挡次序。树影遮住一层柱脚，入口导览与 V09 另行近看。 [照片](../research/hungarian-parliament/references/holdout-kossuth-square-2025.jpg) · [同方向网页](comparison/east-model.png) · [原页](https://commons.wikimedia.org/wiki/File:Hungarian_Parlament_Building_in_Kossuth_Square_(2025-07-01)_1.jpg) · [许可](https://creativecommons.org/licenses/by/4.0/)
- 实景缩略图和配准图仅存验收目录。缩放及添加点位属于改编，按原图 CC BY 4.0 署名。1906 年档案、业主照片和论文图版只链接引用，未进入运行资产。运行几何和材质为自建。

## 网页控件与性能

Windows Chrome 158、RTX 3050 Laptop GPU、ANGLE D3D11，1440 × 900、DPR 1。点击到首次提交帧 2.31 s，模型组装 0.42 s，首次渲染提交 1.82 s。稳态 24 次／281,468 面，阴影更新 46 次／562,932 面，入口近景 20 次／278,624 面。相机距目标约 0.115 单位，近裁 0.007 单位。环绕中位数 6.1 ms、P95 6.6 ms，近景拖动 P95 6.4 ms。生产未压缩总传输 2,937,181 B，选中新增 0 B、独立模型下载 0 B。桌面及 390、320 px 模拟通过四观察点、近景滚轮与双指、三显示模式、三种光照、拆解复位、键盘焦点、离开展区重进和资源故障恢复，控制台无 404／WebGL 异常。 [原始报告](acceptance.json)

代码为 [eurasianMasterpieces.ts](../../../src/components/landmarks/eurasianMasterpieces.ts)、[landmarks.ts](../../../src/data/landmarks.ts)、[LandmarksCanvas3D.tsx](../../../src/components/landmarks/LandmarksCanvas3D.tsx) 和 [边界专项](../../../src/components/landmarks/architectureBuilders.test.ts)。

```powershell
python artifacts/landmarks/capture-batch.py white hungarian-parliament
python artifacts/landmarks/capture-batch.py after hungarian-parliament
python artifacts/landmarks/hungarian-parliament/compare.py
python artifacts/landmarks/pisa-tower/acceptance.py --landmark hungarian-parliament --production http://127.0.0.1:4187/night-web/
```
