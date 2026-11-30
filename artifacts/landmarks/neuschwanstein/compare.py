"""Register north aerial and independent south photographs and capture the same poses on #landmarks."""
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

NORTH_TOWER = (-46.8, 77.32, -13.57)
SOUTH_TOWER = (-40.32, 65.03, 7.56)
SQUARE = (34.7, 61.39, -15.45)
GATE_NORTH = (62.51, 36.08, -17.58)
GATE_SOUTH = (62.08, 35.45, 16.60)
NORTH = [
    ("north tower finial", NORTH_TOWER, (658, 58)),
    ("square tower roof tip", SQUARE, (269, 141)),
    ("gatehouse north turret", GATE_NORTH, (146, 264)),
    ("west Palas gable", (-64.08, 62.2, 3.35), (792, 207)),
    ("north tower upper collar", (-46.8, 62.31, -18.09), (658, 165)),
    ("courtyard north gable", (-6.5, 38.8, -21.0), (400, 270)),
    ("square tower overhanging floor", (34.7, 49.58, -19.57), (266, 216)),
]
SOUTH = [
    ("north tower finial", NORTH_TOWER, (194, 71)),
    ("square tower roof tip", SQUARE, (452, 175)),
    ("south stair tower finial", SOUTH_TOWER, (245, 136)),
    ("gatehouse south turret", GATE_SOUTH, (582, 271)),
    ("Palas east gable", (-7.87, 60.2, -1.87), (331, 181)),
    ("Bower south gable eaves", (11.5, 26.3, 19.0), (406, 279)),
    ("square tower overhanging floor", (34.7, 49.58, -11.32), (451, 221)),
]


def main():
    out = ROOT / "comparison"
    out.mkdir(exist_ok=True)
    photos = [
        ("north", ROOT / "references/north-aerial-2023.jpg", (960, 597), NORTH,
         [-10, 9, -21, 1.13, -.32, 22], ([-28, 3.3, -60, .75, -.70, 10], [2.5, 24, -5.5, 1.87, -.02, 60])),
        ("south", ROOT.parent / "research/neuschwanstein/references/holdout-neuschwanstein-south.jpg",
         (720, 482), SOUTH, [-3.5, 3.3, 16, -1.36, -.09, 29],
         ([-25, 1.8, 5.5, -2.06, -.43, 10], [7.0, 10, 46, -.65, .11, 64])),
    ]
    report = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        for key, file, size, pts, initial, bounds in photos:
            world = np.array([p[1] for p in pts]) / 20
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
            page.locator('[data-landmark-id="neuschwanstein"]').click()
            dossier = page.get_by_role("button", name="收起介绍", exact=True)
            if dossier.is_visible():
                dossier.click()
            page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", camera)
            page.wait_for_function('window.landmarkSample?.id === "neuschwanstein"')
            snap_canvas(page, out / f"{key}-model.png")
            report[key] = {"pose": camera, "imageSize": size, "boundReached": fit.active_mask.tolist(),
                           "points": marks, "rendered": page.evaluate("window.landmarkSample")}
            page.close()
        browser.close()
    (out / "registration.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print({key: [p["deltaPx"] for p in val["points"]] for key, val in report.items()})


if __name__ == "__main__":
    main()
