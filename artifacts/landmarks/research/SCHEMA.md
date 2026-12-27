# 世界建筑资料字段

每栋使用与 `src/data/landmarks.ts` 一致的地标 ID。旧研究卡片包含 `README.md`、`components.csv`、`sources.csv` 和 `views.csv`。缺少旧卡片时，按[逐栋核验说明](VERIFICATION-20261223-BRIEF.md)使用当期补充资料并记录缺口。CSV 为 UTF-8。来源和视角 ID 在单栋内使用，构件 ID 包含地标 ID。

## 建筑卡片

依次记录年代与范围、关键尺度与构造、优先来源、实景视角、待核实。尺寸注明起算面、终点及是否包括基座、屋顶、十字、塔尖或后期加建。读数冲突时同时保留各来源口径与采用理由。原建、设计、修复和现状分别注明年代。

## 构件

一行对应一组可核验构件。

```csv
component_id,category,element,location,count,arrangement,joints,dimensions,scale_evidence,evidence_ids,evidence_locator,target_period,count_status,size_status,material_status,notes
```

- `count` 是实物数量、数量范围或未确认。说明重复构件的分面、分层和端部变体。
- `arrangement` 和 `joints` 记录构件的位置、前后层次、进深、连接和边缘做法。
- `evidence_ids` 用分号连接同目录 `sources.csv` 的 ID。`evidence_locator` 标页码、图号或可确认的文本位置。
- 数量、尺寸、材料分别使用 `已证实`、`估算` 或 `未确认`。照片估算保留角度、遮挡、参照物或误差范围。精度适用于该字段及其标注口径。

## 来源

```csv
source_id,title,institution_author,url,published_date,accessed_date,page_figure,source_type,view_level,proves,license,license_url,reuse_notes
```

`view_level` 区分 `原页全文`、`原页图版`、`原页摘要`、`检索摘要` 和 `链接失效`。末项含上次访问未成功的入口，具体原因见 `reuse_notes`。按 `proves` 的限定使用来源。作品许可未确认时只链接原页。即使有公开图件，也需逐件查看署名、改编和再分发条款。

每条主张选定直接支持该字段的原页全文或图版，主链接须与所引编号对应。摘要、失效链接和无法核对的定位只作检索线索。补充资料沿用编号时记录复读日期，网址变动须说明跳转或更换原因。来源有冲突时保留各自年代、起算面、单位和采用理由。新证据另建轮次，不改写历史核验。详见[建模与验收](../matrix/WORKFLOW.md)。

## 实景及图件

```csv
view_id,role,direction,date_or_period,viewpoint_height,occlusion,url,author,license,license_url,checks,limits
```

`role` 为 `实景参考`、`独立实景` 或 `档案图件`。独立实景选自另一方向或另一时间，注明其可用范围。引用原始的作品页或档案地址。照片、相机参数、配准图、复拍计划和浏览器结果在本地验收档案中。
