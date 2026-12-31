"""Paths, camera plans and capture identities shared by the landmark tools."""
from __future__ import annotations

import json
import hashlib
import math
import os
import re
from pathlib import Path

MATRIX = Path(__file__).resolve().parent
REPO = MATRIX.parents[2]
RUN = os.environ.get("LANDMARK_RUN", "").strip()
if not RUN:
    raise SystemExit(
        "Set LANDMARK_RUN to a round name before running the matrix tools "
        "(PowerShell: $env:LANDMARK_RUN = 'hagia-rebuild-v2')."
    )
if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,63}", RUN) or RUN == "optimization-20261223":
    raise ValueError("Use a lowercase LANDMARK_RUN, e.g. hagia-rebuild-v2")
ROUND = MATRIX.parent / "local" / RUN
VIEWS_DIR = ROUND / "views"
DEFAULT_URL = "http://127.0.0.1:3000/"
VIEWPORT = {"width": 1440, "height": 900}
FOV = 40.0


def load_plan_meta(landmark: str) -> dict:
    """Return the raw camera plan JSON for a landmark."""
    if not re.fullmatch(r"[a-z0-9-]+", landmark):
        raise ValueError(f"Invalid landmark ID: {landmark}")
    raw = json.loads((VIEWS_DIR / f"{landmark}.json").read_text(encoding="utf-8"))
    if raw.get("landmark") != landmark or raw.get("schema") not in (2, 3):
        raise ValueError(f"Wrong camera plan: {landmark}")
    return raw


def load_views(landmark: str) -> list[dict]:
    """Planned views for one landmark, including optional extra-views.json."""
    raw = load_plan_meta(landmark)
    views = list(raw["views"])
    extra_path = ROUND / landmark / "extra-views.json"
    if extra_path.exists():
        extra = json.loads(extra_path.read_text(encoding="utf-8"))
        if isinstance(extra, dict):
            extra = extra.get("views", [])
        for view in extra:
            entry = {
                "id": view["id"],
                "kind": "local-extra",
                "label": view.get("label", view["id"]),
                "elevationDeg": view.get("elevationDeg", "custom"),
                "azimuthDeg": view.get("azimuthDeg", "custom"),
                "target": view["target"],
                "eye": view["eye"],
                "fovDeg": view.get("fovDeg", FOV),
            }
            if view.get("up"):
                entry["up"] = view["up"]
            for key in ("note", "feature", "purpose", "evidence", "part"):
                if view.get(key):
                    entry[key] = view[key]
            views.append(entry)
    seen = set()
    for view in views:
        if not re.fullmatch(r"[a-zA-Z0-9_-]+", view["id"]):
            raise ValueError(f"Invalid camera ID: {view['id']}")
        if view["id"] in seen:
            raise SystemExit(f"duplicate view id: {landmark}/{view['id']}")
        seen.add(view["id"])
        for key in ("eye", "target", "up"):
            values = view.get(key, [0, 1, 0] if key == "up" else [])
            if len(values) != 3 or not all(math.isfinite(v) for v in values):
                raise ValueError(f"Invalid {key}: {landmark}/{view['id']}")
        if not 10 <= view["fovDeg"] <= 75 or math.dist(view["eye"], view["target"]) < .12:
            raise ValueError(f"Invalid lens or distance: {landmark}/{view['id']}")
        if view["kind"] == "local-extra" and not view.get("purpose"):
            raise ValueError(f"Missing purpose: {landmark}/{view['id']}")
    return views


def digest(data: object) -> str:
    return hashlib.sha256(json.dumps(data, sort_keys=True, allow_nan=False).encode()).hexdigest()


def source_revision() -> str:
    """Include uncommitted edits, shared render code, styles and capture instrumentation."""
    # Both the root React shell and the standalone landmarks sub-app hold model code.
    paths = [p for p in (REPO / "src").rglob("*") if p.suffix in {".ts", ".tsx", ".css"} and not p.name.endswith(".test.ts")]
    paths.extend(p for p in (REPO / "landmarks" / "src").rglob("*") if p.suffix in {".ts", ".tsx", ".css"} and not p.name.endswith(".test.ts"))
    paths.extend([REPO / "package-lock.json", REPO / "vite.config.ts", MATRIX / "capture.py"])
    return digest({p.relative_to(REPO).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(paths)})


def view_payload(view: dict) -> dict:
    payload = {
        "id": view["id"],
        "eye": view["eye"],
        "target": view["target"],
        "fovDeg": view.get("fovDeg", FOV),
    }
    if view.get("up"):
        payload["up"] = view["up"]
    return payload


def pose_signature(view: dict) -> dict:
    return {
        "eye": view["eye"], "target": view["target"], "fovDeg": view["fovDeg"],
        "up": view.get("up", [0, 1, 0]),
    }


def angle_between_views(a: dict, b: dict) -> float:
    """Angle between the camera directions (eye - target) of two views, degrees."""
    def unit(view):
        dx = view["eye"][0] - view["target"][0]
        dy = view["eye"][1] - view["target"][1]
        dz = view["eye"][2] - view["target"][2]
        n = math.sqrt(dx * dx + dy * dy + dz * dz) or 1.0
        return dx / n, dy / n, dz / n

    ax, ay, az = unit(a)
    bx, by, bz = unit(b)
    return math.degrees(math.acos(max(-1.0, min(1.0, ax * bx + ay * by + az * bz))))
