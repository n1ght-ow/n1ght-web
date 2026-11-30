# 胡夫金字塔 · 模型与网页验收

在 [世界建筑](http://127.0.0.1:3000/#landmarks) 选择 05 胡夫金字塔。展出本体、北面两处洞口、残存外包石与局部平台，另有明确标注的内部示意。+Z 北、−X 东，Y=.075 是平台基准面，每单位 35.60 m。旧版东向约定随北面照片修正，V02、V04、V06、V07、V10 镜像复拍。

## 构件核对

- **c01–c03 基岩、核心砌层、图拉石。** AERA 2015 的北、东、南、西原外包基线分别为 230.329、230.334、230.384、230.407 m，均值 230.363 m。平台轮廓采用 231.202 m 均值，原外包坡角取 Petrie 51°52′，平面整体旋转 −3′54″。页面将东北角测绘的标高应用到四面，替换旧 96 层等高砌块。观看 V01–V06 可查坡度、砌层疏密、地方石灰岩核心与北面浅色残包石。单块长度、掉角、其余边的层面起伏、平台现存缺口与残包石逐块位置为估算。祭庙玄武岩基址超出范围。 [AERA 图表](https://irp.cdn-website.com/ef20729f/files/uploaded/AERAGRAM16_2_GDash.pdf) · [Petrie 原研究](https://www.petrieproject.com/book/the-pyramids-and-temples-of-gizeh) · [图版 VIII 与校勘](https://www.ronaldbirdsall.com/gizeh/errata/levels.html)
- **c04–c05 北面入口。** 原入口采用约 17 m 高、东偏 7.29 m 的起算位置。卸荷处两层斜梁分为四件，有上部缺口和后退的底板、侧墙。较低的马蒙盗洞从正北看在其右，破口分层收窄。V07 和入口导览可区分两个洞口，斜梁尺寸、盗洞深处和周边单块位置为照片估算。 [ScanPyramids 图 1–2](https://pmc.ncbi.nlm.nih.gov/articles/PMC9981702/)
- **c06–c11 内部示意。** 拆解可见两条斜通道、水平段、七层挑叠的大走廊、国王墓室石棺、五层减压结构及示意斜孔。通道净空、坡度、地下室深度及斜孔端点采用展陈近似。北面新探明廊道和大空腔未画进剖面，地面门洞也不提供通往内部的交互路线。 [埃及文物主管部门](https://egymonuments.gov.eg/monuments/the-great-pyramid/) · [ScanPyramids 实测剖面](https://pmc.ncbi.nlm.nih.gov/articles/PMC9981702/)
- **c12 截顶。** 现存主平台采用第 201 层，轮廓约 11.9 × 11.7 m，顶面约 137.36 m。顶部显示第 202 层的 18 块残石作为位置近似，约至 137.93 m。约 138.5 m 对应 Petrie 测表第 203 层的历史标高，现状标题用约 138 m。移除了旧模型未获当代依据的木测杆。近景可见残石分件与阶缘，单块布局、精确最高点及现代访客设施仍需最新高精度顶视图。 [Kawae 团队摄影测量研究](https://www.academia.edu/93328140/Construction_Methods_for_the_Top_of_the_Great_Pyramid_at_Giza) · [历次截顶记录和 2024 测绘读数](https://pyramidexplorer.org/visitors/history/)

## 固定机位、照片和授权

- [改造前](before/cameras.json)／[白模](white/cameras.json)／[改造后](after/cameras.json)保存九组外部相机、视口、FOV、近裁和 DPR。 [北](after/V01-north.png) · [东](after/V02-east.png) · [南](after/V03-south.png) · [西](after/V04-west.png) · [顶视](after/V05-top.png) · [低角](after/V06-low.png) · [北面洞口](after/V07-entrances.png) · [塔顶](after/V08-summit.png) · [内部示意](acceptance/focus-内部墓室与廊道（示意）.png)
- **东北地面照。** Jon Bodsworth，作品页标为可用于任意目的并允许修改及再分发。原图 667 × 500，以两处底边尽头和截顶两端估相机，拟合误差 1.7–9.1 px。两条坡线中点的保留误差为 8.7 和 14.5 px。前景墓室遮挡底脚，坡线标点有主观误差。 [东北作品页](https://commons.wikimedia.org/wiki/File:Cheops_pyramid_01.jpg) · [实景](references/northeast-bodsworth.jpg) · [标点](comparison/northeast-points.png) · [网页模型](comparison/northeast-model.png) · [配准参数](comparison/registration.json)
- **北入口及外包石。** Gary Todd，2002-06-07，CC0，缩至 1280 px；Olaf Tausch，2009-04-03，CC BY 3.0，缩至 1280 px。两图核对上下洞口位置及两层斜梁的接缝，原入口上方缺口和外围脱落石仍可见差异。另以 Jon Bodsworth 的底部近照看外包石斜面与底层石。 [Todd 作品页](https://commons.wikimedia.org/wiki/File:Giza_Great_Pyramid_of_Khufu_Old_%26_New_Entrances_(9793895923).jpg) · [Tausch 作品页](https://commons.wikimedia.org/wiki/File:Giseh_02.jpg) · [外包石作品页](https://commons.wikimedia.org/wiki/File:Cheops_pyramid_02.jpg) · [双入口实景](references/north-openings-2002.jpg) · [斜梁实景](references/north-oblique-2009.jpg) · [外包石实景](references/casing-bodsworth.jpg) · [网页近景](comparison/entrances-model.png)
- **东北高空保留照。** 2016-05-18 美国国务院政府作品，沿用研究包缩放。左侧的胡夫塔与右侧卡夫拉塔核对后，可定性看到截顶、两面坡线及顶到边的连续性。雾霾和远距限制对顶面石块和入口的判断。模型照片完全留档，网页运行自建几何和程序材质。 [作品页](https://commons.wikimedia.org/wiki/File:The_Great_Pyramid_of_Giza_as_Seen_From_Secretary_Kerry%27s_Plane_as_He_Travels_From_Vienna_to_Cairo_(26824771360).jpg) · [实景](../research/giza-pyramid/references/holdout-aerial-northeast.jpg) · [网页模型](comparison/aerial-model.png)

## 网页控件与性能

Windows Chrome 158、RTX 3050 Laptop GPU、ANGLE D3D11、1440 × 900、DPR 1。点击至首帧 0.93 s，稳态 33 次／229,836 三角面，阴影更新 64 次／459,668 面，近景 31 次／229,524 面。拖动中位数 6.1 ms、P95 6.3 ms。生产整页未压缩 2,872,268 B，选中新增 0 B。桌面、390 和 320 px 窄屏模拟验证四个导览、滚轮、环绕、平移、双指触控、拆解、三种显示和光照、焦点返回、纹理故障、离开重进。实体手机待测。 [原始记录](acceptance.json)

```powershell
python artifacts/landmarks/capture-batch.py white giza-pyramid
python artifacts/landmarks/capture-batch.py after giza-pyramid
python artifacts/landmarks/giza-pyramid/compare.py
python artifacts/landmarks/pisa-tower/acceptance.py --landmark giza-pyramid --production http://127.0.0.1:4187/night-web/
```
