"""Lightweight, evidence-focused acceptance gate for single-landmark rebuilds (v2).

Commands:
  python artifacts/landmarks/matrix/review.py init --landmark <id> [--force]
  python artifacts/landmarks/matrix/review.py accept --landmark <id>
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import REPO, ROUND, digest, load_plan_meta, source_revision
from verify import verify


def save(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def read(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def resolve_images(folder: Path, values) -> list[Path]:
    if isinstance(values, str):
        values = [values]
    if not isinstance(values, list):
        return []
    found: list[Path] = []
    for item in values:
        if not isinstance(item, str) or not item.strip():
            continue
        p = Path(item)
        candidates = [p] if p.is_absolute() else [folder / p, ROUND / p, REPO / p]
        for cand in candidates:
            resolved = cand.resolve()
            if resolved.is_file() and resolved.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
                found.append(resolved)
                break
    return found


def init_review(landmark: str, force: bool = False) -> int:
    folder = ROUND / landmark
    out_path = folder / "review.json"
    if out_path.exists() and not force:
        raise SystemExit(f"{out_path} already exists; edit it directly or pass --force to reset.")
    meta = load_plan_meta(landmark)
    allow_no_before = not (folder / "before" / "manifest.json").is_file()
    result = verify(landmark, allow_missing_before=allow_no_before)
    if not result["ok"]:
        raise SystemExit(f"verify failed before review init: {result['errors'][:6]}")
    default_images = []
    if (folder / "sheets" / "compare-real.jpg").is_file():
        default_images.append("sheets/compare-real.jpg")
    if (folder / "sheets" / "compare-macro.jpg").is_file():
        default_images.append("sheets/compare-macro.jpg")
    template = {
        "schema": 2,
        "planSchema": meta.get("schema", 3),
        "landmark": landmark,
        "author": "",
        "reviewer": "",
        "eraAndScope": "",
        "sourceRevision": result["revisions"]["after"],
        "captureDigest": digest(result),
        "specFile": "spec.md",
        "comparisonImages": default_images or ["sheets/compare-real.jpg"],
        "macroVerdict": "",
        "mesoVerdict": "",
        "microVerdict": "",
        "controlsAndTests": "",
        "waivedDiagnostics": [],
        "openDefects": [],
        "verdict": "pending",
    }
    save(out_path, template)
    print(f"{landmark}: initialized {out_path}")
    return 0


def evaluate_accept(landmark: str) -> dict:
    folder = ROUND / landmark
    errors: list[str] = []
    meta = load_plan_meta(landmark)
    allow_no_before = not (folder / "before" / "manifest.json").is_file()
    result = verify(landmark, allow_missing_before=allow_no_before)
    errors.extend(result["errors"])

    cur_rev = source_revision()
    floating_count = None
    mesh_count = None
    total_tris = None

    # 1. spec.md
    spec_path = folder / "spec.md"
    if not spec_path.is_file() or not spec_path.read_text(encoding="utf-8").strip():
        errors.append("Missing or empty spec.md (era, direction, datum, key dimensions)")

    # 2. diagnose.json
    diag_path = folder / "diagnose.json"
    diag = None
    if not diag_path.is_file():
        errors.append("Missing diagnose.json (run npm run landmarks:diagnose -- <id> --json <round>/<id>/diagnose.json)")
    else:
        diag = read(diag_path)
        if diag.get("landmark") != landmark:
            errors.append("diagnose.json is for a different landmark")
        if diag.get("sourceRevision") and diag.get("sourceRevision") != cur_rev:
            errors.append("diagnose.json is stale for current source files; rerun landmarks:diagnose")
        budget = diag.get("budget", {})
        mesh_count = budget.get("meshCount")
        total_tris = budget.get("totalTriangles")
        if budget.get("nonFiniteVertices", 0) != 0:
            errors.append(f"Non-finite vertices detected: {budget.get('nonFiniteVertices')}")
        if not budget.get("meshBudgetOk", False):
            errors.append(f"Mesh budget out of range (4..160): {mesh_count}")
        floating = diag.get("floating", {})
        floating_count = int(floating.get("floatingCount", 0))

    # 3. review.json
    review_path = folder / "review.json"
    if not review_path.is_file():
        errors.append("Missing review.json (run review.py init --landmark <id>)")
    else:
        review = read(review_path)
        author = str(review.get("author", "")).strip()
        reviewer = str(review.get("reviewer", "")).strip()
        if not author or not reviewer:
            errors.append("Missing author or reviewer")
        elif author.casefold() == reviewer.casefold():
            errors.append("Reviewer must be independent from author")
        if review.get("sourceRevision") != cur_rev:
            errors.append("review.json sourceRevision is stale; recapture after and update review")
        if review.get("captureDigest") != digest(result):
            errors.append("review.json captureDigest does not match current verification result")
        for key in ("eraAndScope", "macroVerdict", "mesoVerdict", "microVerdict", "controlsAndTests"):
            if not str(review.get(key, "")).strip():
                errors.append(f"Missing review field: {key}")
        images = resolve_images(folder, review.get("comparisonImages", []))
        if not images:
            errors.append("comparisonImages must reference at least one existing image file")
        waived = review.get("waivedDiagnostics", [])
        if not isinstance(waived, list):
            errors.append("waivedDiagnostics must be a list")
            waived = []
        valid_waivers = [w for w in waived if isinstance(w, str) and w.strip()]
        if floating_count and floating_count > 0 and len(valid_waivers) < floating_count:
            # Allow one waiver per flagged floating item, or explicitly prefixed "all:"
            if not any(w.strip().lower().startswith("all:") for w in valid_waivers):
                errors.append(
                    f"diagnose.json reports {floating_count} floating component(s); "
                    f"fix them or document each in waivedDiagnostics (or summarize with 'all: ...')"
                )
        if review.get("openDefects") != []:
            errors.append(f"Unresolved openDefects: {len(review.get('openDefects') or [])}")
        if review.get("verdict") != "accepted":
            errors.append(f"review.json verdict is '{review.get('verdict')}', expected 'accepted'")

    # 4. Warn if before/after revisions are identical (no code changed)
    if (
        result["revisions"]["before"]
        and result["revisions"]["before"] == result["revisions"]["after"]
        and not allow_no_before
    ):
        errors.append("Before and after captures share the same sourceRevision (no model change recorded)")

    return {
        "landmark": landmark,
        "planSchema": meta.get("schema", 3),
        "stage": "accept",
        "ok": not errors,
        "errors": errors,
        "changedViews": len(result["changedViews"]),
        "pairs": result["pairs"],
        "floatingCount": floating_count,
        "meshCount": mesh_count,
        "triangles": total_tris,
        "sourceRevision": cur_rev,
        "captureDigest": digest(result),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--landmark", required=True)
    parser.add_argument("--force", action="store_true", help="overwrite existing review.json on init")
    parser.add_argument("stage", choices=["init", "accept"])
    args = parser.parse_args()
    if args.stage == "init":
        return init_review(args.landmark, force=args.force)
    result = evaluate_accept(args.landmark)
    save(ROUND / args.landmark / "accept.json", result)
    print(json.dumps(result, ensure_ascii=False))
    return int(not result["ok"])


if __name__ == "__main__":
    sys.exit(main())
