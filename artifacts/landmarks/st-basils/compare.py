"""Register Red Square and south views; reproduce the belfry study."""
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

CENTRE = (0, 6, 0)
WEST = (-1.54, 4.24, -.01)
NORTH = (.04, 4.10, -1.64)
SOUTH = (.06, 4.56, 1.69)
EAST = (1.93, 4.32, .01)
BELL = (2.43, 3.762, 1.76)

RED_SQUARE = [
    ("Intercession cross", CENTRE, (279, 79)),
    ("Cyprian and Justinia cross", NORTH, (203, 210)),
    ("Trinity cross", EAST, (116, 264)),
    ("Entry into Jerusalem cross", WEST, (409, 246)),
    ("north double-tent apex", (-1.76, 1.87, -2.41), (390, 482)),
    ("Gregory cross", (-.76, 3.276, -.99), (334, 301)),
    ("central tent shoulder", (0, 3.35, 0), (276, 289)),
]
SOUTH_VIEW = [
    ("Intercession cross", CENTRE, (341, 104)),
    ("Nicholas cross", SOUTH, (409, 263)),
    ("Entry into Jerusalem cross", WEST, (218, 286)),
    ("Trinity cross", EAST, (493, 300)),
    ("belfry cross", BELL, (641, 371)),
    ("central gold onion base", (0, 5.55, 0), (340, 180)),
    ("belfry open tier spring", (2.65, 2.07, 2.08), (653, 568)),
]


def main():
    out = ROOT / "comparison"
    out.mkdir(exist_ok=True)
    poses = [
        ("red-square", ROOT / "references/red-square-2009.jpg", (531, 850), RED_SQUARE,
         [-7.5, .24, -13, .99, .18, 31], ([-22, -.3, -30, .5, -.04, 12], [-1.0, .62, -5.5, 1.55, .45, 62])),
        ("south", ROOT.parent / "research/st-basils/references/holdout-st-basils-se.jpg",
         (782, 800), SOUTH_VIEW, [-7, .15, 12, -.99, .16, 33],
         ([-16, -.6, 5.5, -1.55, -.08, 17], [-.4, .65, 26, -.23, .48, 65])),
    ]
    report = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        def capture(name, size, pose):
            w, h = size
            page = browser.new_page(viewport={"width": w, "height": h + 64},
                                    device_scale_factor=1, reduced_motion="reduce")
            page.route("**/LandmarksCanvas3D.tsx*", instrument)
            page.goto("http://127.0.0.1:3000/#landmarks", wait_until="networkidle")
            page.locator('[data-landmark-id="st-basils"]').click()
            dossier = page.get_by_role("button", name="收起介绍", exact=True)
            if dossier.is_visible():
                dossier.click()
            page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", pose)
            page.wait_for_function('window.landmarkSample?.id === "st-basils"')
            snap_canvas(page, out / f"{name}-model.png")
            sample = page.evaluate("window.landmarkSample")
            page.close()
            return sample

        for name, file, size, pts, initial, limits in poses:
            world = np.array([p[1] for p in pts])
            photo = np.array([p[2] for p in pts])
            project = lambda pose: project_points(world, pose, *size)
            fit = least_squares(lambda p: (project(p)[0][:4] - photo[:4]).ravel(), initial,
                                bounds=limits, max_nfev=1900)
            assert fit.success, (name, fit.message)
            positions, forward = project(fit.x)
            pose = [fit.x[:3].tolist(), (fit.x[:3] + 7 * forward).tolist(), fit.x[5]]
            marks = [{"label": label, "photoPx": list(mark), "modelPx": pixel.round(2).tolist(),
                      "fitted": i < 4, "deltaPx": round(float(np.linalg.norm(pixel - mark)), 2)}
                     for i, ((label, _, mark), pixel) in enumerate(zip(pts, positions))]
            overlay(Image.open(file).convert("RGB").resize(size, Image.Resampling.LANCZOS),
                    marks, out / f"{name}-points.png")
            report[name] = {"pose": pose, "imageSize": size, "boundReached": fit.active_mask.tolist(),
                            "points": marks, "rendered": capture(name, size, pose)}
        pose = [[5.45, .36, 5.57], [2.43, 2.01, 1.76], 48]
        report["belfry"] = {"pose": pose, "rendered": capture("belfry", (660, 1040), pose)}
        browser.close()
    (out / "registration.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print({name: [p["deltaPx"] for p in data["points"]] for name, data in report.items() if "points" in data})


if __name__ == "__main__":
    main()
