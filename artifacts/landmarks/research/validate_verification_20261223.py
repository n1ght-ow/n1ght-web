#!/usr/bin/env python3
"""Check the dated evidence independently of model changes. Never rewrite past decisions."""
from __future__ import annotations

import csv
import argparse
import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
RESEARCH = Path(__file__).resolve().parent
TAG = "20261223"
STATUSES = {"已证实", "估算", "未确认"}
RELATIONS = {"一致", "修正", "补齐", "保留未知", "冲突", "新增"}
METRICS = {"位置", "尺寸", "数量", "排列", "接合", "材料", "范围"}
VIEW_LEVELS = {"原页全文", "原页图版", "原页摘要", "检索摘要", "链接失效"}
DIRECT = {"原页全文", "原页图版"}
SOURCE_FIELDS = [
    "source_id", "title", "institution_author", "url", "published_date",
    "accessed_date", "page_figure", "source_type", "view_level", "proves",
    "license", "license_url", "reuse_notes",
]
CLAIM_FIELDS = [
    "landmark_id", "component_id", "element", "metric", "claim_value",
    "unit_and_reference", "status", "relation_to_existing", "evidence_ids",
    "evidence_locator", "source_url", "notes",
]


def landmark_ids() -> list[str]:
    source = (ROOT / "src/data/landmarks.ts").read_text(encoding="utf-8")
    block = re.search(r"export type LandmarkId\s*=([\s\S]*?);", source).group(1)
    return re.findall(r"'([a-z0-9-]+)'", block)


def read_csv(path: Path, expected: list[str], errors: list[str]) -> list[dict[str, str]]:
    try:
        with path.open(encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            if reader.fieldnames != expected:
                errors.append(f"{path.relative_to(RESEARCH)}: header {reader.fieldnames}")
                return []
            rows = list(reader)
    except (OSError, UnicodeError, csv.Error) as exc:
        errors.append(f"{path.relative_to(RESEARCH)}: {exc}")
        return []
    for i, row in enumerate(rows, 2):
        if None in row or any(value is None for value in row.values()):
            errors.append(f"{path.relative_to(RESEARCH)}:{i}: wrong column count")
    return rows


def load_ledger(lid, errors):
    base = RESEARCH / lid
    old = base / 'sources.csv'
    sources = read_csv(old, SOURCE_FIELDS, errors) if old.is_file() else []
    additions = read_csv(base / f'sources-{TAG}.csv', SOURCE_FIELDS, errors)
    claims = read_csv(base / f'verification-{TAG}.csv', CLAIM_FIELDS, errors)
    by_id = {s['source_id'].strip(): s for s in sources}
    for s in additions:
        by_id[s['source_id'].strip()] = s
    ledger = {}
    for number, row in enumerate(claims, 2):
        refs = [item.strip() for item in row['evidence_ids'].split(';') if item.strip()]
        linked = [by_id[id_] for id_ in refs if id_ in by_id]
        direct = [s['source_id'] for s in linked if s['view_level'] in DIRECT]
        issues = []
        if row['status'] == '已证实' and not direct:
            issues.append('仅有摘要或失效来源')
        if row['source_url'].strip() and row['source_url'].strip() not in {s['url'].strip() for s in linked}:
            issues.append('链接与所引编号不符')
        if row['status'] == '已证实' and row['source_url'].strip() not in {s['url'].strip() for s in linked if s['view_level'] in DIRECT}:
            issues.append('主链接未直读')
        if not row['unit_and_reference'].strip():
            issues.append('缺单位或测量基准')
        if row['relation_to_existing'] == '冲突' or row['status'] == '未确认':
            issues.append('待裁定' if row['relation_to_existing'] == '冲突' else '未确认')
        if row['status'] == '估算':
            issues.append('仅限估算')
        if any(s['view_level'] not in DIRECT for s in linked):
            issues.append('含弱来源')
        payload = json.dumps([row, linked], sort_keys=True, ensure_ascii=False).encode()
        key = f'{lid}:{number}'
        ledger[key] = {**row, 'fingerprint': hashlib.sha256(payload).hexdigest(), 'direct': direct, 'issues': issues}
    return ledger, sources, additions


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--landmark', choices=landmark_ids())
    parser.add_argument('--inventory', action='store_true', help='List gaps without treating historical evidence as approved')
    parser.add_argument('--output', type=Path, help='Write the ledger under the local evidence directory')
    args = parser.parse_args()
    ids = landmark_ids()
    if args.landmark:
        ids = [args.landmark]
    ledger = {}
    errors: list[str] = []
    warnings: list[str] = []
    total_status = Counter()
    total_relation = Counter()
    total_metric = Counter()
    total_sources = 0

    for lid in ids:
        base = RESEARCH / lid
        source_path = base / f"sources-{TAG}.csv"
        claim_path = base / f"verification-{TAG}.csv"
        report_path = base / f"VERIFICATION-{TAG}.md"
        missing = [p.name for p in (source_path, claim_path, report_path) if not p.is_file()]
        if missing:
            errors.append(f"{lid}: missing {', '.join(missing)}")
            continue

        entries, old_sources, sources = load_ledger(lid, errors)
        ledger.update(entries)
        claims = list(entries.values())
        source_urls: dict[str, str] = {}
        for row in old_sources:
            sid = row["source_id"].strip()
            if not sid:
                errors.append(f"{lid}: empty source_id")
                continue
            if sid in source_urls:
                errors.append(f"{lid}: duplicate source_id {sid} in old sources")
            source_urls[sid] = row["url"].strip()
            if not row["url"].strip():
                errors.append(f"{lid}: source {sid} has no URL")
        new_ids: set[str] = set()
        for row in sources:
            sid = row["source_id"].strip()
            if not sid:
                errors.append(f"{lid}: empty source_id")
                continue
            if sid in new_ids:
                errors.append(f"{lid}: duplicate source_id {sid} in supplement source file")
            new_ids.add(sid)
            if sid in source_urls and source_urls[sid] != row['url'].strip():
                warnings.append(f'{lid}: {sid} has a different URL in the new source list')
            source_urls[sid] = row["url"].strip()
            if not row["url"].strip():
                errors.append(f"{lid}: source {sid} has no URL")
            if row["view_level"] not in VIEW_LEVELS:
                errors.append(f"{lid}: source {sid} bad view_level {row['view_level']!r}")
            if not row["proves"].strip():
                errors.append(f"{lid}: source {sid} has no proves")
        total_sources += len(sources)

        if not claims:
            errors.append(f"{lid}: no verification rows")
            continue
        for number, row in enumerate(claims, 2):
            where = f"{lid}:verification:{number}"
            if row["landmark_id"] != lid:
                errors.append(f"{where}: landmark_id {row['landmark_id']!r}")
            if not row["component_id"].strip() or not row["element"].strip():
                errors.append(f"{where}: empty component")
            if row["status"] not in STATUSES:
                errors.append(f"{where}: bad status {row['status']!r}")
            if row["relation_to_existing"] not in RELATIONS:
                errors.append(f"{where}: bad relation {row['relation_to_existing']!r}")
            if row["metric"] not in METRICS:
                errors.append(f"{where}: bad metric {row['metric']!r}")
            if not row["claim_value"].strip():
                errors.append(f"{where}: empty claim_value")
            if not row["evidence_locator"].strip():
                errors.append(f"{where}: empty evidence_locator")
            if not row["source_url"].strip() and row["status"] != "未确认":
                errors.append(f"{where}: empty source_url")
            ev_ids = [s.strip() for s in row["evidence_ids"].split(";") if s.strip()]
            if not ev_ids and row["status"] != "未确认":
                errors.append(f"{where}: empty evidence_ids")
            for ev in ev_ids:
                if ev not in source_urls:
                    errors.append(f"{where}: unknown evidence_id {ev}")
            if row["source_url"].strip() and row["source_url"].strip() not in source_urls.values():
                warnings.append(f"{where}: source_url is not one of this building's listed source URLs")
            for issue in row['issues']:
                if issue in ('仅有摘要或失效来源', '链接与所引编号不符', '主链接未直读', '缺单位或测量基准'):
                    warnings.append(f'{where}: {issue}')
            total_status[row["status"]] += 1
            total_relation[row["relation_to_existing"]] += 1
            total_metric[row["metric"]] += 1
        report = report_path.read_text(encoding="utf-8")
        if len(report) < 500:
            errors.append(f"{lid}: report unexpectedly short ({len(report)} chars)")

    print(f"landmarks: {len(ids)} requested; errors={len(errors)}; warnings={len(warnings)}")
    print("statuses:", dict(total_status))
    print("relations:", dict(total_relation))
    print("metrics:", dict(total_metric))
    print("new/supplement source rows:", total_sources)
    for error in errors[:80]:
        print("ERROR", error)
    if len(errors) > 80:
        print(f"... and {len(errors) - 80} more errors")
    print(f"warnings={len(warnings)}")
    for warning in warnings[:15]:
        print("WARN", warning)
    print('issues:', dict(Counter(i for row in ledger.values() for i in row['issues'])))
    if args.output:
        local = (RESEARCH.parent / 'local').resolve()
        out = args.output.resolve()
        if not out.is_relative_to(local) or out.name != 'evidence.json':
            parser.error('Use a local/<run>/evidence.json path')
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps({'errors': errors, 'warnings': warnings, 'claims': ledger}, ensure_ascii=False, indent=2), encoding='utf-8')
    return 1 if errors or (warnings and not args.inventory) else 0


if __name__ == '__main__':
    sys.exit(main())
