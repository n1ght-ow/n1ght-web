"""Register southwest and independent north photographs against the live model."""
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

SOUTHWEST = [
    ("highest canopy finial", (-.46, 115.703 / 28, -.84), (398, 83)),
    ("west  upper block near roof corner", (-3.77, 3.35, -.04), (307, 85)),
    ("east edge of upper red palace", (.20, 3.80, -.08), (557, 115)),
    ("east white palace roof shoulder", (2.99, 3.13, .75), (711, 198)),
    ("west white lower cornice end", (-4.10, 2.84, .76), (282, 123)),
    ("eastern court outer edge", (3.275, 2.18, 2.13), (785, 277)),
    ("red hall south cornice east edge", (.92, 3.62, .51), (565, 139)),
]
NORTH = [
    ("east shoulder of northeast white return", (3.11, 3.29, -2.27), (390, 179)),
    ("east shoulder of central north return", (1.62, 3.32, -2.40), (590, 177)),
    ("west flank far roof corner", (-4.08, 2.84, -2.12), (885, 217)),
    ("earth and central white wall joint", (.20, 2.02, -2.43), (645, 296)),
    ("step between central white return and west flank", (-1.04, 3.27, -2.40), (696, 199)),
    ("east side of the visible rocky ridge", (2.73, 1.20, -2.42), (479, 330)),
]


def main():
    output = ROOT / "comparison"
    output.mkdir(exist_ok=True)
    photos = [
        ("southwest", ROOT / "references/southwest-2006.jpg", (1120, 746), SOUTHWEST,
         [-9.6, 1.3, 7.8, -.67, .16, 39],
         ([-36, .03, 3.8, -1.30, -.08, 15], [-3, 2.8, 29, -.25, .46, 78])),
        ("north", ROOT.parent / "research/potala-palace/references/holdout-potala-rear.jpg",
         (1120, 776), NORTH, [3.6, .42, -9.8, 1.88, .12, 42],
         ([-8.0, .03, -33, .95, -.12, 16], [13., 1.7, -4.6, 2.65, .51, 78])),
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
            page.locator('[data-landmark-id="potala-palace"]').click()
            dossier = page.get_by_role("button", name="收起介绍", exact=True)
            if dossier.is_visible():
                dossier.click()
            page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", pose)
            page.wait_for_function('window.landmarkSample?.id === "potala-palace"')
            snap_canvas(page, output / f"{key}-model.png")
            report[key] = {"pose": pose, "imageSize": size, "boundReached": fit.active_mask.tolist(),
                           "points": annotation, "rendered": page.evaluate("window.landmarkSample")}
            page.close()
        browser.close()
    (output / "registration.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print({key: [point["deltaPx"] for point in value["points"]] for key, value in report.items()})


if __name__ == "__main__":
    main()
