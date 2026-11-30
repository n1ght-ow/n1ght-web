"""Register upper deck and setback silhouettes, with a separate street-level capture."""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.optimize import least_squares
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
sys.path[:0] = [str(ROOT.parent), str(ROOT.parent / "pisa-tower")]
from capture import instrument, snap_canvas
from photo_points import overlay, project_points

U = 8.22 / 443.2


def main():
    top = [
        ("broadcast tip", (0, 8.22, 0), (299, 80)),
        ("86th floor west edge", (-.275, 320.04 * U, -.406), (273, 261)),
        ("86th floor east edge", (-.275, 320.04 * U, .406), (324, 261)),
        ("north shaft west edge at floor 30", (-.410, 113 * U, -.658), (252, 597)),
        ("north shaft east edge at floor 30", (-.410, 113 * U, .658), (344, 594)),
        ("mast/antenna junction", (0, 381 * U + .168, 0), (298, 174)),
        ("72nd floor outer shoulder", (-.410, 266 * U, .658), (341, 353)),
        ("81st floor outer shoulder", (-.372, 300 * U, .575), (336, 301)),
    ]
    independent = [
        ("broadcast tip", (0, 8.22, 0), (514, 113)),
        ("86th floor left outer edge", (-.275, 320.04 * U, .406), (491, 281)),
        ("86th floor right outer edge", (.275, 320.04 * U, -.406), (541, 280)),
        ("72nd floor left shoulder", (-.410, 266 * U, .658), (466, 369)),
        ("72nd floor right shoulder", (.410, 266 * U, -.658), (560, 368)),
        ("mast/antenna junction", (0, 381 * U + .168, 0), (514, 206)),
        ("81st floor left shoulder", (-.372, 300 * U, .575), (478, 321)),
        ("81st floor right shoulder", (.372, 300 * U, -.575), (550, 320)),
    ]
    poses = [
        ("rockefeller", ROOT / "references/top-of-the-rock-2010.jpg", (611, 820), top,
         [-32, 4.3, .8, .01, -.02, 19], ([-55, 3.3, -9, -.45, -.33, 10], [-15, 5.8, 9, .5, .38, 35])),
        ("brooklyn", ROOT.parent / "research/empire-state/references/holdout-empire-state.jpg", (1024, 683), independent,
         [38, .4, 38, -2.3, .14, 22], ([16, .02, 7, -2.9, -.15, 10], [65, 1.9, 65, -1.78, .5, 35])),
    ]
    out = ROOT / "comparison"
    out.mkdir(exist_ok=True)
    report = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        def capture(name, shape, pose):
            w, h = shape
            page = browser.new_page(viewport={"width": w, "height": h + 64}, device_scale_factor=1,
                                    reduced_motion="reduce")
            page.route("**/LandmarksCanvas3D.tsx*", instrument)
            page.goto("http://127.0.0.1:3000/#landmarks", wait_until="networkidle")
            page.locator('[data-landmark-id="empire-state"]').click()
            dossier = page.get_by_role("button", name="收起介绍", exact=True)
            if dossier.is_visible():
                dossier.click()
            page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", pose)
            page.wait_for_function('window.landmarkSample?.id === "empire-state"')
            snap_canvas(page, out / f"{name}-model.png")
            record = page.evaluate("window.landmarkSample")
            page.close()
            return record

        for name, photo, shape, pairs, initial, limits in poses:
            w, h = shape
            world = np.array([point[1] for point in pairs])
            observations = np.array([point[2] for point in pairs])
            projection = lambda p: project_points(world, p, w, h)
            fit = least_squares(lambda p: (projection(p)[0][:5] - observations[:5]).ravel(), initial, bounds=limits)
            assert fit.success
            px, forward = projection(fit.x)
            pose = [fit.x[:3].tolist(), (fit.x[:3] + 9 * forward).tolist(), float(fit.x[5])]
            marks = [{"label": label, "photoPx": list(mark), "modelPx": model.round(2).tolist(),
                      "deltaPx": round(float(np.linalg.norm(model - mark)), 2), "fitted": i < 5}
                     for i, ((label, _, mark), model) in enumerate(zip(pairs, px))]
            source = Image.open(photo).convert("RGB").resize(shape, Image.Resampling.LANCZOS)
            overlay(source, marks, out / f"{name}-points.png")
            report[name] = {"imageSize": shape, "pose": pose, "points": marks, "rendered": capture(name, shape, pose)}
        report["fifth-avenue"] = {"imageSize": [1024, 768], "rendered": capture("fifth-avenue", (1024, 768),
                                    [[0, .035, 2.026], [0, .212, 1.22], 41])}
        browser.close()
    (out / "registration.json").write_text(json.dumps(report, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
