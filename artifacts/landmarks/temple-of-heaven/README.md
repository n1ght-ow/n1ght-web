# 天坛祈年殿 · 模型与网页验收

在 [世界建筑](http://127.0.0.1:3000/#landmarks) 选择 01 天坛祈年殿。范围是 1896 年重建竣工后、经 1935 与 1971 等次修缮的现存祈谷坛和祈年殿。省略祈年门、配殿、皇乾殿、陈设和游览设施。+Z 向南、+X 向东，Y=0 为坛下地坪。原横向尺度保留为每单位 8.716 m，竖向与横向统一。

## 已核对与待核对构件

- **c01–c03 三级圆坛、栏板和陛阶。** 采用园方同页列出的 31.6 m 殿身、5.2 m 坛基及 36.8 m 通高，三层直径对应 90.3／79.3／68.2 m。另有北京市公园管理中心另一页的 38 m／6 m、申遗档案的 38.2 m／约 90 m 台宽，以及早期研究资料的 5.6 m 台高。选择同页的一套完整口径，保持与上下层一致。中轴线说明与文物资料记载每层八出陛，南北各三、东西各一，每处九级。网页台阶分件与 216 个台阶中心射线点验通过。南北中路有丹陛，望柱、地栿、栏板留孔与各层出水分件。各陛方位暂按八等分，角度、望柱逐根数、栏板浮雕、云凤龙纹与丹陛石雕待现场测绘。 [园方尺寸与栏饰](https://gygl.beijing.gov.cn/mlgy/mlgy_gyjg01/201912/t20191211_1048233.html) · [八出陛](https://wwj.beijing.gov.cn/bjww/resource/cms/article/bjww_362762/10861809/2020090816561436486.pdf) · [每处九级](https://oss-cn-beijing.aliyuncs.com/ata-ers/usp/ueditor%2Fuploadfile%2F20191028%2F204753704379.pdf) · [申遗资料](https://whc.unesco.org/uploads/nominations/881.pdf)
- **c04–c08 柱网、梁枋和隔扇。** 4＋12＋12 组木柱单独分件，四根龙井柱按园方 19.2 m 高、1.2 m 直径校正，以朱漆代替旧模型金色柱体。南侧三组隔扇留洞，近景可读石门槛、群板、木框、棂格、门后柱础和三层天花的大体关系。四扇分组及其余开闭情况、木榫、龙凤藻井装饰和逐片棂格待核，参观门的打开状态是展示选用的近似。 [园方木作说明](https://gygl.beijing.gov.cn/mlgy/mlgy_gyjg01/201912/t20191211_1048233.html)
- **c09–c12 屋面、斗拱、匾额与宝顶。** 下檐直径用 32.72 m，三重檐由中轴照片校验，分开釉面瓦垄、瓦当滴水、红色檐板、出跳木件和凸出的匾框。蓝底金字在浏览器本地生成，文字沿竖向。宝顶分蓝釉收口、金色莲座、细颈和上部铜宝珠。V07、V09 与保留照能对照构件层序。现有三跳斗拱代表分件和退进关系，实际榫卯、瓦件数、九龙匾边与和玺彩画逐笔纹样待分件档案。 [北京市文物局图 18–20](https://wwj.beijing.gov.cn/bjww/resource/cms/article/362762/515628/2018052316192538218.pdf)

## 复拍、实景与授权

- [改造前](before/cameras.json)／[白模](white/cameras.json)／[改造后](after/cameras.json)保留九个机位、FOV、DPR 和近裁。近景 V07、V08、V09 随入口及屋檐标高迁移，其他相机坐标沿用。 [南](after/V01-south.png) · [东](after/V03-east.png) · [北](after/V04-north.png) · [顶视](after/V05-top.png) · [台阶低角](after/V06-altar.png) · [檐下](after/V07-eave.png) · [入口](after/V08-entry.png) · [宝顶](after/V09-finial.png)
- **正面配准。** Daniel Case，2014-03-31，CC BY-SA 3.0，缩略至 1280 px。用坛底横向极值、正阶脚、宝顶与下檐六点拟合，误差 0.3–9.9 px。中上檐与匾中心的五个保留点误差 1.1–7.1 px，880 × 567 图幅。模型不估镜头畸变，柱廊的正背分间和坛基径向轴角需其它照片。 [作品页](https://commons.wikimedia.org/wiki/File:Hall_of_Prayer_for_Good_Harvest_full_exterior_view.jpg) · [许可](https://creativecommons.org/licenses/by-sa/3.0/) · [实景](references/south-2014.jpg) · [标点](comparison/south-points.png) · [模型](comparison/south-model.png)
- **侧斜与独立檐底。** xiquinhosilva，2013-04-27，CC BY 2.0，缩至 1280 px，交叉核对斜阶、朵云台裙与檐口比例。Caitriana Nicholson，2008-10-02，CC BY-SA 2.0，使用研究包保留图，核对宝珠、蓝釉瓦端、金边竖匾、斗拱退进和彩带的次序。后者的近裁与仰角只适合定性判断，彩画和龙纹细节仍有可见差异。 [斜视作品页](https://commons.wikimedia.org/wiki/File:Temple_of_Heaven_-_Hall_of_Prayer_for_Good_Harvests.jpg) · [斜视实景](references/southeast-2013.jpg) · [檐底作品页](https://commons.wikimedia.org/wiki/File:Roof_detail_(2916126989).jpg) · [檐底实景](../research/temple-of-heaven/references/holdout-roof-detail.jpg) · [檐底模型](comparison/holdout-model.png)
- 运行资产为自建网格和程序材质，照片留在验收档案。标点派生图沿用 CC BY-SA 3.0。 [配准参数](comparison/registration.json)

## 网页控件与性能

Windows Chrome 158、RTX 3050 Laptop GPU、ANGLE D3D11。桌面 1440 × 900、DPR 1，点击到首次帧提交 1.46 s。稳态 119 次／148,226 三角面，阴影更新最多 233 次／263,136 面，近景 62 次／113,748 面。120 帧拖动的中位数 6.1 ms、P95 6.5 ms。近裁 0.010，滚轮距观察目标 0.13 单位。生产子路径全站未压缩传输 2,863,545 B，进入地标新增 0 B。 [原始验收](acceptance.json)

桌面、390 × 844 与 320 × 700 模拟通过环绕、平移、缩放、双指触控、四个观察点、三种显示和光照、拆解及复位、键盘与焦点返回。地球纹理加载故障与多次重入通过。实体手机待测。 [最大可用缩放](acceptance/max-zoom-orbit.png) · [390 px](acceptance/mobile-390.png) · [320 px](acceptance/mobile-320.png)

```powershell
python artifacts/landmarks/capture-batch.py white temple-of-heaven
python artifacts/landmarks/capture-batch.py after temple-of-heaven
python artifacts/landmarks/temple-of-heaven/compare.py
python artifacts/landmarks/pisa-tower/acceptance.py --landmark temple-of-heaven --production http://127.0.0.1:4187/night-web/
```
