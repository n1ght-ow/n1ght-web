"""Aggregate per-landmark verification, result.json and manifest metrics."""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import ROUND, VIEWS_DIR, load_views
from verify import check_plan, verify
from review import evaluate, landmark_ids


def read_json(path: Path):
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return None


def metric(manifest, key):
    try:
        return manifest["metrics"][key]["median"]
    except Exception:
        return None


def main():
    index = {row['landmark']: row for row in read_json(VIEWS_DIR / 'index.json') or []}
    rows = []
    for lid in landmark_ids():
        row = index.get(lid, {})
        base = ROUND / lid
        plan = load_views(lid) if (VIEWS_DIR / f'{lid}.json').is_file() else []
        plan_ok = bool(plan) and not check_plan(lid, plan)
        verification = verify(lid) if plan_ok and (base / 'after/manifest.json').is_file() else None
        result = read_json(base / "result.json")
        before = read_json(base / "before" / "manifest.json")
        after = read_json(base / "after" / "manifest.json")
        row_out = {
            "id": lid,
            "nameZh": row.get("nameZh"),
            'plan': plan_ok,
            "verified": bool(verification and verification.get("ok")),
            "pairs": verification['pairs'] if verification and verification['ok'] else 0,
            'warnings': len(verification['warnings']) if verification else 0,
            'accepted': False,
            "result": bool(result),
            "audit": (base / "audit.md").exists(),
            "extraViews": 0,
        }
        if before:
            row_out["before"] = {
                "captured": before.get("captured"),
                "planned": before.get("planned"),
                "views": [r for r in before.get("views", []) if r.get("kind") == "local-extra"],
            }
            row_out["extraViews"] = len(row_out["before"].pop("views"))
            row_out["before"].update({
                k: metric(before, key)
                for k, key in {
                    "calls": "calls",
                    "triangles": "triangles",
                    "buildMs": "buildMs",
                    "firstFrameMs": "firstFrameMs",
                    "submitMs": "submitMs",
                }.items()
            })
        if after:
            row_out["after"] = {
                "captured": after.get("captured"),
                "planned": after.get("planned"),
                **{
                    k: metric(after, key)
                    for k, key in {
                        "calls": "calls",
                        "triangles": "triangles",
                        "buildMs": "buildMs",
                        "firstFrameMs": "firstFrameMs",
                        "submitMs": "submitMs",
                    }.items()
                },
            }
        if result:
            row_out["summary"] = {
                k: result.get(k)
                for k in ("era", "builder", "builderFile", "evidence", "changes", "remaining", "hotspotRequests")
            }
            row_out["tests"] = result.get("tests")
        if row_out['verified'] and (base / 'decisions.json').is_file() and (base / 'review.json').is_file():
            acceptance = evaluate(lid)
            row_out['accepted'] = acceptance['ok']
            row_out['deferred'] = acceptance['deferred']
            row_out['reviewErrors'] = acceptance['errors']
        rows.append(row_out)

    summary = {
        "round": ROUND.name,
        "total": len(rows),
        'plans': sum(r['plan'] for r in rows),
        'accepted': sum(r['accepted'] for r in rows),
        'warnings': sum(r['warnings'] for r in rows),
        "verified": sum(1 for r in rows if r["verified"]),
        "pairs": sum(r["pairs"] or 0 for r in rows),
        "results": sum(1 for r in rows if r["result"]),
        "audits": sum(1 for r in rows if r["audit"]),
        "rows": rows,
    }
    out = ROUND / "summary.json"
    out.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({k: v for k, v in summary.items() if k != 'rows'}, ensure_ascii=False))
    for r in rows:
        if r.get("before") or r["verified"]:
            print(
                f"{r['id']}: verified={r['verified']} pairs={r['pairs']} captured={r.get('before', {}).get('captured')}/"
                f"{r.get('after', {}).get('captured')} extra={r['extraViews']} result={r['result']} audit={r['audit']}"
            )


if __name__ == "__main__":
    main()
