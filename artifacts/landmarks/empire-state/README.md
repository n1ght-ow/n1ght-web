# 帝国大厦 · 模型与网页验收

在 [世界建筑](http://127.0.0.1:3000/#landmarks) 选择帝国大厦。模型以当代外部为范围，保留 1931 年主体和系泊桅杆，加入后设的广播天线。地坪为 0，+Z 朝第五大道、+X 朝西 33 街，三轴 53.92 m／单位。平面采用约 57 × 129 m，长宽和街墙进退参考建筑师 1930 年图版；实际地块各角点标高仍未测。 [一层原图](https://commons.wikimedia.org/wiki/File:Empire_State_Building_ground_floor_plan.png) · [七层原图](https://commons.wikimedia.org/wiki/File:Empire_State_Building_7th_floor_plan.png)

## 构件核对

- **基座与入口。** 档案确认东西街墙、第五大道的 6／7／6 开间分组、33 街凹进和 34 街外凸。第五大道中部有凹进的双门、侧边旋转门、厚花岗岩柱脚、两只石鹰、金字铭牌和三道菱格窗带。V01、V06、V07 可查第五大道入口，V02、V03 可查侧街体量。门扇和石鹰采用简化几何。 [NPS 登记图文](https://npgallery.nps.gov/GetAsset/2d35443d-3ac7-4039-b79e-85904ed5fa4c/) · [纽约市保护报告](https://s-media.nyc.gov/agencies/lpc/lp/2000.pdf)
- **塔身、屋顶与观景。** V02–V05、V08–V10 可读第 5 层以上收阶、21／25／30／72／81／85 层后退，和 86 层 1,050 ft 室外平台、102 层 1,250 ft 的观景层。四侧窗带以有洞深、窗台、玻璃及金属竖带的开间重复建模。东西主塔采用 9／7／6／5 组开间，南北 30 层以上采用 3×3，东西逐跨单、双、三窗和若干退台精确进深仍需正立面实测。 [NPS 档案](https://npgallery.nps.gov/GetAsset/2d35443d-3ac7-4039-b79e-85904ed5fa4c/) · [业主观景平台](https://www.esbnyc.com/observation-decks)
- **冠部。** V09 可读系泊圆塔四级基座、四角各三片叠翼及八孔顶锥。现行广播天线按 443.2 m 总高校准；NPS 的 1,472 ft 属较早的天线口径。两组照片均显示桅杆／广播天线过渡边点仍偏高，需近距侧视或设备安装标高图。天线小附件和室内省略。

## 复拍、实景与许可

- 十个机位的 [改前](before/cameras.json)／[白模](white/cameras.json)／[改后](after/cameras.json) 保留相机位置、目标、FOV、近裁和 DPR。V07、V08 为适应重定尺度从旧机位移近对应节点，其余沿用同一相机。 [第五大道](after/V01-fifth-ave.png) · [南](after/V02-south.png) · [北](after/V03-north.png) · [西](after/V04-west.png) · [俯视](after/V05-high.png) · [低角](after/V06-street.png) · [入口](after/V07-entrance.png) · [窗](after/V08-window.png) · [桅杆](after/V09-mast.png)
- **北向高位。** Jiuguang Wang，2010-05-31，Jacek Halicki 纠倾上传版，CC BY-SA 2.0。611 × 820 配准幅内五处拟合点 1.6–11.0 px，保留的 72、81 层肩部 8.5、10.2 px，桅杆过渡 17.7 px。纠倾照片和估计针孔相机限制轮廓测量，基座局部被遮蔽。 [作品](https://commons.wikimedia.org/wiki/File:Empire_State_Building_from_the_Top_of_the_Rock.jpg) · [实景](references/top-of-the-rock-2010.jpg) · [标点](comparison/rockefeller-points.png) · [模型](comparison/rockefeller-model.png)
- **东南独立远照。** Christian David，2026-04-18，CC BY-SA 4.0。1024 × 683 内五处拟合点 2.0–9.0 px，81 层两保留边点 6.3 和 9.8 px，桅杆过渡 19.6 px。Brooklyn Bridge 机位的长焦与遮挡限制基座测量。 [作品](https://commons.wikimedia.org/wiki/File:Empire_State_Building_at_dusk_seen_from_Brooklyn_Bridge,_New_York_City.jpg) · [标点](comparison/brooklyn-points.png) · [模型](comparison/brooklyn-model.png) · [两组配准数据](comparison/registration.json)
- **第五大道入口。** DanielPenfield，2020-01-01，CC BY-SA 4.0，1280 px 宽。低角对照用于修正铭牌、石鹰、三道菱格和墙脚关系。门扇五金、鹰的雕塑形态和字形仍需近摄或有许可的扫描。 [作品](https://commons.wikimedia.org/wiki/File:EmpireStateBuilding20205thAvenueEntrance.jpg) · [实景](references/fifth-avenue-2020.jpg) · [模型](comparison/fifth-avenue-model.png)
- 照片和标点衍生图沿用各自许可，仅用于验收。网页使用自建几何与程序材质。

## 网页控件与性能

Windows Chrome 158、RTX 3050 Laptop GPU、ANGLE D3D11，1440 × 900、DPR 1。点击到首帧 1.72 s，稳态 78 次绘制／150,082 三角面，阴影更新帧 153 次／300,158 面，近景 29 次／50,576 面。拖动环绕帧间隔中位数 6.1 ms、P95 6.5 ms。生产整站未压缩 2,881,941 B，选择模型新增 0 B。桌面及模拟 390、320 px 通过近距缩放、环绕、平移、顶视、三种模式与光照、四导览、拆解复位、键盘、焦点、双指、故障恢复和重进。 [原始结果](acceptance.json)

```powershell
python artifacts/landmarks/capture-batch.py white empire-state
python artifacts/landmarks/capture-batch.py after empire-state
python artifacts/landmarks/empire-state/compare.py
python artifacts/landmarks/pisa-tower/acceptance.py --landmark empire-state --production http://127.0.0.1:4187/night-web/
```
