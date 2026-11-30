# 青瓦台本馆 · 模型与网页验收

在 [世界建筑](http://127.0.0.1:3000/#landmarks) 选择青瓦台本馆。冻结 1991 年本馆和两翼的建筑范围，色彩与可见构件参考 2024 年实景。正南为 +Z，台基底为零，1 单位取 13.5 m。设计方确认 4,305 m² 建筑基底、8,476 m² 总楼面、地上两层和地下一层。模型的简化基底面积约 4,200 m²，屋脊最高点约 25 m。后两项为估算，绝对高程仍需竣工剖面。春秋馆、室内、临时旗帜和保安设施省略。 [正林建筑项目资料](https://junglim.com/cheongwadae/) · [韩国总统档案馆](https://www.pa.go.kr/portal/online_contents/instant_record/instantRecordDetail.do?seq=49)

## 构件核对

- **c01、c04、c09。** V01、V06、V07 点验南口四根圆形花岗岩柱、三开间和独立青绿瓦门廊。近看有圆柱础、柱头、入廊台阶、凹入的三组玻璃门框及把手。主厅的方壁柱与门廊圆柱分件。门扇的分格、台阶五级及柱径为模型推算。
- **c02、c03、c05。** V01、V03、V05、V08 能分辨一座完整八作顶、两侧合阁、白色脊身、瓦垄与分开的层间花岗岩凸带。去除旧模型主厅腰部的瓦檐。两层南向窗有洞壁、侧收口、不同帧格和退入玻璃，北面按八跨估建。西、东两端证据只支持主体体量，后立面和逐窗数量待竣工立面。约 15 万片为政府资料中的总体数量，模型逐垄表达尺度，单片瓦和烧制差异待证。 [政府资料](https://www.korea.net/NewsFocus/policies/view?articleId=215333)
- **c06、c07。** 世宗室与忠武室各一翼，低台基、后退连接廊、与主脊正交的两条翼脊在 V02、V04、V05、V09 可见。两翼合阁各设圆形饰面。两翼平面、檐高差、连廊进深和每面开口为估算，留照的三处翼顶检查点残差较大。
- **c08。** V07、V08 能看绿蓝椽头、红色梁枋、门廊曲形挑托和浅色檐底。近照支持挑托及彩画的构造类型。逐件斗拱截面、瓦当纹样与涂层年份仍待近距全幅照片或竣工大样。c10 的临时旗帜和旧模型无依据的入口金色徽章省略。

## 复拍、实景与许可

- [改前](before/cameras.json)、[白模](white/cameras.json)、[改后](after/cameras.json) 各十张。后两批沿用南向及原机组方向，因主厅显著降低重取目标、绕近入口和檐底，固定机位保存在 [复拍脚本](../capture-batch.py)。 [正面](after/V01-front.png) · [东侧](after/V03-east.png) · [西南](after/V04-southwest.png) · [顶视](after/V05-roof.png) · [低角](after/V06-low.png) · [入口](after/V07-porch.png) · [檐底](after/V08-eave.png) · [北面](after/V10-north.png)
- **南正面，2024。** Studiojbin，CC BY-SA 4.0。960 × 640 以四点配准，残差 3.8–12.1 px。另四点残差 3.7、7.4、15.2、20.1 px，最大点位为主檐中部。树冠遮住主屋西脊和两翼，FOV 与相机高度达限，开间宽度仍待竣工立面。 [照片](references/south-2024.jpg) · [标点](comparison/front-points.png) · [同机位网页](comparison/front-model.png) · [原页](https://commons.wikimedia.org/wiki/File:%EC%B2%AD%EC%99%80%EB%8C%80_%EB%B3%B8%EA%B4%80_%EC%A0%95%EB%A9%B4.jpg)
- **西南留照，2024。** *Youngjin，CC BY-SA 4.0。主屋脊与檐四点残差 2.7–14.3 px，两翼三个保留点约 79、105、123 px。初检已用于抬高两翼和调整进深，最终仍只有屋脊正交关系定性通过。需两翼无遮挡立面和正射屋顶图核翼馆檐高、前后轴位与间距。1280 × 960 参考照为研究包原有缩略图。 [照片](../research/cheong-wa-dae/references/holdout-cheong-wa-dae.jpg) · [标点](comparison/oblique-points.png) · [同机位网页](comparison/oblique-model.png) · [配准数据](comparison/registration.json) · [原页](https://commons.wikimedia.org/wiki/File:20240720_cheongwadae_main_building_01.jpg)
- **门廊檐底。** 미안，CC0 1.0，缩至 960 px 宽。正面与留照缩图及标点衍生图各按原照 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 许可，修改为缩放及添加配准标记。设计方图片仅查看与引用。运行几何和材质为自建。 [近照](references/porch-2024.jpg) · [原页](https://commons.wikimedia.org/wiki/File:%EC%B2%AD%EC%99%80%EB%8C%80_%EB%B3%B8%EA%B4%80_%EC%9E%85%EA%B5%AC_(1).jpg)

## 网页控件与性能

Windows Chrome 158、RTX 3050 Laptop GPU、ANGLE D3D11，1440 × 900、DPR 1。点击到提交首帧 1.38 s。稳态 50 次／111,968 三角面，阴影更新 98 次／223,932 面，入口最大近景 38 次／88,888 面，相机距目标 0.105，近裁 0.007 单位。环绕中位数 6.1 ms、P95 6.4 ms，近景拖动 P95 6.5 ms。生产子路径全站未压缩传输 2,923,832 B，选中新增 0 B。桌面及 390、320 px 模拟通过三模式、光照、环绕与移平、四导览、拆解复位、双指缩放、键盘焦点、切换和故障恢复。 [原始报告](acceptance.json)

代码为 [asianPalaceLandmarks.ts](../../../src/components/landmarks/asianPalaceLandmarks.ts)、[landmarks.ts](../../../src/data/landmarks.ts)、[LandmarksCanvas3D.tsx](../../../src/components/landmarks/LandmarksCanvas3D.tsx) 和 [边界专项](../../../src/components/landmarks/architectureBuilders.test.ts)。

```powershell
python artifacts/landmarks/capture-batch.py white cheong-wa-dae
python artifacts/landmarks/capture-batch.py after cheong-wa-dae
python artifacts/landmarks/cheong-wa-dae/compare.py
python artifacts/landmarks/pisa-tower/acceptance.py --landmark cheong-wa-dae --production http://127.0.0.1:4187/night-web/
```
