# 世界建筑 · 资料与复验

展区使用 [开发预览](http://127.0.0.1:3000/#landmarks)。本地生产子路径的复验地址为 [night-web/#landmarks](http://127.0.0.1:4187/night-web/#landmarks)。

- [建筑现实资料](research/README.md)保留年代、尺寸、构件、实景来源和许可。
- 截图、相机参数、实景下载件、浏览器测量及验收结论留在生成它们的本地工作区。已有档案的本地索引为本目录的 `QA-LOCAL.md`。
- 复拍工具仍在仓库。运行 `python artifacts/landmarks/capture-batch.py -h` 查看固定机位，运行 `python artifacts/landmarks/pisa-tower/acceptance.py -h` 查看真实控件复验。对照脚本需要在对应目录准备其引用的实景图。

## 整体复验

项目根目录运行以下命令。浏览器脚本使用本机 Chrome 和 Python Playwright。生产预览须以 Vite 构建的 `dist/` 提供 `/night-web/` 子路径。

```text
npm test
npm run lint
npm run build
npx --yes tsx --test src/components/landmarks/*.test.ts
python artifacts/landmarks/verify-catalogue.py --production http://127.0.0.1:4187/night-web/
```

`verify-catalogue.py` 检查研究目录与地标 ID、构件引用、来源网址格式和本地证据的 Git 边界。在桌面、390 px 和 320 px 的生产页面逐栋从地球索引进入，等待 WebGL 绘制并检查溢出，桌面同时切换三种显示模式。使用 `--research-only` 可单独核对资料。运行报告写入本目录下忽略的 `local/catalogue-verification.json`。细节交互和性能复测使用单栋脚本的 `--output` 写到新的本地目录。
