# World Landmarks 独立建筑子模块

本目录包含世界建筑三维展区的全部运行时、馆藏数据、46 栋程序化建筑、121 套单元测试、Blender/glTF 适配器以及独立子应用入口。本模块**零反向依赖主站 `src/`**，既可嵌入 `night-web` 的 `#landmarks` 路由，也可通过 `/landmarks/` 独立打开。

## 目录结构

```text
landmarks/
  index.html                  # 独立子应用入口（/landmarks/）
  src/
    index.ts                  # 对外统一导出 API
    main.tsx                  # 独立入口挂载
    styles.css                # 独立入口样式
    LandmarksApp.tsx          # 解耦后的展馆 UI（通过 props 适配宿主）
    data/landmarks.ts         # 馆藏元数据与大陆轮廓
    utils/globeMath.ts        # 地球投影、筛选与索引工具
    engine/
      types.ts                # BuiltArchitecture / ModelSource 核心契约
      context.ts              # ArchitectureBuilderContext（零建筑反向依赖）
      pbrMaterialShader.ts    # 程序化 PBR 材质着色器
      architecturalGeometry.ts # 共享几何建造辅助函数
      earthBuilder.ts         # 三维地球与贴图加载
      gltfAdapter.ts          # Blender / glTF → BuiltArchitecture 适配器
      LandmarksCanvas3D.tsx   # 异步加载与防竞态 Three.js 画布
    registry/
      registry.ts             # 46 栋按需 dynamic import 注册表 + 外部扩展 API
    buildings/
      architectureBuilders.ts # 仅限 Node 测试与 CLI matrix 使用的同步桥接层
      *.ts / *.test.ts        # 46 栋程序化建筑与测试
```

> **重要约束**：浏览器运行时代码（`LandmarksApp.tsx`、`LandmarksCanvas3D.tsx`、`registry.ts`）严禁导入 `buildings/architectureBuilders.ts`，否则会破坏 Vite 按建筑拆包。

## 新增程序化建筑

1. 在 `landmarks/src/buildings/<newBuilding>.ts` 实现 `build<Name>(ctx: ArchitectureBuilderContext)`。
2. 在 `landmarks/src/data/landmarks.ts` 追加对应 `LandmarkItem` 与 `LandmarkId`。
3. 在 `landmarks/src/registry/registry.ts` 注册 `() => import('../buildings/<newBuilding>')`。
4. 在 `landmarks/src/buildings/architectureBuilders.ts` 的 `switch` 中补上同名分支（供 Node 测试和 `landmarks:diagnose` 使用）。

## 接入未来 Blender / AI 导出 `.glb` 模型

通过 `registerExternalLandmark(item, { kind: 'glb', url })` 或在 `LandmarkItem.model` 中声明 `{ kind: 'glb', url }` 即可入馆，甚至可用相同 `id` 覆盖内置程序化建筑。

为了让 `gltfAdapter.ts` 自动接管全部交互特性，导出 `.glb` 时请勾选 **Custom Properties**：

- **接地与尺度**：推荐模型底部中心在原点 `Z=0`（导出 glTF 自动转为 `Y=0`）；适配器默认 `groundToZero: true`，也可传 `normalizeHeight` 自动归一化高度。
- **结构拆解（Explode）**：
  - 优先读取节点 `userData.explodeVec: [x, y, z]`；
  - 其次读取 `userData.layer`: `'foundation' | 'structure' | 'facade' | 'crown'`；
  - 再次按节点或其父级名称前缀识别（`foundation_`、`structure_`、`facade_`、`crown_`）；
  - 未标记时按包围盒相对高度兜底分层。
- **实体 / 白模 / 线框三模式**：
  - 在材质或网格上设置 `userData.maquetteRole`: `'primary' | 'accent' | 'dark' | 'recess' | 'glazing'`（可选 `wireRole: 'primary' | 'accent'`）；
  - 未设置时按材质名/金属度/透明度启发式识别。
- **夜景自发光（Night Glow）**：
  - 材质上设 `userData.nightGlow: true` 或 `{ color?, dayIntensity?, nightIntensity? }`；
  - 任意带非黑色 `emissive` 的 `MeshStandardMaterial` 也会自动接入日/昏/夜插值。
- **热点锚点**：
  - 在 Blender 中放置 **Empty（空物体）**，命名为 `hotspot_<id>` 或设置自定义属性 `hotspotId`，适配器会把归一化后的局部坐标写入 `built.extractedHotspots`。
