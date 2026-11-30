# 伊丽莎白塔 · 模型与网页验收

在 [世界建筑](http://127.0.0.1:3000/#landmarks) 选择 13 伊丽莎白塔。范围为 2022 年大修后的钟楼外部，至 2026-11-30。塔高 96.3 m，适配原有 7.7475 单位总高，地坪为 Y=0，+Z 向西、+X 向南。模型包含钟室与 Ayrton Light 的可见外壳，国会大厦相接处、参观楼梯与钟机超出本轮范围。

## 构件核对

- **石塔、转角和窗（c01–c03）。** 保留约 12 m 方形主塔和四角扶壁。塔身竖窗分为石头外缘、进深内壁、中梃和背板，低视角和南西斜视可读墙厚。基部受相邻建筑遮挡，四面逐层开间和内廊进深仍为估算。 [研究包与尺寸口径](../research/elizabeth-tower/README.md)
- **四面钟（c04–c05）。** 7 m 直径，中心距地坪约 55 m。每面建 324 片乳白玻璃，旧资料另有 312 片口径。四面逐片由几何计数。六枚盾徽、五分钟及分钟标记、罗马数字、深蓝框、透雕钟针和背后的凹槽分层，分针与时针固定在 5:43。V07 能看到外圈、钟针和玻璃背后的层次。内环少数真实单片切线和框铁断面需要修缮图。 [议会尺寸和钟机](https://www.parliament.uk/about/living-heritage/building/palace/big-ben/clock-mechanism/)
- **钟室、灯笼和尖顶（c06–c10）。** 钟室尖拱留洞深及后退百叶，外层灯廊围绕约 2.7 × 3.7 m 的 Ayrton Light 灯箱。分开双段铸铁屋面、角塔、老虎窗和尖顶金饰。近景 V08、V09 可看百叶、灯框、屋面斜率和最终收头。逐块屋瓦、角饰轮廓和屋面折线标高采用照片估算。 [2022 大修](https://www.parliament.uk/about/living-heritage/building/palace/big-ben/restoration-and-renewal/)

## 复拍、来源与许可

- [斜视改造前](before/V01-south-west.png)／[白模](white/V01-south-west.png)／[改造后](after/V01-south-west.png)。另有[东面](after/V03-east.png)、[北面](after/V04-north.png)、[俯视](after/top.png)、[低角](after/V05-low.png)、[塔脚](after/V06-base.png)、[钟面](after/V07-clock.png)、[钟室](after/V08-belfry.png)与[尖顶](after/V09-spire.png)。[旧机位](before/cameras.json)与[新机位](after/cameras.json)保留 FOV、近裁面和 DPR，V08、V09 随实际目标标高移动。
- **钟面细节参考。** ketrin1407，CC BY 2.0。保存执照允许的验收副本，用于判读框、钟针、数字和玻璃的层次。 [作品页](https://commons.wikimedia.org/wiki/File:The_Great_Clock_following_restoration_-_May_2022_(52120750076).png) · [许可](https://creativecommons.org/licenses/by/2.0/) · [实景](references/clock-2022.png)
- **2022 西南斜照。** Dave Bezaire 于 2022-06-26 拍摄，CC BY-SA 2.0。首轮以这张保留照发现钟室偏高，压低钟室后再配准。以尖端与两面钟的中心、上下边缘拟合，误差 5.4–14.5 px。保留的檐口、灯廊和尖顶颈点为 3.3–8.5 px，图幅 960 × 1440。相机仰角受遮挡与摄影透视限制，优化达到距离约束。本照已经参与修正，最终误差表示本机位复拍一致性，另两个立面、塔底和内部深度仍需独立资料。标点派生图沿用 CC BY-SA 2.0。 [作品页](https://commons.wikimedia.org/wiki/File:Elizabeth_Tower,_June_2022.jpg) · [许可](https://creativecommons.org/licenses/by-sa/2.0/) · [实景](../research/elizabeth-tower/references/holdout-elizabeth-tower.jpg) · [标点](comparison/holdout-points.png) · [模型](comparison/holdout-model.png) · [参数](comparison/registration.json)
- 运行页面使用自建几何和程序材质。实景照片留在验收档案。

## 网页控件与性能

Chrome 158、Windows RTX 3050 Laptop GPU、ANGLE D3D11，1440 × 900、DPR 1。点击到首次提交帧 1.54 s。全景稳态 34 次绘制／207,264 三角面，阴影更新帧最多 66 次／414,524 面，钟面近景 16 次／109,990 面。拖动环绕浏览器帧间隔中位数 6.1 ms、P95 6.4 ms。生产子路径选中后新增 0 B。 [原始记录](acceptance.json)

桌面、390 × 844 与 320 × 700 模拟通过。验证了五个导览、环绕、滚轮、平移、触控、三种显示、三种光照、拆解复位、键盘与返回焦点。地球纹理故障注入时仍可进入建筑，切换和重入通过。实体手机待测。 [最大可用缩放](acceptance/max-zoom-orbit.png) · [390 px](acceptance/mobile-390.png) · [320 px](acceptance/mobile-320.png)

```powershell
python artifacts/landmarks/capture-batch.py white elizabeth-tower
python artifacts/landmarks/capture-batch.py after elizabeth-tower
python artifacts/landmarks/elizabeth-tower/compare.py
python artifacts/landmarks/pisa-tower/acceptance.py --landmark elizabeth-tower --production http://127.0.0.1:4187/night-web/
```
