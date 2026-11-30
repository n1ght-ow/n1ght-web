# 吴哥窟中心寺院 · 模型与网页验收

在 [世界建筑](http://127.0.0.1:3000/#landmarks) 选择吴哥窟。范围为 2010 年代至 2024 年可辨认的中心寺院石构，含三层围廊、五塔、西侧两藏经阁和短段西引道。省略第四围廊、完整护城河、池景、地下圣室、2024 东南游览扶梯与之后东北修缮的脚手架。坐标以 Bakan 中央塔为原点，+Z 西、+X 南，三轴 29.70 m／单位。 [主管方东南游览梯记录](https://apsaraauthority.gov.kh/2024/11/27/unveils-new-stairs-to-angkor-wats-bakan-tower/) · [Bakan 东北修缮记录](https://apsaraauthority.gov.kh/2025/07/10/restoration-project-for-the-northeast-corner-of-angkor-wats-bakan-tower/)

## 构件核对

- **c01、c02、c04、c13。** V01–V05、V10 查 215 × 187 m 外廊、15 m 西引道和石栏。相对 Bakan 轴线，外廊向西偏约 15.5 m，第二廊向西偏约 6 m，由报告 Fig. 3 按外廊宽重读，受图版线宽影响，估算误差约 ±3 m。外廊四角为亭，东、西各五道楼梯，南、北各三道，按 Falser 的围廊层口径建模，图版最外侧平台的每面三道阶属另一层。西门和东西侧门设门槛与洞深，轴位、那伽残损和端头仍为概形。 [原总平面、剖面与西立面](https://publ.icomos.org/publicomos/jlbSai?base=technica&file=1886.pdf&html=Bur&path=Falser_2020_AngkorWat_ToCs+Introduction.pdf) · [INDELEC Fig. 3 与 Table I](https://liricampus.com/wp-content/uploads/2024/03/Angkor-Vat-Temple-Lightning-Protection-FINAL.pdf)
- **c03、c05、c12。** 第三廊为内实墙、外方柱、主叠涩石拱和附加半拱，东西面柱列按北 20／南 18 表达。内壁 2 m 浮雕带保留厚度、底线和收边。第二廊 115 × 100 m，四角 30 m 截塔，外实墙、向院内开石棂窗。V03、V08 可看柱脚、窗台、石棂和拱底。未刻画叙事浮雕人物，逐窗石棂数、柱间距与缺石需各段正射图或授权扫描。 [柱数与平面尺寸原论文](https://static1.squarespace.com/static/5a692c9d0abd04c6c4e144ba/t/68711deee35010470d4112f7/1752243912491/Fletcher%2Band%2BEvans%2C%2BAngkor%2BWat%2BAn%2BIntroduction)
- **c06–c09。** Bakan 采用图版的 60 × 60 m 围廊尺度，暂取约 49 m 角塔轴距。另一篇写 75 × 75 m 五塔组，目前按 INDELEC Fig. 3 与 Glaize 的 60 m 台地核验，未采用 75 m 作角塔轴距。用相对外平台 +3.2／+9.2／+20.2 m 三层地坪，第三层增高 11 m，塔顶采用同一外部基准 65／51 m。Glaize 以西引道为基准测到主塔 62 m，地坪口径有差异。Falser 的八梯在平面上对应角位，另有四道轴梯，西轴约 50°，其余约 70°，模型踏面数为估算。V05、V06、V07 可查五塔轴位及台阶与台基交接，V08a 查内廊窗棂，V09 查南侧开放洞口和其余三处封门。围廊线脚避开梯位，十二道梯的 348 个露出踏面测点通过。逐级石材、封门佛像及塔身蚀损需测绘。 [Glaize 实地记录，p. 64–65](https://cisark.mcfa.gov.kh/Documentation/Glaize_M.%2C%20Guide%20%28trad.%20anglaise%29.pdf)
- **c10、c11。** 两座约 18.5 m 藏经阁沿西引道对置，十字回廊保留四处开天院落、门和分段拱盖。现存佛像、缺损轮廓和修补位置待核，省略旧陈设。V02、V05 可查院落和回廊连接。 [Falser Fig. Intro.9、p. 15](https://publ.icomos.org/publicomos/jlbSai?base=technica&file=1886.pdf&html=Bur&path=Falser_2020_AngkorWat_ToCs+Introduction.pdf)

## 复拍、实景与许可

- [改前](before/cameras.json)／[白模](white/cameras.json)／[改后](after/cameras.json) 保存相机位置、目标、FOV、近裁和 DPR。实物重标后三个近景迁到相应开间，正反全景调整目标高度。 [西](after/V01-west.png) · [南](after/V03-south.png) · [东](after/V04-east.png) · [东北高位](after/V05-high.png) · [低角](after/V06-low.png) · [陡梯](after/V07-bakan-stair.png) · [回廊](after/V08-south-gallery.png) · [Bakan 窗](after/V08a-bakan-vault.png) · [塔脚](after/V09-doors-and-tower.png)
- **西引道。** HistoryHype，2026-05-14，CC BY-SA 4.0，缩至 1280 × 960。三座塔顶部和中央门两点的拟合残差 6.8–15.2 px；两处有树遮挡的侧门候选点约 156–184 px。**西侧门逐跨位置未通过定量**。西引道靠近岸侧地形、侧门识别和实际林木遮挡限制配准。需要无遮挡的西立面正投影与侧门实测。 [作品](https://commons.wikimedia.org/wiki/File:Angkor_Wat_from_Bridge.jpg) · [实景](references/west-2026.jpg) · [标点](comparison/west-points.png) · [模型](comparison/west-model.png)
- **独立南侧航拍。** Steve Jurvetson，2007-12-25，CC BY 2.0，沿用研究包，中心裁块 355 × 172 放大三倍。四角亭拟合 5.8–9.2 原幅 px，保留的三塔顶约 6.7–16.1 px，南门约 20.9 px，横向机位采用已达到焦距约束边界的近似。核对三层非同心、入口轴线与五塔主从，**南门位置与角塔高度微差待证实**。 [作品](https://commons.wikimedia.org/wiki/File:Angkor_Wat_aerial_view.jpg) · [实景](../research/angkor-wat/references/holdout-angkor-wat.jpg) · [标点](comparison/aerial-points.png) · [模型](comparison/aerial-model.png) · [配准数据](comparison/registration.json)
- **Bakan 廊内。** LBM1948，2014-12-09，CC BY-SA 4.0，缩至 1280 px，定性检查石棂、窗台、洞口视差和拱底。两份 CC BY-SA 图片及衍生标点沿用相同许可。网页只用自建几何及程序材质。 [作品](https://commons.wikimedia.org/wiki/File:Angkor_Wat,_Bakan_04.jpg) · [许可](https://creativecommons.org/licenses/by-sa/4.0/) · [实景](references/bakan-vault-2014.jpg) · [模型](comparison/bakan-vault-model.png)

## 网页控件与性能

Windows Chrome 158、RTX 3050 Laptop GPU、ANGLE D3D11，1440 × 900、DPR 1。点击到首帧 0.79 s，稳态 63 次／359,960 三角面，阴影更新帧 124 次／719,916 面，近景 51 次／346,452 面。拖动环绕帧间隔中位数 6.1 ms、P95 6.5 ms。生产整站未压缩 2,893,431 B，选中新增 0 B。桌面及 390、320 px 模拟通过环绕、近距滚轮、平移、顶视、三模式、三光照、三个观察点、拆解复位、双指、键盘焦点、故障与重进。 [原始结果](acceptance.json)

```powershell
python artifacts/landmarks/capture-batch.py white angkor-wat
python artifacts/landmarks/capture-batch.py after angkor-wat
python artifacts/landmarks/angkor-wat/compare.py
python artifacts/landmarks/pisa-tower/acceptance.py --landmark angkor-wat --production http://127.0.0.1:4187/night-web/
```
