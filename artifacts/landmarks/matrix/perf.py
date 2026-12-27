"""Measure build/first-frame, idle/orbit/rAF frame intervals and shadow-update frames.

Runs on the normal preview with the same browser-only probe as capture.py. All work is
local and does not modify project sources. Results go to
artifacts/landmarks/local/<run>/<id>/perf.json.

Usage:
  python artifacts/landmarks/matrix/perf.py --landmarks temple-of-heaven,sydney-opera
  python artifacts/landmarks/matrix/perf.py --all
"""
from __future__ import annotations

import argparse
import json
import statistics
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
from capture import CANVAS, instrument
from common import DEFAULT_URL, ROUND, VIEWPORT

MEASURE_JS = r"""
async (opts) => {
  const frames = opts.frames;
  const mode = opts.mode;
  const base = window.landmarkPose;
  if (!base) return null;
  const [ex, ey, ez] = base.eye;
  const [tx, ty, tz] = base.target;
  const out = [];
  await new Promise((resolve) => {
    let last = performance.now();
    const loop = (now) => {
      out.push(now - last);
      last = now;
      if (out.length >= frames) { resolve(); return; }
      if (mode !== 'idle') {
        const a = out.length * 0.03;
        const c = Math.cos(a), s = Math.sin(a);
        const dx = ex - tx, dz = ez - tz;
        window.landmarkPose = {
          ...base,
          eye: [tx + dx * c - dz * s, ey, tz + dx * s + dz * c],
        };
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  const sorted = out.slice(3).sort((a, b) => a - b);
  const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
  return {
    mode,
    frames: out.length,
    medianMs: sorted[Math.floor(sorted.length / 2)],
    meanMs: sorted.reduce((a, b) => a + b, 0) / sorted.length,
    p95Ms: pct(0.95),
    maxMs: sorted[sorted.length - 1],
    over25Ms: out.filter((v) => v > 25).length,
    sample: window.landmarkSample,
  };
}
"""


def stats(value):
    if not value:
        return None
    values = sorted(value)
    return {
        "median": round(statistics.median(values), 3),
        "mean": round(statistics.mean(values), 3),
        "p95": round(values[min(len(values) - 1, int(len(values) * 0.95))], 3),
        "max": round(values[-1], 3),
        "count": len(values),
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--all", action="store_true")
    parser.add_argument("--landmarks", default="")
    parser.add_argument("--url", default=DEFAULT_URL)
    parser.add_argument("--frames", type=int, default=70)
    args = parser.parse_args()
    if args.all:
        ids = [r["landmark"] for r in json.loads((Path(__file__).resolve().parent / "views" / "index.json").read_text(encoding="utf-8"))]
    else:
        ids = [s.strip() for s in args.landmarks.split(",") if s.strip()]
    if not ids:
        raise SystemExit("give --all or --landmarks id,id,...")

    summary = {"generatedAt": datetime.now(timezone.utc).isoformat(), "frames": args.frames, "landmarks": {}}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            channel="chrome", headless=True, args=["--use-angle=d3d11", "--ignore-gpu-blocklist"]
        )
        page = browser.new_page(viewport=VIEWPORT, device_scale_factor=1, reduced_motion="reduce")
        errors: list[str] = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on(
            "console",
            lambda m: errors.append(m.text) if m.type == "error" else None,
        )
        page.route("**/LandmarksCanvas3D.tsx*", instrument)
        page.goto(args.url + "#landmarks", wait_until="domcontentloaded", timeout=90000)
        page.wait_for_selector(CANVAS, timeout=90000)
        page.wait_for_timeout(800)

        for index, lid in enumerate(ids):
            page.evaluate(
                "(id) => { window.landmarkClickTime = performance.now(); window.landmarkClickedId = id; "
                "window.landmarkFirstFrameMs = undefined; window.landmarkBuildMs = undefined; }",
                lid,
            )
            page.locator('[data-landmark-id="%s"]' % lid).first.click()
            page.wait_for_function("(id) => window.landmarkSample?.id === id", arg=lid, timeout=60000)
            page.wait_for_timeout(200)
            # lock a deterministic overview-like pose for the tests below
            page.evaluate(
                """() => {
                  const s = window.landmarkSample;
                  window.landmarkPose = { id: 'perf', eye: s.position, target: s.target, fovDeg: s.fov };
                  window.landmarkForceShadow = false;
                  window.landmarkSample = null;
                }"""
            )
            page.wait_for_function("() => window.landmarkSample?.poseId === 'perf'", timeout=20000)
            page.wait_for_timeout(120)
            first = page.evaluate("() => window.landmarkSample")
            idle = page.evaluate(MEASURE_JS, {"mode": "idle", "frames": args.frames})
            orbit = page.evaluate(MEASURE_JS, {"mode": "orbit", "frames": args.frames})
            page.evaluate("() => { window.landmarkForceShadow = true; }")
            shadow = page.evaluate(MEASURE_JS, {"mode": "shadow", "frames": args.frames})
            page.evaluate("() => { window.landmarkForceShadow = false; }")
            result = {
                "landmark": lid,
                "measuredAt": datetime.now(timezone.utc).isoformat(),
                "buildMs": first.get("buildMs"),
                "firstFrameMs": first.get("firstFrameMs"),
                "calls": first.get("calls"),
                "triangles": first.get("triangles"),
                "geometries": first.get("geometries"),
                "textures": first.get("textures"),
                "canvas": [first.get("width"), first.get("height")],
                "idle": {k: idle[k] for k in ("frames", "medianMs", "meanMs", "p95Ms", "maxMs", "over25Ms")},
                "orbit": {k: orbit[k] for k in ("frames", "medianMs", "meanMs", "p95Ms", "maxMs", "over25Ms")},
                "shadowUpdate": {
                    "mode": shadow["mode"],
                    "frames": shadow["frames"],
                    "medianMs": shadow["medianMs"],
                    "p95Ms": shadow["p95Ms"],
                    "maxMs": shadow["maxMs"],
                    "over25Ms": shadow["over25Ms"],
                    "shadowUpdateFlag": shadow["sample"].get("shadowUpdate") if shadow.get("sample") else None,
                },
            }
            out_dir = ROUND / lid
            out_dir.mkdir(parents=True, exist_ok=True)
            (out_dir / "perf.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
            summary["landmarks"][lid] = result
            print(
                f"[{index + 1}/{len(ids)}] {lid}: build {result['buildMs']}ms firstFrame {result['firstFrameMs']}ms "
                f"orbit median {orbit['medianMs']:.2f}ms shadow median {shadow['medianMs']:.2f}ms",
                flush=True,
            )
            page.get_by_role("button", name="返回地球").first.click()
            page.wait_for_function("() => window.landmarkSample && window.landmarkSample.id === null", timeout=30000)
            page.wait_for_timeout(250)

        summary["consoleErrors"] = errors
        (ROUND / "perf-summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
        print("errors:", len(errors), "saved", ROUND / "perf-summary.json")
        browser.close()


if __name__ == "__main__":
    main()
