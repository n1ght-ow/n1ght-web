# 世界建筑 · 模型校准与验收

本地入口 [#landmarks](http://127.0.0.1:3000/#landmarks)。生产构建子路径验收 [night-web/#landmarks](http://127.0.0.1:4187/night-web/#landmarks)。当前分支为 main，工作区保留用于预览。

## 本批交付

- **比萨斜塔**是首栋样板。激光剖面提供沿最大倾斜方向的尺寸，可由保留的多角度照片交叉核对。旧模型入口贴墙、钟室开口错误，近看差异明显。[构件、来源、许可与对照](pisa-tower/README.md)
- **库库尔坎神庙**是第二栋。INAH 确认四向 91 级、九层台基和现存四向顶殿入口，蛇柱有结构光测量。旧模型高处台基遮住阶梯，北檐廊靠暗板模拟进深。[构件、来源、许可与对照](chichen-itza/README.md)

- **悉尼歌剧院**是第三栋。以 1973 年主体为范围，按平面、纵剖和施工论文修正主壳排布、四组百叶、幕墙深度和南阶，并用东侧独立照片复核。[构件、来源、许可与对照](sydney-opera/research.md)

## 26 座地标基线

索引从实际网页的 26 个数据条目与 builder 核对。已有模型共用光照、拆解、白模和线框。尺寸回归测试覆盖全部，实景逐构件验收目前覆盖上面三栋。

- 第 01–08 座其余项目。01 天坛祈年殿，范围是祈年殿与三层祈谷坛。02 埃菲尔铁塔，重点是塔脚、格构与平台。03 泰姬陵，重点是主陵、四座宣礼塔和台基。05 胡夫金字塔为现存外轮廓加内部剖面。06 罗马斗兽场和 07 帕特农神庙按现存遗址核对。08 哈利法塔优先核对退台和立面轴线。
- 第 09–15 座其余项目。09 青瓦台本馆、10 帝国大厦、12 圣家堂、13 伊丽莎白塔、14 吴哥窟、15 佩特拉卡兹尼神殿。吴哥窟的模型范围是中心寺院，卡兹尼是崖面外立面。圣家堂需按档案冻结具体施工日期。
- 第 17–22 座。17 布达拉宫、18 吉隆坡双子塔、19 圣巴西尔大教堂、20 圣索菲亚大教堂、21 新天鹅堡、22 匈牙利国会大厦。逐面需要可对齐的地图或档案照片，复杂屋面需要剖面或扫描校核。
- 第 23–26 座。23 白宫、24 金门大桥、25 巴西利亚大教堂、26 杰内大清真寺。下轮按工程图、外立面与修缮档案的覆盖情况分派。白宫核对历史状态时需锁定年代，杰内大清真寺需注明年度修缮时点。

## 验证

- npm test 为 19 项。建筑与材质补测为 11 项，包含全部 26 座边界检查、比萨逐跨射线检查、库库尔坎逐级踏步及门洞检查。TypeScript 和 Vite 构建通过。Vite 仍提示 vendor-three 大于 500 kB。
- 桌面 1440 × 900、窄屏模拟 390 × 844 和 320 × 700，覆盖鼠标环绕、滚轮与双指缩放、顶视白模、线框、三种光照、结构拆解复位、观察点、Escape、焦点返回、地球和建筑反复切换。也验证了禁用 WebGL 时可以打开建筑介绍。离开展区时渲染器调用释放，反复切换后地球端资源计数稳定。实体移动设备的性能和感受仍待实测。
- 浏览器为 Windows Chrome 158.0.8127.88，NVIDIA GeForce RTX 3050 Laptop GPU，ANGLE D3D11，DPR 1。每个环绕阶段取 120 个浏览器帧间隔。帧时间来自浏览器循环，GPU 执行时间需 GPU 计时查询。Python 静态服务的生产子路径总传输量约 2.83 MB，含公共脚本、地球纹理且服务未压缩。三栋均由 JavaScript 组装，零模型下载请求。
- 浏览器复拍写入姿态、视口、近裁面与当帧 Three.js 统计。运行报告中的稳态绘制不含所有阴影更新帧，固定机位原始记录可另看投影更新帧。

## 浏览器实测

- **比萨斜塔。** 点击到首次提交帧约 2.08 秒。稳态全景 50 次绘制、340,868 三角面。环绕帧间隔中位数 6.1 ms，P95 6.5 ms，120 帧间隔中大于 32 ms 的样本 0 次。最大缩放测试达到距目标约 0.95 模型单位。[原始记录](pisa-tower/acceptance.json)
- **库库尔坎神庙。** 点击到首次提交帧约 1.16 秒。稳态全景 60 次绘制、22,396 三角面。环绕帧间隔中位数 6.1 ms，P95 6.8 ms，120 帧间隔中大于 32 ms 的样本 0 次。最大缩放测试达到距目标约 1.89 模型单位。[原始记录](chichen-itza/acceptance.json)
- **悉尼歌剧院。** 点击到首次提交帧 3.72 秒。稳态全景 135 次绘制、205,804 三角面。环绕帧间隔中位数 6.1 ms，P95 7.0 ms，120 个间隔中大于 32 ms 的样本 0 次。屋面导览点缩到 0.50 单位后仍能环绕，生产预览选中时增加 0 项请求。[原始记录](sydney-opera/acceptance.json)
- 生产子路径额外拦截地球白天纹理，地标索引及建筑仍能打开。连续四次切换上一座与下一座，最终保留一个画布。[异常注入结果](loading-and-switching.json)

## 复现脚本

在项目根运行。Python 脚本使用环境已有的 Playwright 和 Chrome，生产站点继续使用原有 npm 依赖。

```text
npm test
npm run lint
npm run build
npx --yes tsx --test src/components/landmarks/architectureBuilders.test.ts src/components/landmarks/pisaTower.test.ts src/components/landmarks/chichenItza.test.ts src/components/landmarks/sydneyOperaHouse.test.ts src/components/landmarks/pbrMaterialShader.test.ts
python artifacts/landmarks/pisa-tower/capture.py after
python artifacts/landmarks/pisa-tower/capture.py after --landmark chichen-itza
python artifacts/landmarks/pisa-tower/capture.py after --landmark sydney-opera
npx --yes tsx artifacts/landmarks/sydney-opera/qa/stats.ts
python artifacts/landmarks/sydney-opera/qa/compare-current.py
python artifacts/landmarks/pisa-tower/acceptance.py --production http://127.0.0.1:4187/night-web/
python artifacts/landmarks/pisa-tower/acceptance.py --landmark chichen-itza --production http://127.0.0.1:4187/night-web/
python artifacts/landmarks/pisa-tower/acceptance.py --landmark sydney-opera --production http://127.0.0.1:4187/night-web/
```
