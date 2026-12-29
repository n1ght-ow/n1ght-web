"""Capture landmark views on the normal #landmarks route.

Inner loop (fast overwrite, no baseline required, includes white maquette):
  python artifacts/landmarks/matrix/capture.py --landmark hagia-sophia --phase iter
  python artifacts/landmarks/matrix/capture.py --landmark hagia-sophia --phase iter-white

Outer loop (before/after pair & acceptance):
  python artifacts/landmarks/matrix/capture.py --landmark hagia-sophia --phase before
  python artifacts/landmarks/matrix/capture.py --landmark hagia-sophia --phase after --overwrite

The normal Vite preview must be running. A browser-only network route intercept adds
camera / measurement probes to the served canvas module; no project source is changed.
Images come from the actual WebGL drawing buffer, so page overlays are not composited.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import io
import json
import shutil
import statistics
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image, ImageStat
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import DEFAULT_URL, ROUND, VIEWPORT, digest, load_plan_meta, load_views, source_revision, view_payload

CANVAS = 'canvas[aria-label="交互式三维地球与世界建筑画布"]'
RENDER = "renderer.render(scene, camera);"
BUILDER = "const loadedArch = await loadArchitectureModel(activeLandmark.id);"
PATCH_DRAW = "preserveDrawingBuffer: isSoftwareGl"
DISPOSE = "renderer.dispose();"

ITER_PHASES = {"iter", "iter-white"}

PROBE = r"""
const _pose = window.landmarkPose;
if (_pose && activeLandmark) {
  const _u = _pose.up || [0, 1, 0];
  camera.up.set(_u[0], _u[1], _u[2]);
  camera.position.set(_pose.eye[0], _pose.eye[1], _pose.eye[2]);
  controls.target.set(_pose.target[0], _pose.target[1], _pose.target[2]);
  camera.lookAt(controls.target);
  camera.fov = _pose.fovDeg || 40;
  camera.clearViewOffset();
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  if (window.landmarkSample?.poseId !== _pose.id && currentArch) {
    const direction = camera.getWorldDirection(new THREE.Vector3());
    const ray = new THREE.Raycaster(camera.position, direction, camera.near, camera.far);
    const hit = ray.intersectObject(currentArch.root, true)[0];
    window.landmarkHit = hit ? {part: hit.object.name, distance: hit.distance} : null;
  }
}
if (window.landmarkForceShadow) renderer.shadowMap.needsUpdate = true;
const _beforeRender = performance.now();
const _shadowUpdate = renderer.shadowMap.needsUpdate;
renderer.render(scene, camera);
const _obsId = activeLandmark ? activeLandmark.id : null;
if (window.landmarkClickTime && window.landmarkFirstFrameMs === undefined && _obsId === window.landmarkClickedId) {
  window.landmarkFirstFrameMs = performance.now() - window.landmarkClickTime;
}
window.landmarkFrame = (window.landmarkFrame || 0) + 1;
const _cvs = renderer.domElement;
window.landmarkSample = {
  id: _obsId,
  poseId: _pose ? _pose.id : null,
  hit: window.landmarkHit,
  frame: window.landmarkFrame,
  position: camera.position.toArray(),
  target: controls.target.toArray(),
  up: camera.up.toArray(),
  direction: camera.getWorldDirection(new THREE.Vector3()).toArray(),
  fov: camera.fov,
  near: camera.near,
  far: camera.far,
  viewOffset: camera.view && camera.view.enabled ? [camera.view.offsetX, camera.view.offsetY] : null,
  width: _cvs.width,
  height: _cvs.height,
  shadowUpdate: _shadowUpdate,
  calls: renderer.info.render.calls,
  triangles: renderer.info.render.triangles,
  geometries: renderer.info.memory.geometries,
  textures: renderer.info.memory.textures,
  time: performance.now(),
  submitMs: performance.now() - _beforeRender,
  displayMode: propsRef.current.displayMode,
  lightingMood: propsRef.current.lightingMood,
  explodeAmount: propsRef.current.explodeAmount,
  autoRotate: propsRef.current.autoRotate,
  buildMs: window.landmarkBuildMs === undefined ? null : window.landmarkBuildMs,
  firstFrameMs: window.landmarkFirstFrameMs === undefined ? null : window.landmarkFirstFrameMs,
};
"""


def instrument(route):
    response = route.fetch()
    source = response.text()
    assert source.count(RENDER) == 1, "render hook must match exactly once"
    assert source.count(BUILDER) == 1, "builder hook must match exactly once"
    assert source.count(PATCH_DRAW) == 1, "drawing buffer hook must match exactly once"
    source = source.replace(RENDER, PROBE)
    source = source.replace(PATCH_DRAW, "preserveDrawingBuffer: true")
    source = source.replace(
        BUILDER,
        "const _buildStart = performance.now(); "
        + BUILDER
        + " window.landmarkBuildMs = performance.now() - _buildStart;",
    )
    if source.count(DISPOSE) == 1:
        source = source.replace(DISPOSE, "renderer.dispose(); window.landmarkDisposed = (window.landmarkDisposed || 0) + 1;")
    route.fulfill(response=response, body=source)


def pixel_stats(png_bytes: bytes) -> dict:
    with Image.open(io.BytesIO(png_bytes)) as im:
        rgb = im.convert("RGB")
        width, height = rgb.size
        small = rgb.resize((96, 96))
        stat = ImageStat.Stat(small)
        mean = [round(v, 2) for v in stat.mean]
        std = [round(v, 2) for v in stat.stddev]
        extrema = rgb.getextrema()
        alpha = im.convert('RGBA').getchannel('A')
        bounds = alpha.point(lambda x: 255 if x > 128 else 0).getbbox()
        translucent = alpha.point(lambda x: 255 if x > 32 else 0).getbbox()
    return {
        "width": width,
        "height": height,
        "meanRGB": mean,
        "stdRGB": std,
        "extrema": [[int(a), int(b)] for a, b in extrema],
        "blank": max(std) < 3.0,
        "bounds": bounds,
        "translucentBounds": translucent,
    }


def write_json(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(path)


def load_records(path: Path) -> dict[str, dict]:
    records: dict[str, dict] = {}
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line:
                continue
            try:
                record = json.loads(line)
            except json.JSONDecodeError:
                continue
            if record.get("id"):
                records[record["id"]] = record
    return records


def append_record(path: Path, record: dict) -> None:
    with path.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(record, ensure_ascii=False) + "\n")


def metrics_summary(records: list[dict]) -> dict:
    ok = [r for r in records if r.get("status") == "ok" and r.get("sample")]
    if not ok:
        return {}

    def numbers(key):
        return [float(r["sample"][key]) for r in ok if r["sample"].get(key) is not None]

    out = {}
    for key in ("calls", "triangles", "geometries", "textures", "submitMs", "buildMs", "firstFrameMs"):
        values = numbers(key)
        if values:
            out[key] = {
                "min": round(min(values), 3),
                "median": round(statistics.median(values), 3),
                "max": round(max(values), 3),
            }
    samples = [r["sample"] for r in ok]
    out["captured"] = len(ok)
    out["displayModes"] = sorted({str(s.get("displayMode")) for s in samples})
    out["lightingMoods"] = sorted({str(s.get("lightingMood")) for s in samples})
    out["explodeAmounts"] = sorted({str(s.get("explodeAmount")) for s in samples})
    return out


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--landmark", required=True)
    parser.add_argument(
        "--phase",
        required=True,
        choices=["before", "after", "iter", "iter-white", "extra", "white", "wireframe", "golden", "night", "explode"],
    )
    parser.add_argument("--url", default=DEFAULT_URL)
    parser.add_argument("--filter", default=None, help="substring filter on view id")
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--resume", action="store_true")
    parser.add_argument("--overwrite", action="store_true", help="replace an existing capture in the same round")
    parser.add_argument("--no-baseline", action="store_true", help="allow capturing after without a before baseline")
    parser.add_argument("--keep-going", action="store_true", help="continue after an individual failure")
    args = parser.parse_args()

    plan_meta = load_plan_meta(args.landmark)
    plan_schema = int(plan_meta.get("schema", 2))
    plan = load_views(args.landmark)
    views = plan
    if args.filter:
        views = [v for v in views if args.filter in v["id"]]
    if args.limit:
        views = views[: args.limit]
    if not views:
        raise SystemExit("no views selected")

    is_iter = args.phase in ITER_PHASES
    allow_overwrite = args.overwrite or is_iter

    building = ROUND / args.landmark
    if args.phase == 'after' and not args.no_baseline and (building / 'before' / 'manifest.json').exists():
        from verify import verify_phase
        baseline = verify_phase(args.landmark, 'before', plan)
        if baseline['errors']:
            raise SystemExit(f"Incomplete baseline: {baseline['errors'][:4]}")

    phase_dir = building / args.phase
    shot_dir = phase_dir / "shots"
    records_path = phase_dir / "records.jsonl"
    identity = {"revision": source_revision(), "plan": digest(plan), "url": args.url, "phase": args.phase}
    session = phase_dir / 'session.json'

    if allow_overwrite and not args.resume and phase_dir.exists():
        # Preserve prior files when using --filter unless full rerun is requested.
        if not args.filter and not args.limit:
            shutil.rmtree(shot_dir, ignore_errors=True)
            for stale in (session, records_path, phase_dir / "manifest.json"):
                if stale.exists():
                    stale.unlink()
    elif session.exists():
        if not args.resume or json.loads(session.read_text(encoding='utf-8')) != identity:
            raise SystemExit(
                'Existing capture differs from current plan/revision. '
                'Pass --overwrite to replace it in this round, or use a new LANDMARK_RUN.'
            )

    shot_dir.mkdir(parents=True, exist_ok=True)
    write_json(session, identity)
    records = load_records(records_path) if (args.resume or (allow_overwrite and (args.filter or args.limit))) else {}

    failed: list[dict] = []
    captured_at = datetime.now(timezone.utc).isoformat()

    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            channel="chrome", headless=True, args=["--use-angle=d3d11", "--ignore-gpu-blocklist"]
        )
        page = browser.new_page(viewport=VIEWPORT, device_scale_factor=1, reduced_motion="reduce")
        console_errors: list[str] = []
        page.on("pageerror", lambda error: console_errors.append(str(error)))
        page.on(
            "console",
            lambda msg: console_errors.append(msg.text) if msg.type == "error" else None,
        )
        page.route("**/LandmarksCanvas3D.tsx*", instrument)
        page.goto(args.url + "#landmarks", wait_until="networkidle", timeout=90000)
        page.wait_for_selector(CANVAS, timeout=90000)
        page.wait_for_timeout(600)

        page.evaluate(
            "(id) => { window.landmarkClickTime = performance.now(); window.landmarkClickedId = id; "
            "window.landmarkFirstFrameMs = undefined; window.landmarkBuildMs = undefined; }",
            args.landmark,
        )
        page.locator('[data-landmark-id="%s"]' % args.landmark).first.click()
        page.wait_for_function("(id) => window.landmarkSample?.id === id", arg=args.landmark, timeout=60000)
        modes = {
            'white': ('建筑白模', 'displayMode', 'maquette'),
            'iter-white': ('建筑白模', 'displayMode', 'maquette'),
            'wireframe': ('线框结构', 'displayMode', 'wireframe'),
            'golden': ('黄昏', 'lightingMood', 'golden'),
            'night': ('夜色', 'lightingMood', 'night'),
        }
        if args.phase in modes:
            label, key, value = modes[args.phase]
            page.get_by_role('button', name=label, exact=True).click()
            page.wait_for_function('([key,value]) => window.landmarkSample?.[key] === value', arg=[key, value])
        if args.phase == 'explode':
            page.get_by_role('slider', name='建筑结构拆解程度').press('End')
            page.wait_for_function('() => window.landmarkSample?.explodeAmount === 1')
        page.wait_for_timeout(350)

        started = time.time()
        for index, view in enumerate(views):
            vid = view["id"]
            png_path = shot_dir / f"{vid}.png"
            if (args.resume and records.get(vid, {}).get('status') == 'ok' and png_path.exists()
                    and hashlib.sha256(png_path.read_bytes()).hexdigest() == records[vid].get('sha256')):
                print(f"[{index + 1}/{len(views)}] skip {vid}", flush=True)
                continue
            last_error = None
            for attempt in range(3):
                try:
                    page.evaluate(
                        "(v) => { window.landmarkPose = v; window.landmarkSample = null; }",
                        view_payload(view),
                    )
                    frame = page.wait_for_function(
                        """id => {
                            const sample = window.landmarkSample;
                            if (sample?.poseId !== id || sample.shadowUpdate) return false;
                            const canvas = document.querySelector('canvas[aria-label="交互式三维地球与世界建筑画布"]');
                            return [sample, canvas.toDataURL('image/png')];
                        }""", arg=vid, timeout=30000)
                    sample, data_url = frame.json_value()
                    frame.dispose()
                    if not data_url or "," not in data_url:
                        raise RuntimeError("empty canvas data URL")
                    png = base64.b64decode(data_url.split(",", 1)[1])
                    stats = pixel_stats(png)
                    if stats["blank"]:
                        raise RuntimeError(f"blank frame mean={stats['meanRGB']} std={stats['stdRGB']}")
                    png_path.write_bytes(png)
                    record = {
                        **view,
                        "id": vid,
                        "up": view.get("up", [0, 1, 0]),
                        "screenshot": str(png_path.relative_to(ROUND)).replace("\\", "/"),
                        "bytes": len(png),
                        "sha256": hashlib.sha256(png).hexdigest(),
                        "pixels": stats,
                        "status": "ok",
                        "sample": sample,
                    }
                    records[vid] = record
                    append_record(records_path, record)
                    print(f"[{index + 1}/{len(views)}] ok {vid} ({len(png) // 1024} KB)", flush=True)
                    break
                except Exception as exc:  # noqa: BLE001
                    last_error = f"{type(exc).__name__}: {exc}"
                    print(f"  retry {attempt + 1} {vid}: {last_error}", flush=True)
                    page.wait_for_timeout(350)
            else:
                failed.append({"id": vid, "error": last_error})
                records.pop(vid, None)
                record = {
                    "id": vid,
                    "kind": view.get("kind"),
                    "label": view.get("label"),
                    "target": view.get("target"),
                    "eye": view.get("eye"),
                    "status": "failed",
                    "error": last_error,
                }
                append_record(records_path, record)
                if not args.keep_going:
                    break

        selected = [records[v["id"]] for v in plan if v["id"] in records]
        ok_count = sum(1 for r in selected if r.get("status") == "ok")
        manifest = {
            "schema": 2,
            "planSchema": plan_schema,
            "identity": identity,
            "landmark": args.landmark,
            "phase": args.phase,
            "capturedAt": captured_at,
            "durationSeconds": round(time.time() - started, 2),
            "url": args.url + "#landmarks",
            "browser": browser.version,
            "viewport": page.viewport_size,
            "deviceScaleFactor": 1,
            "reducedMotion": "reduce",
            "source": "WebGL canvas.toDataURL via route-instrumented LandmarksCanvas3D.tsx",
            "canvas": {
                "width": next((r["sample"].get("width") for r in selected if r.get("sample")), None),
                "height": next((r["sample"].get("height") for r in selected if r.get("sample")), None),
            },
            "errors": console_errors,
            "failed": failed,
            "planned": len(plan),
            "captured": ok_count,
            "uniqueImages": len({r["sha256"] for r in selected if r.get("status") == "ok"}),
            "metrics": metrics_summary(selected),
            "views": selected,
        }
        write_json(phase_dir / "manifest.json", manifest)
        if source_revision() != identity['revision']:
            raise SystemExit('Source changed during capture. Rerun capture.')
        print(
            json.dumps(
                {
                    "landmark": args.landmark,
                    "phase": args.phase,
                    "planSchema": plan_schema,
                    "planned": len(views),
                    "captured": ok_count,
                    "failed": len(failed),
                    "errors": len(console_errors),
                    "durationSeconds": manifest["durationSeconds"],
                },
                ensure_ascii=False,
            ),
            flush=True,
        )
        browser.close()

    if failed:
        print("FAILED VIEWS: " + ", ".join(f["id"] + "=" + str(f["error"]) for f in failed), flush=True)
        sys.exit(2)
    if console_errors:
        print("CONSOLE ERRORS: " + " | ".join(console_errors[:10]), flush=True)
        sys.exit(3)


if __name__ == "__main__":
    main()
