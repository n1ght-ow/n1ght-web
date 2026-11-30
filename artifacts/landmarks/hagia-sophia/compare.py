"""Register two west-side photographs and capture the same poses on #landmarks."""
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

DOME = (0, 58.9, 0)
NW = (-44.9, 60, -37.3)
SW = (-43.8, 60, 36.2)
NE = (34.3, 62.6, -37.7)
SE = (39.0, 57.9, 31.9)
WEST = [
    ("northwest tip", NW, (99, 90)),
    ("southwest tip", SW, (348, 80)),
    ("southeast tip", SE, (634, 116)),
    ("main alem", DOME, (383, 138)),
    ("west half-dome shoulder", (-31, 27.46, 0), (277, 262)),
    ("southwest balcony edge", (-43.8, 41.45, 38.45), (362, 187)),
    ("southeast balcony", (39.0, 39.95, 31.9), (634, 210)),
]
NORTHWEST = [
    ("northwest tip", NW, (147, 85)),
    ("northeast tip", NE, (171, 313)),
    ("southeast tip", SE, (533, 320)),
    ("main alem", DOME, (383, 276)),
    ("west lunette apex", (-34.84, 23.48, -.13), (402, 428)),
    ("drum left shoulder", (-3.6, 44.56, -15.95), (294, 363)),
    ("northwest balcony", (-44.9, 41.45, -37.3), (144, 254)),
]


def main():
    out = ROOT / "comparison"
    out.mkdir(exist_ok=True)
    photos = [
        ("west", ROOT / "references/west-2012.jpg", (760, 505), WEST,
         [-12, 1.55, 8, -.57, -.015, 27], ([-60, .25, 2, -1.12, -.32, 10], [-5, 3.5, 30, -.06, .24, 66])),
        ("northwest", ROOT.parent / "research/hagia-sophia/references/holdout-hagia-sophia-nw.jpg",
         (760, 584), NORTHWEST, [-13, .22, -6, .38, .05, 28],
         ([-55, -.2, -22, .0, -.2, 9], [-5, 3.25, -.3, .93, .35, 65])),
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
            page.locator('[data-landmark-id="hagia-sophia"]').click()
            dossier = page.get_by_role("button", name="收起介绍", exact=True)
            if dossier.is_visible():
                dossier.click()
            page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", camera)
            page.wait_for_function('window.landmarkSample?.id === "hagia-sophia"')
            snap_canvas(page, out / f"{key}-model.png")
            report[key] = {"pose": camera, "imageSize": size, "boundReached": fit.active_mask.tolist(),
                           "points": marks, "rendered": page.evaluate("window.landmarkSample")}
            page.close()
        browser.close()
    (out / "registration.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print({key: [p["deltaPx"] for p in val["points"]] for key, val in report.items()})


if __name__ == "__main__":
    main()
