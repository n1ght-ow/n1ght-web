"""Register the forecourt view and the elevated holdout and capture the same poses on #landmarks."""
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

URN = (0, 38.77, -2.04)
RIGHT_BASE = (11.46, 1.02, .71)
LEFT_BASE = (-11.39, 1.02, .71)
LEFT_UPPER = (-12.29, 31.11, -.04)
RIGHT_UPPER = (12.29, 31.11, -.04)
FORECOURT = [
    ("left outer column foot", LEFT_BASE, (51, 742)),
    ("right outer column foot", RIGHT_BASE, (516, 748)),
    ("stone urn", URN, (292, 182)),
    ("right broken gable eave", RIGHT_UPPER, (503, 221)),
    ("left broken gable eave", LEFT_UPPER, (85, 271)),
    ("lower pediment apex", (-.14, 19.34, .86), (287, 404)),
    ("portal lintel centre", (0, 11.49, -5.28), (301, 558)),
]
HIGH = [
    ("left outer column foot", LEFT_BASE, (288, 778)),
    ("right outer column foot", RIGHT_BASE, (434, 831)),
    ("left broken gable eave", LEFT_UPPER, (281, 607)),
    ("right broken gable eave", RIGHT_UPPER, (446, 651)),
    ("lower pediment apex", (-.14, 19.34, .86), (354, 698)),
    ("right edge of rock canopy cut", (12.45, 39.55, -4.7), (456, 573)),
    ("left edge of rock canopy cut", (-12.45, 39.33, -4.7), (271, 558)),
]


def main():
    out = ROOT / "comparison"
    out.mkdir(exist_ok=True)
    photos = [
        ("forecourt", ROOT / "references/forecourt-bjorgen.jpg", (580, 870), FORECOURT,
         [1.0, .33, 6.5, -1.72, .33, 58], ([-4, .10, 4.1, -2.25, .09, 23], [5, 1.14, 12, -1.08, .64, 93])),
        ("high", ROOT.parent / "research/petra-treasury/references/holdout-petra-from-above.jpg",
         (586, 880), HIGH, [9, 13, 20, -2.02, -.49, 49],
         ([1.3, 6.8, 10, -2.65, -.96, 25], [26, 37, 50, -1.65, -.21, 91])),
    ]
    report = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        for key, file, size, pts, initial, bounds in photos:
            world = np.array([p[1] for p in pts]) / 6.5
            photo = np.array([p[2] for p in pts])
            w, h = size
            project = lambda pose: project_points(world, pose, w, h)
            fit = least_squares(lambda p: (project(p)[0][:4] - photo[:4]).ravel(),
                                initial, bounds=bounds, max_nfev=2400)
            assert fit.success, (key, fit.message)
            projected, forward = project(fit.x)
            camera = [fit.x[:3].tolist(), (fit.x[:3] + 7 * forward).tolist(), fit.x[5]]
            marks = [{"label": label, "photoPx": list(mark), "modelPx": point.round(2).tolist(),
                      "fitted": i < 4, "deltaPx": round(float(np.linalg.norm(point - mark)), 2)}
                     for i, ((label, _, mark), point) in enumerate(zip(pts, projected))]
            overlay(Image.open(file).convert("RGB").resize(size, Image.Resampling.LANCZOS),
                    marks, out / f"{key}-points.png")
            page = browser.new_page(viewport={"width": w, "height": h + 64},
                                    device_scale_factor=1, reduced_motion="reduce")
            page.route("**/LandmarksCanvas3D.tsx*", instrument)
            page.goto("http://127.0.0.1:3000/#landmarks", wait_until="networkidle")
            page.locator('[data-landmark-id="petra-treasury"]').click()
            dossier = page.get_by_role("button", name="收起介绍", exact=True)
            if dossier.is_visible():
                dossier.click()
            page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", camera)
            page.wait_for_function('window.landmarkSample?.id === "petra-treasury"')
            snap_canvas(page, out / f"{key}-model.png")
            report[key] = {"pose": camera, "imageSize": size, "boundReached": fit.active_mask.tolist(),
                           "points": marks, "rendered": page.evaluate("window.landmarkSample")}
            page.close()
        browser.close()
    (out / "registration.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print({key: [p["deltaPx"] for p in val["points"]] for key, val in report.items()})


if __name__ == "__main__":
    main()
