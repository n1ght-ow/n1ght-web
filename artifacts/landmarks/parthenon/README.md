# 帕特农神庙 · 模型与网页验收

在 [世界建筑](http://127.0.0.1:3000/#landmarks) 选择 07 帕特农神庙。取 2026-06-15 西架永久拆除后的遗址，包含岩基层、石阶、柱廊、内殿、檐部与东西山花。临时围栏、机械及内侧工作架省略。屋面和雅典娜像已失。+Z 为西、+X 为南，三轴统一为每单位 9.301 m。模型基础最低面与旧版同为 Y=0。

## 构件核对

- **c01–c02、c13 台基和外柱。** 30.88 × 69.52 m 放在顶级台面，旧版把同量级的宽长落在下级外缘。檐部顶距柱脚约 13.7 m，外柱高取 10.43 m。8 × 17 柱网计四角共用，为 46 个轴位，南侧轴位有存缺。二十道槽、鼓石缝、圆盘与方形柱头分件。约 0.47 m 角间收分、约 6／11 cm 曲拱、台阶级高及柱轴微倾为估算。V01–V06 能检查台阶投影、轴距、北面连续柱廊和低位鼓石。 [遗产管理方的构造说明](https://www.ysma.gr/en/monuments/parthenon/)
- **c03–c05、c07 内殿及门廊。** 东西门廊分别按六轴位建。YSMA 确认东廊原存一根、全高恢复两根、部分恢复三根。三个全高柱位的具体轴号按可见照片估算，西廊的各残柱高度也待逐柱测绘。内殿采用有厚度的分段砌墙、分室基址和可透视门槛。东室浅石表示 Π 形柱廊的平面示意，逐个石座的存缺与尺寸仍需正射图。V05、V08 可读门廊退进、两室与残墙。西内墙带表现 Ionic frieze 复制件的安装位置，各版浮雕待有授权的近景测绘。 [YSMA 修缮图版第 2 页](https://acropolisrestoration.ysma.gr/wp-content/uploads/2025/05/06_PARTHENWN_EN.pdf) · [内殿墙在修范围](https://www.ysma.gr/en/monuments/parthenon/ongoing-interventions/)
- **c06、c08、c12 檐部与山花。** 石额枋、三陇板、间饰底石、挑檐、山花前后墙分件。西山花从北数第六块含古石与新补石，第七块全新，黄白差别为程序色近似。V07 能看到三陇板和柱头叠接，V09 能看到山花砖缝、背墙和补石。东檐口断缝可辨。具体断口、间饰雕刻、原件归属和逐块尺寸仍需分面图。 [2026 西山花公告与西北斜照](https://www.ysma.gr/en/news/parthenon-west-pediment-complete/)
- **c09–c11 敞开的顶部与南侧缺口。** 保留屋面和巨像缺失。南面自东数第五柱修复鼓石分色，现存高柱与短柱从东西两侧交叉读图。中央先按五个低残轴位表示，较高断柱的顶高、风化、个别柱脚残石和南墙在修高度需当期轴号图。V04、V06 和新导览点可查缺口、断柱和檐部断端。 [YSMA 完成的介入](https://www.ysma.gr/en/monuments/parthenon/completed-interventions/)

## 固定机位和照片配准

- [改造前](before/cameras.json)／[白模](white/cameras.json)／[改造后](after/cameras.json)采取同一坐标与九组原相机，保存 FOV、近裁面、DPR 和视口偏移。改造后有[西](after/V01-west.png)、[东](after/V02-east.png)、[北](after/V03-north.png)、[南](after/V04-south.png)、[顶视](after/V05-top.png)、[低角](after/V06-low.png)、[东檐部](after/V07-entablature.png)、[内殿](after/V08-cella.png)和[西山花](after/V09-pediment.png)。
- **西南斜照。** George E. Koronaios，2022-02-24，CC BY-SA 4.0，使用 1280 px 缩略图。以三角柱脚和柱头六点估计相机，点误差 0.9–4.2 px。保留的四个西、南柱头为 3.7–9.6 px，图幅 1024 × 682。只用未变的结构点拟合。旧脚手架遮挡的西山花按 2026 公告核对，公告图仅链接。 [作品页](https://commons.wikimedia.org/wiki/File:The_Parthenon_on_February_24,_2022.jpg) · [许可](https://creativecommons.org/licenses/by-sa/4.0/) · [实景](references/west-2022.jpg) · [标点](comparison/west-points.png) · [网页模型](comparison/west-model.png)
- **南面低角。** George E. Koronaios，2020-09-25 的照片采用 CC0 1.0，2021-03-22 照片采用 CC BY-SA 2.0。均保存 1280 px 缩略图。核对南侧柱列、缺口两端、檐底、砌块层数，两图有施工架或现场设施遮挡。 [2020 作品页](https://commons.wikimedia.org/wiki/File:View_of_the_south_side_of_the_Parthenon_on_25_September_2020.jpg) · [2020 实景](references/south-2020.jpg) · [2021 作品页](https://commons.wikimedia.org/wiki/File:The_South_Side_of_the_Parthenon_on_March_22,_2021.jpg) · [2021 实景](references/south-2021.jpg)
- **东侧保留照。** C.Skaug，2026-02-14，CC BY-SA 4.0。首轮白模后打开，发现东檐口缺一处断缝、门廊退进仍需调整。五点拟合误差 2.7–8.1 px，四个保留柱头误差 9.5–17.9 px，断缝约 23.8 px，图幅 1024 × 576。朝上广角、底边裁切且横向线条略倾，针孔拟合未估计相机滚转。复查通过八柱、门廊深度关系和残缺檐线的定性辨识，断口未达到逐石配准。 [作品页](https://commons.wikimedia.org/wiki/File:Parthenon-akropolis-athen.jpg) · [实景](../research/parthenon/references/holdout-east-2026.jpg) · [标点](comparison/east-points.png) · [网页模型](comparison/east-model.png) · [配准参数](comparison/registration.json)
- 标点图沿用各照片的许可。网页使用自建网格和程序材质。遗产部门官网照片及图版留作原链接核对。

## 真实控件与性能

Windows Chrome 158、RTX 3050 Laptop GPU、ANGLE D3D11。1440 × 900、DPR 1，点击至首帧提交 0.72 s。稳态 156 次／118,668 三角面，阴影更新 310 次／237,332 三角面，近景 63 次／47,956 三角面。120 帧环绕间隔中位数 6.1 ms、P95 6.5 ms，大于 32 ms 的样本为 0。近距滚轮到目标 0.14 单位，近裁面 0.012。生产整页未压缩传输 2,860,686 B，选中新增 0 B。 [原始记录](acceptance.json)

桌面、390 × 844、320 × 700 模拟通过。核对四个导览、三种显示、三种光照、拆解和复位、平移、环绕、滚轮及双指缩放、键盘、焦点返回、纹理故障后进入和离开重进。实体手机待测。 [近景控件](acceptance/max-zoom-orbit.png) · [390 px](acceptance/mobile-390.png) · [320 px](acceptance/mobile-320.png)

```powershell
python artifacts/landmarks/capture-batch.py white parthenon
python artifacts/landmarks/capture-batch.py after parthenon
python artifacts/landmarks/parthenon/compare.py
python artifacts/landmarks/pisa-tower/acceptance.py --landmark parthenon --production http://127.0.0.1:4187/night-web/
```
