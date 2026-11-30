"""Register reference coordinates without republishing the source photographs."""
import json
import argparse
import sys
from pathlib import Path

import numpy as np
from playwright.sync_api import sync_playwright
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parent
sys.path[:0] = [str(ROOT.parent), str(ROOT.parent / "pisa-tower")]
from capture import instrument, snap_canvas
from photo_points import project_points

HISTORIC = [
    ("pinnacle tip", (0, 8.28, 0), (384, 65)),
    ("lowest visible part of the telescoping needle", (0, 7.339, 0), (385, 115)),
    ("tower axis at the visible plinth line", (0, .09, 0), (382, 474)),
    ("right upper shoulder", (.091, 4.517, -.064), (395, 257)),
    ("left plant belt", (-.095, 5.2, .057), (372, 226)),
    ("left lower shoulder", (-.18, 3.46, -.091), (363, 306)),
]
STATION = [
    ("pinnacle tip", (0, 8.28, 0), (286, 9)),
    ("tower axis near the lowest visible floors", (0, .43, 0), (251, 297)),
    ("outer shoulder at the steel transition", (.065, 6.016, .039), (282, 80)),
    ("left wing shoulder", (-.19, 3.180, -.09), (236, 191)),
    ("left low shoulder", (-.32, 1.773, -.182), (226, 242)),
    ("left high plant belt", (-.11, 4.66, .033), (254, 138)),
]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://127.0.0.1:3000/")
    args = parser.parse_args()
    out = ROOT / "comparison"
    out.mkdir(exist_ok=True)
    photos = [
        ("historic", (750, 500), HISTORIC, [-9, .025, -5, .40, .38, 48],
          ([-45, .0, -40, -.3, .09, 16], [3, .90, 10, 1.75, .64, 91])),
        ("station", (750, 422), STATION, [-5, .026, -5, .75, .43, 60],
          ([-32, .00, -26, .14, .13, 27], [2, .85, -.2, 1.55, .82, 107])),
    ]
    report = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        for key, size, pts, initial, bounds in photos:
            world = np.array([p[1] for p in pts])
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
            page = browser.new_page(viewport={"width": w, "height": h + 64},
                                    device_scale_factor=1, reduced_motion="reduce")
            page.route("**/LandmarksCanvas3D.tsx*", instrument)
            page.goto(args.url + "#landmarks", wait_until="networkidle")
            page.locator('[data-landmark-id="burj-khalifa"]').click()
            dossier = page.get_by_role("button", name="收起介绍", exact=True)
            if dossier.is_visible():
                dossier.click()
            page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", camera)
            page.wait_for_function('window.landmarkSample?.id === "burj-khalifa"')
            snap_canvas(page, out / f"{key}-model.png")
            report[key] = {"pose": camera, "imageSize": size, "boundReached": fit.active_mask.tolist(),
                           "points": marks, "rendered": page.evaluate("window.landmarkSample")}
            page.close()
        browser.close()
    (out / "registration.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print({key: [p["deltaPx"] for p in val["points"]] for key, val in report.items()})


if __name__ == "__main__":
    main()
