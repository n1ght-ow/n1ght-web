"""Aggregate per-landmark v2/legacy verification and acceptance results."""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import ROUND, VIEWS_DIR, load_plan_meta
from verify import verify
from review import evaluate_accept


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
    index_rows = read_json(VIEWS_DIR / "index.json") or []
    landmarks = [r["landmark"] for r in index_rows if r.get("landmark")]
    if not landmarks:
        landmarks = sorted(p.stem for p in VIEWS_DIR.glob("*.json") if p.stem != "index")

    rows = []
    for lid in landmarks:
        plan_path = VIEWS_DIR / f"{lid}.json"
        if not plan_path.is_file():
            continue
        meta = load_plan_meta(lid)
        base = ROUND / lid
        before = read_json(base / "before" / "manifest.json")
        after = read_json(base / "after" / "manifest.json")
        diag = read_json(base / "diagnose.json")
        has_after = after is not None
        verification = verify(lid, allow_missing_before=before is None) if has_after else None

        row_out = {
            "id": lid,
            "nameZh": meta.get("nameZh", lid),
            "planSchema": meta.get("schema", 2),
            "planned": len(meta.get("views", [])),
            "verified": bool(verification and verification.get("ok")),
            "pairs": verification["pairs"] if verification else 0,
            "changedViews": len(verification["changedViews"]) if verification else 0,
            "warnings": len(verification["warnings"]) if verification else 0,
            "floatingCount": diag.get("floating", {}).get("floatingCount") if diag else None,
            "meshCount": diag.get("budget", {}).get("meshCount") if diag else None,
            "triangles": diag.get("budget", {}).get("totalTriangles") if diag else None,
            "accepted": False,
            "reviewErrors": [],
        }
        if after:
            row_out["afterMetrics"] = {
                k: metric(after, k)
                for k in ("calls", "triangles", "buildMs", "firstFrameMs", "submitMs")
            }
        if has_after and (base / "review.json").is_file() and meta.get("schema", 2) == 3:
            acc = evaluate_accept(lid)
            row_out["accepted"] = acc["ok"]
            row_out["reviewErrors"] = acc["errors"]
        rows.append(row_out)

    summary = {
        "round": ROUND.name,
        "total": len(rows),
        "verified": sum(1 for r in rows if r["verified"]),
        "accepted": sum(1 for r in rows if r["accepted"]),
        "pairs": sum(r["pairs"] for r in rows),
        "changedViews": sum(r["changedViews"] for r in rows),
        "rows": rows,
    }
    out = ROUND / "summary.json"
    out.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in summary.items() if k != "rows"}, ensure_ascii=False))
    for r in rows:
        print(
            f"{r['id']} (s{r['planSchema']}): verified={r['verified']} pairs={r['pairs']} "
            f"changed={r['changedViews']} float={r['floatingCount']} accepted={r['accepted']}"
        )


if __name__ == "__main__":
    main()
