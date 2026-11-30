"""Capture repeatable camera views in the normal Vite landmarks route."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
VIEWS = {
    "front": ([3.3, 2.15, 15.5], [-0.12, 3.5, 0]),
    "side": ([15.2, 2.4, -0.1], [-0.12, 3.5, 0]),
    "back": ([-3.2, 2.1, -15.4], [-0.12, 3.5, 0]),
    "top": ([0.0, 14.6, 0.38], [-0.26, 5.0, 0]),
    "low": ([4.6, 0.23, 7.0], [-0.15, 3.25, 0]),
    "portal": ([0.57, 0.43, 2.8], [0.17, 0.77, 0.91]),
    "loggia": ([0.83, 3.09, 2.24], [-0.04, 3.48, 0.83]),
    "belfry": ([0.50, 8.45, 1.74], [-0.38, 6.43, 0]),
}

CASTILLO_VIEWS = {
    "front": ([2.5, 4.3, 13.0], [0, 1.46, 0]),
    "side": ([12.5, 4.8, 3.5], [0, 1.46, 0]),
    "back": ([-2.7, 4.5, -13.0], [0, 1.46, 0]),
    "top": ([.6, 15.5, 3.2], [0, 1.35, 0]),
    "low": ([4.3, .30, 10.1], [0, 1.81, 0]),
    "serpent": ([1.95, .67, 5.35], [.58, .27, 3.57]),
    "portal": ([.38, 3.68, 3.48], [0, 3.33, .81]),
    "masonry": ([4.26, 1.74, 3.77], [1.71, 1.45, 1.76]),
}

SYDNEY_VIEWS = {
    "north": ([0, 2.2, 15.0], [0, 1.28, .15]),
    "west": ([13.8, .92, .85], [0, 1.29, .12]),
    "east": ([-13.8, 2.05, 1.12], [0, 1.26, .06]),
    "south": ([1.05, 1.95, -15], [0, 1.25, -.28]),
    "top": ([0, 15.35, .10], [0, .8, 0]),
    "low": ([7.1, .49, 9.2], [.25, 1.45, .48]),
    "glass": ([1.95, 1.59, 6.4], [1.08, 1.35, 2.22]),
    "shell": ([5.75, 4.15, 2.95], [1.92, 1.95, .74]),
    "stairs": ([.4, 1.24, -6], [0, .32, -2.7]),
}

# The interception is confined to this browser and does not change project sources.
RENDER = "renderer.render(scene, camera);"
PROBE = """
const pose = window.landmarkPose;
if (pose && activeLandmark) {
  camera.position.set(...pose[0]);
  controls.target.set(...pose[1]);
  camera.lookAt(controls.target);
  if (pose[2] !== undefined) {
    camera.fov = pose[2];
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
}
const beforeRender = performance.now();
const shadowUpdate = renderer.shadowMap.needsUpdate;
renderer.render(scene, camera);
const observedId = activeLandmark?.id ?? null;
if (window.landmarkSample?.id !== observedId && window.landmarkClickTime) {
  window.landmarkFirstFrameMs = performance.now() - window.landmarkClickTime;
  window.landmarkFirstSubmitMs = performance.now() - beforeRender;
}
window.landmarkSample = {
  id: observedId,
  position: camera.position.toArray(), target: controls.target.toArray(),
  direction: camera.getWorldDirection(new THREE.Vector3()).toArray(),
  fov: camera.fov, near: camera.near, viewOffset: camera.view, shadowUpdate,
  calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
  geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures,
  time: performance.now(), submitMs: performance.now() - beforeRender,
  azimuth: controls.getAzimuthalAngle()
};
if (window.landmarkFrames) window.landmarkFrames.push(window.landmarkSample);
"""

def instrument(route):
    response = route.fetch()
    source = response.text()
    assert source.count(RENDER) == 1, "Render hook must match exactly once"
    source = source.replace(RENDER, PROBE).replace(
        "renderer.dispose();", "renderer.dispose(); window.landmarkDisposed = (window.landmarkDisposed || 0) + 1;")
    builder = "currentArch = buildArchitectureModel(activeLandmark.id);"
    source = source.replace(builder,
        f"const buildStart = performance.now(); {builder} window.landmarkBuildMs = performance.now() - buildStart;")
    route.fulfill(response=response, body=source)

def snap_canvas(page, path):
    page.locator('canvas[aria-label="交互式三维地球与世界建筑画布"]').screenshot(
        path=path, animations="disabled", timeout=18000)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("phase", choices=["before", "white", "after"])
    parser.add_argument("--url", default="http://127.0.0.1:3000/")
    parser.add_argument("--landmark", choices=["pisa-tower", "chichen-itza", "sydney-opera"], default="pisa-tower")
    args = parser.parse_args()
    landmark = args.landmark
    views = {"pisa-tower": VIEWS, "chichen-itza": CASTILLO_VIEWS, "sydney-opera": SYDNEY_VIEWS}[landmark]
    out = ROOT.parent / landmark / args.phase
    out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        page = browser.new_page(viewport={"width":1440,"height":900}, device_scale_factor=1, reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda error: (errors.append(str(error)), print(error, flush=True)))
        page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
        page.route("**/LandmarksCanvas3D.tsx*", instrument)
        page.goto(args.url + "#landmarks", wait_until="networkidle")
        page.locator(f'[data-landmark-id="{landmark}"]').click()
        page.wait_for_function("(id) => window.landmarkSample?.id === id", arg=landmark)
        if args.phase == "white":
            page.get_by_role("button", name="建筑白模").evaluate("(button) => button.click()")
            page.wait_for_function("""document.querySelector('button[aria-pressed="true"]') !== null""")
        samples = {}
        for name, pose in views.items():
            page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", pose)
            page.wait_for_function("(id) => window.landmarkSample?.id === id", arg=landmark)
            snap_canvas(page, out / f"{name}.png")
            samples[name] = page.evaluate("window.landmarkSample")
            print(args.phase, name, flush=True)
        metadata = {"viewport":page.viewport_size,"browser":browser.version,"views":samples,"errors":errors}
        (out / "cameras.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")
        assert not errors, errors
        browser.close()

if __name__ == "__main__":
    main()
