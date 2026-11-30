# 世界建筑资料包字段规范

本目录为 `#landmarks` 后续建模使用的证据包。调研日期统一记为 `2026-11-30`。

## 目录

每个地标目录使用 `src/data/landmarks.ts` 的 `landmark-id`，至少包含：

```text
<landmark-id>/
  README.md
  components.csv
  sources.csv
  views.csv
  references/
    metadata.json
    holdout-<slug>.<jpg|png|webp>
```

`references/` 只保存事实核验和本地验收需要的独立 holdout 照片。其余图片、图纸和档案保留原始链接，不批量复制进仓库。

## README.md

必须依次说明：

1. 建筑名称、网页编号、目标年代/状态、资料截点。
2. 模型范围：包含和排除的单体、建筑群、室内、遗址与环境。
3. 局部坐标系建议：正面方向、入口方向、竖向零点；如沿用现有 builder，要写清现有方位。
4. 尺度锚点表：指标、原值、原始单位、测量口径、证据、状态、备注。
5. 构件判读摘要：只写会影响体量、剪影、遮挡、视差或近景辨识的事实。
6. 与当前 builder 的差异：能从 `src/components/landmarks/` 或网页确认时写具体位置；否则写“待比对”。
7. 资料缺口：具体到缺失的立面、节点、图纸、年代或照片，不写泛泛的“资料不足”。
8. 独立验收照：指向 `views.csv` 的 `holdout-*` 行和本地文件，说明它核对的是背面、屋顶还是转角，以及为何不等于主要拟合参考。
9. 建模就绪度：`A 白模校准`、`B 主体与关键立面`、`C 仅体量/轮廓`、`D 证据不足`。可同时注明“可支持节点近景”或“仅定性”。

## components.csv

UTF-8 CSV。一行一个可核验构件组，不把整座建筑写成一行。表头固定为：

```csv
component_id,category,element,location,count,arrangement,joints,dimensions,scale_evidence,evidence_ids,evidence_locator,target_period,verification_views,count_status,size_status,material_status,current_model_difference,notes
```

- `component_id`：`<landmark-id>-c01` 递增。
- `category`：`site|foundation|structure|facade|opening|roof|stair|ornament|crown|bridge_span|campus` 之一。
- `count`：写阿拉伯数字、范围或“未确认”；不要只写“多”。
- `arrangement`：逐面、逐层、轴线、重复节奏及不对称。
- `joints`：与相邻构件的接合、前后层次、退进和收边。
- `dimensions`：原值 + 单位；高度口径必须写“含/不含基座、尖顶、十字架”等。
- `scale_evidence`：总平面、测绘图号、照片比例或推算方法；照片估算写参考物、区间和透视误差。
- `evidence_ids`：对应 `sources.csv` 的编号，多个用 `;` 分隔。
- `verification_views`：对应 `views.csv` 的编号。
- `count_status`、`size_status`、`material_status`：各自独立填 `已证实|估算|未确认`。
- `current_model_difference`：可确认时写缺件、错位、简化；不可确认写“待比对”。

数量与尺寸冲突要在 `notes` 列出不同读数、年代和暂采理由。

## sources.csv

表头固定为：

```csv
source_id,title,institution_author,url,published_date,accessed_date,page_figure,source_type,view_level,proves,license,license_url,reuse_notes
```

- `source_id`：`S01` 递增。
- `source_type`：优先使用 `业主|建筑师|工程机构|遗产管理方|档案馆|测绘团队|学术论文|官方图集|实景照片|百科资料`；也可使用 `学术机构|学术图集|官方评估|行业机构|政府文件|新闻` 等更具体的补充类型。
- `view_level`：`原页全文|原页图版|原页摘要|检索摘要|链接失效`。
- `proves`：只写该来源直接支持的构件、尺度或年代判断。
- 许可不清时 `license` 写 `未确认`，`reuse_notes` 写“仅记录官方来源，不随网页分发”。
- 实景照片必须写作者、作品页、拍摄日期（能确认时）和许可；不得把机构网站的低分辨率展示图当作可再分发资产。

## views.csv

表头固定为：

```csv
view_id,role,direction,date_or_period,viewpoint_height,occlusion,url,author,license,checks,limits,is_holdout,local_file
```

- `role`：`建议复拍|现有证据|独立验收`。
- `direction`：以建筑正面为基准写 `正面|左侧|右侧|背面|四向立面|俯视|低角|檐底|入口|节点`。
- `date_or_period`：精确日期、年代或“现状，日期未标”。
- `viewpoint_height`：地面、屋顶、无人机、对岸等；未知写“未标”。
- `checks`：该视角能核对的数量、相对位置或轮廓。
- `limits`：遮挡、透视畸变、维修状态、临时设施等不能证明的内容。
- 每栋至少 6 个建议复拍机位，覆盖代表性正面或斜视、侧面、背面、俯视、低角和一个关键节点。
- 每栋必须有一行 `is_holdout=是`，且不同时充当主要拟合参考。对应照片保存为 `references/holdout-*`。

## references/metadata.json

只记录本地 holdout 文件：

```json
{
  "landmark": "<id>",
  "captured": "YYYY-MM-DD 或年代范围",
  "creator": "...",
  "sourcePage": "...",
  "originalFile": "...",
  "license": "...",
  "licenseUrl": "...",
  "attribution": "...",
  "modifications": "仅缩放/转码，未裁切；或写明裁切",
  "checks": "背面/屋顶/转角",
  "limitations": "..."
}
```

## 核验底线

- 不虚构页码、图号、尺寸、拍摄方向或作者。
- 检索摘要不能标为“原页全文”；付费墙、登录墙和失效链接如实标记。
- 旧照片、施工图、设计图和现状照片只有在目标年代一致时才能用于同一模型。
- 资料互相冲突时保留读数、年代与口径，写明暂采值和理由。
- 构件计数要逐面逐层核对重复节奏，并记录堵窗、缺件、替换和不对称。
- 网页当前 builder 的证据差异只写能从代码、组件数据或运行页面直接确认的内容。
