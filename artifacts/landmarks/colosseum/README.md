# 罗马斗兽场 · 模型与网页验收

在 [世界建筑](http://127.0.0.1:3000/#landmarks) 选择 06 罗马斗兽场。范围为 2026 年遗址、包括三月开放的南侧环廊铺装。+X 朝东端、−Z 朝北侧外环，三轴每单位 23.99 m，模型轴向沿长短轴。沿用 189 × 156 m、外墙约 48.5 m 的展陈口径，遗址地坪保留高差。其它遗址与道路省略。

## 构件核对

- **c01–c05 外环与层次。** 两级基座承石柱墩，前三层分出柱脚、各式柱头、十一段示意券石、有深度的券洞和檐带。顶层留方窗、壁柱和撑篷托座，移除历史青铜盾饰。凿孔采用深色标记近似，托座数量和现存洞口逐个位置待调查。按主管方剩余 33 拱表达北段；XXIII 至 LIV 是 32 个编号开间，另含无编号主入口。轴号与端部映射仍需正射测绘。V01、V06、V07 能核对四层布局、券石厚度和方窗。 [遗址主管方的 33 拱记录](https://colosseo.it/en/opere/life-in-the-colosseum-in-the-middle-ages-1-domus-and-cryptae/) · [编号与无编号通道](https://penelope.uchicago.edu/Thayer/E/Gazetteer/Places/Europe/Italy/Lazio/Roma/Rome/_Texts/PLATOP%2A/Amphitheatrum_Flavium.html)
- **c06–c10、c12 两端及内环。** 西端 Valadier 的白石拱逐层退进，东端 Stern 保留砖扶壁和填实的石拱。复看帕拉蒂尼图，将南侧恢复为连续二层及局部三层低残墙，取消原来完整的三层环。80 轴网用于残存放射墙、分段看台和出入口示意，1830 年代及后修座阶与确切断墙位置还需竣工图或扫描。V02–V05、V08 可绕到背面看外环端部、残墙层次、东侧座阶与入场券。 [南侧考古与新铺装](https://colosseo.it/en/southern-ambulatories/)
- **c11、c13 竞技场。** 地下以中央主道和两侧 7＋7 廊道替换旧四道同心墙，保留东端局部木台。廊道端头与跨间墙按现有图文取近似，升降、排水及维修分期需要更细图纸。另以浅色洞石、梯级和两列柱脚低块表现 2026 南侧现代步道，铭字、坡道与地面残柱相接的逐件可验范围仍待铺装放线图。 [地下层记录](https://colosseo.it/en/marvels/the-underground-levels-of-the-colosseum/) · [2026 设计说明](https://colosseo.it/sito/wp-content/uploads/2026/03/SCHEDA-TECNICA-STEFANO-BOERI-INTERIORS-ENGLISH.pdf)

## 复拍、实景与许可

- [改造前](before/cameras.json)／[白模](white/cameras.json)／[改造后](after/cameras.json)以同一坐标与相机保存 10 个位置、FOV、近裁和 DPR。 [北](after/V01-north.png) · [南](after/V02-south.png) · [东](after/V03-east.png) · [西](after/V04-west.png) · [俯视](after/V05-top.png) · [低角](after/V06-low.png) · [顶层](after/V07-attic.png) · [看台](after/V08-cavea.png) · [地下](after/V09-hypogeum.png)
- **西北斜照。** Photo by DAVID ILIFF，2007-04-30，CC BY-SA 3.0，原始照片为 4 × 4 拼接，保存 1280 px 缩略图。以 Valadier 端的四处估计边点拟合针孔相机，误差约 10–65 px，两个保留点为 6 和 65 px，1000 × 587 图幅。估计机位达到最低相机约束，西端台基和顶层外缘仍明显错位。只通过支撑形式、三层券跨度层级的定性核对，**西端轮廓未通过定量配准**。需要带完整两端和台基的非拼接较远机位或现状正射立面。 [作品页](https://commons.wikimedia.org/wiki/File:Colosseum_in_Rome,_Italy_-_April_2007.jpg) · [许可](https://creativecommons.org/licenses/by-sa/3.0/) · [实景](references/northwest-iliff.jpg) · [标点](comparison/northwest-points.png) · [模型](comparison/northwest-model.png) · [配准数据](comparison/registration.json)
- **Stern 近角和帕拉蒂尼保留照。** Paolo Villa，2023，CC BY 4.0，缩至 960 px 宽，核对砖侧墙及相邻填券。Daderot，2019-04-07，CC0，沿用研究包。后者确认南面二层连续及部分三层残墙，树与凯旋门遮挡下部，早于 2026 铺装。它曾用于修正南面高度，修正后的对照为定性检查。新铺装用主管方工程记录核对，官网图仅链接。 [Stern 实景](references/stern-villa-2023.jpg) · [Stern 作品页](https://commons.wikimedia.org/wiki/File:10_2023_Colosseum_(Sperone_di_Raffaele_Stern),_Piazza_del_Colosseo,_Celio,_Municipio_Roma_I,_Rome,_Roma_Capitale,_Lazio,_00184,_Italy_-_Photo_Paolo_Villa_FO232135.jpg) · [Stern 模型](comparison/stern-model.png) · [保留照实景](../research/colosseum/references/holdout-palatine-southwest.jpg) · [作品页](https://commons.wikimedia.org/wiki/File:Colosseum_from_the_Palatine_Hill_-_Rome,_Italy_-_DSC01449.jpg) · [模型](comparison/palatine-model.png)
- 标点图沿用原始许可，网页只运行自建几何与程序材质。

## 网页控件与性能

Windows Chrome 158、RTX 3050 Laptop GPU、ANGLE D3D11，1440 × 900、DPR 1。点击到首帧 0.90 s，稳态 53 次／156,684 三角面，阴影更新帧 101 次／309,800 面，近景 48 次／155,660 面。拖动环绕帧间隔中位数 6.0 ms、P95 6.5 ms。生产整站未压缩 2,877,391 B，选中新增 0 B。桌面和 390、320 px 模拟通过四导览、环绕、缩放、平移、触控、显示与光照、拆解复位、键盘、焦点返回、故障和重进。实体手机待测。 [原始结果](acceptance.json)

```powershell
python artifacts/landmarks/capture-batch.py white colosseum
python artifacts/landmarks/capture-batch.py after colosseum
python artifacts/landmarks/colosseum/compare.py
python artifacts/landmarks/pisa-tower/acceptance.py --landmark colosseum --production http://127.0.0.1:4187/night-web/
```
