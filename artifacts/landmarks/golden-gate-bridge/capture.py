"""Rephotograph the bridge in the normal Vite page, using the Pisa probe."""
import argparse
import importlib.util
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("landmarks_capture_probe", ROOT.parent / "pisa-tower" / "capture.py")
probe = importlib.util.module_from_spec(spec)
spec.loader.exec_module(probe)
instrument, snap_canvas = probe.instrument, probe.snap_canvas

ID = "golden-gate-bridge"
# Same compass directions and subjects. The old model distorted all three axes;
# local poses are remapped from the corresponding old tower/deck/cable nodes.
VIEWS = {
    "V01-battery-east": (([-10, 4.6, 7.8], [0, 1.25, 0]), ([-10, 3.65, 7.8], [0, .47, 0])),
    "V03-west": (([.8, 2.55, -14.5], [0, 1.65, 0]), ([.8, 1.23, -14.5], [0, .52, 0])),
    "V04-north": (([10.5, 1.1, 6], [0, 1.4, 0]), ([10.5, .95, 6], [0, .48, 0])),
    "V05-top": (([.4, 15, .9], [0, 1.2, 0]), ([.4, 15, .9], [0, .38, 0])),
    "V02-fort-point": (([-4.45, .13, 1.14], [-2.15, 1.55, 0]), ([-4.55, .053, .48], [-3.05, .53, 0])),
    "V06-portal": (([-3.85, 1.43, .85], [-2.38, 2.28, 0]), ([-4.28, .45, .29], [-3.20, .75, 0])),
    "V07-band": (([-1.58, 1.23, .72], [-1.36, 2.0, .44]), ([-2.39, .46, .16], [-2.21, .776, .0686])),
    "V08-anchor": (([-3.55, 1.88, 1.24], [-4.35, 1.17, .39]), ([-4.45, .69, .32], [-5.02, .29, .067])),
    "V06-saddle": (([-2.72, 3.94, .77], [-2.38, 3.72, .44]), ([-3.39, 1.24, .19], [-3.20, 1.135, .0686])),
    "V02-underdeck": (([-1.88, .58, .71], [-2.38, .83, 0]), ([-2.79, .24, .21], [-3.2, .28, 0])),
}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("phase", choices=["before", "white", "after"])
    parser.add_argument("--url", default="http://127.0.0.1:3000/")
    args = parser.parse_args()
    output = ROOT / args.phase
    output.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        page = browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1,
                                reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
        page.on("response", lambda response: errors.append(response.url) if response.status >= 400 else None)
        page.route("**/LandmarksCanvas3D.tsx*", instrument)
        page.goto(args.url + "#landmarks", wait_until="networkidle")
        page.locator(f'[data-landmark-id="{ID}"]').click()
        page.wait_for_function("(id) => window.landmarkSample?.id === id", arg=ID)
        page.get_by_role("button", name="收起介绍", exact=True).click()
        if args.phase == "white":
            white = page.get_by_role("button", name="建筑白模", exact=True)
            white.click()
            assert white.get_attribute("aria-pressed") == "true"
        samples = {}
        for name, poses in VIEWS.items():
            pose = poses[0 if args.phase == "before" else 1]
            page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", pose)
            page.wait_for_function("(id) => window.landmarkSample?.id === id", arg=ID)
            snap_canvas(page, output / f"{name}.png")
            samples[name] = page.evaluate("window.landmarkSample")
            print(args.phase, name, flush=True)
        report = {"viewport": page.viewport_size, "dpr": page.evaluate("devicePixelRatio"),
                  "browser": browser.version, "views": samples, "errors": errors}
        (output / "cameras.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    main()
