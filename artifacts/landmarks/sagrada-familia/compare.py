"""Register the August East view and repeat separate portal and apse studies."""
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

U = 8.2 / 172.5
SIZE = (675, 900)
POINTS = [
    ("Jesus cross top", (0, 172.5, 0), (357, 42)),
    ("Barnabas pinnacle", (29.7, 100, 14.5), (292, 178)),
    ("Simon pinnacle", (29.05, 107, 4.8), (331, 152)),
    ("Jude pinnacle", (29.05, 107, -4.9), (398, 150)),
    ("Matthias pinnacle", (29.7, 99, -14.6), (432, 181)),
    ("Mary star centre", (0, 134.81, -23.5), (442, 153)),
    ("outermost upper nave gable pinnacle", (12.8, 57.5, 37.5), (145, 382)),
    ("next upper nave gable pinnacle", (12.8, 57.5, 30), (178, 384)),
]


def main():
    world = np.array([row[1] for row in POINTS]) * U
    photo = np.array([row[2] for row in POINTS])
    project = lambda p: project_points(world, p, *SIZE)
    guess = [6.5, .15, 2.5, -2.82, .38, 65]
    limits = ([3.5, .04, -2, -3.4, .02, 35], [16, .48, 7, -2.25, .72, 105])
    fit = least_squares(lambda p: (project(p)[0][:6] - photo[:6]).ravel(), guess, bounds=limits)
    assert fit.success
    pixels, forward = project(fit.x)
    pose = [fit.x[:3].tolist(), (fit.x[:3] + 5 * forward).tolist(), float(fit.x[5])]
    marks = [{"label": label, "photoPx": list(mark), "modelPx": model.round(2).tolist(),
              "deltaPx": round(float(np.linalg.norm(model - mark)), 2), "fitted": i < 6}
             for i, ((label, _, mark), model) in enumerate(zip(POINTS, pixels))]
    out = ROOT / "comparison"
    out.mkdir(exist_ok=True)
    src = ROOT.parent / "research/sagrada-familia/references/holdout-sagrada-familia.jpg"
    overlay(Image.open(src).convert("RGB").resize(SIZE, Image.Resampling.LANCZOS), marks, out / "east-points.png")
    studies = {
        "east": (SIZE, pose),
        "nativity": ((630, 850), [[3.4, .32, .22], [1.51, 1.46, 0], 68]),
        "apse": ((1080, 810), [[-1.6, .16, -4.50], [0, 1.85, -1.07], 62]),
        "passion": ((1000, 820), [[-5.2, .28, -.78], [-1.52, 1.33, 0], 44]),
    }
    report = {"eastFit": {"points": marks, "boundReached": fit.active_mask.tolist()}, "captures": {}}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        for name, (size, camera) in studies.items():
            width, height = size
            page = browser.new_page(viewport={"width": width, "height": height + 64},
                                    device_scale_factor=1, reduced_motion="reduce")
            page.route("**/LandmarksCanvas3D.tsx*", instrument)
            page.goto("http://127.0.0.1:3000/#landmarks", wait_until="networkidle")
            page.locator('[data-landmark-id="sagrada-familia"]').click()
            dossier = page.get_by_role("button", name="收起介绍", exact=True)
            if dossier.is_visible():
                dossier.click()
            page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", camera)
            page.wait_for_function('window.landmarkSample?.id === "sagrada-familia"')
            snap_canvas(page, out / f"{name}-model.png")
            report["captures"][name] = {"imageSize": list(size), "pose": camera,
                                         "rendered": page.evaluate("window.landmarkSample")}
            page.close()
        browser.close()
    (out / "registration.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report["eastFit"]))


if __name__ == "__main__":
    main()
