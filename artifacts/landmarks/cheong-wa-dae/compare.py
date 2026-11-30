"""Register the entrance and independent oblique photographs against the live model."""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parent
sys.path[:0] = [str(ROOT.parent), str(ROOT.parent / "pisa-tower")]
from capture import instrument, snap_canvas
from photo_points import overlay, project_points

FRONT = [
    ("outer west porch column foot", (-.79, .176, 2.011), (327, 429)),
    ("outer east porch column foot", (.79, .176, 2.011), (614, 427)),
    ("right main ridge crest", (1.735, 1.842, -.18), (706, 135)),
    ("west porch ridge crest", (-.610, 1.092, 1.80), (355, 246)),
    ("east porch ridge crest", (.610, 1.092, 1.80), (585, 245)),
    ("porch eave midpoint", (0, .695, 2.309), (480, 323)),
    ("main eave midpoint", (0, 1.278, 1.627), (480, 206)),
    ("center east porch column foot", (.29, .176, 2.011), (539, 428)),
]
OBLIQUE = [
    ("west main ridge crest", (-1.735, 1.842, -.18), (402, 479)),
    ("east main ridge crest", (1.735, 1.842, -.18), (712, 501)),
    ("main west eave corner", (-2.52, 1.407, 1.627), (333, 519)),
    ("main east eave corner", (2.52, 1.407, 1.627), (837, 544)),
    ("west wing south crest", (-3.62, 1.323, 1.584), (218, 451)),
    ("east wing south crest", (3.62, 1.323, 1.584), (1035, 508)),
    ("east wing south eave corner", (4.665, .836, 2.020), (1170, 574)),
]


def main():
    output = ROOT / "comparison"
    output.mkdir(exist_ok=True)
    photos = [
        ("front", ROOT / "references/south-2024.jpg", (960, 640), FRONT,
         [0, .13, 8.5, -1.57, .01, 31],
         ([-1.5, .055, 4.8, -1.77, -.30, 14], [1.5, .36, 20, -1.38, .34, 65])),
        ("oblique", ROOT.parent / "research/cheong-wa-dae/references/holdout-cheong-wa-dae.jpg",
         (1280, 960), OBLIQUE, [-6.7, .13, 10.5, -1.03, .025, 45],
         ([-24, .045, 4.5, -1.67, -.33, 18], [-.20, .65, 28, -.48, .38, 72])),
    ]
    report = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        for key, file, size, points, start, bounds in photos:
            world = np.array([p[1] for p in points])
            marks = np.array([p[2] for p in points])
            w, h = size
            fit = least_squares(lambda p: (project_points(world, p, w, h)[0][:4] - marks[:4]).ravel(),
                                start, bounds=bounds, max_nfev=2400)
            assert fit.success, (key, fit.message)
            projected, forward = project_points(world, fit.x, w, h)
            pose = [fit.x[:3].tolist(), (fit.x[:3] + 7 * forward).tolist(), fit.x[5]]
            annotation = [
                {"label": label, "world": xyz, "photoPx": mark, "modelPx": point.round(2).tolist(),
                 "fitted": i < 4, "deltaPx": round(float(np.linalg.norm(point - mark)), 2)}
                for i, ((label, xyz, mark), point) in enumerate(zip(points, projected))
            ]
            overlay(Image.open(file).convert("RGB"), annotation, output / f"{key}-points.png")
            page = browser.new_page(viewport={"width": w, "height": h + 64},
                                    device_scale_factor=1, reduced_motion="reduce")
            page.route("**/LandmarksCanvas3D.tsx*", instrument)
            page.goto("http://127.0.0.1:3000/#landmarks", wait_until="networkidle")
            page.locator('[data-landmark-id="cheong-wa-dae"]').click()
            dossier = page.get_by_role("button", name="收起介绍", exact=True)
            if dossier.is_visible():
                dossier.click()
            page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", pose)
            page.wait_for_function('window.landmarkSample?.id === "cheong-wa-dae"')
            snap_canvas(page, output / f"{key}-model.png")
            report[key] = {"pose": pose, "imageSize": size, "boundReached": fit.active_mask.tolist(),
                           "points": annotation, "rendered": page.evaluate("window.landmarkSample")}
            page.close()
        browser.close()
    (output / "registration.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print({key: [point["deltaPx"] for point in value["points"]] for key, value in report.items()})


if __name__ == "__main__":
    main()
