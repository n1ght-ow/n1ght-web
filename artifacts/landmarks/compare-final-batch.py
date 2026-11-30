"""Register the primary views and reproduce the independent directions in #landmarks."""
import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "pisa-tower"))
from capture import instrument, snap_canvas
from photo_points import overlay, project_points
from playwright.sync_api import sync_playwright

CASES = {
    "white-house": {
        "photo": "south-2006.jpg",
        "seed": [-.23, .57, 14, -np.pi / 2, .039, 23],
        "bounds": ([-2.3, .05, 6.5, -1.96, -.20, 8], [2.3, 2.2, 65, -1.19, .25, 55]),
        "fitted": 6,
        "points": [
            ("left spring of portico cornice", (-1.10, 1.89, 1.27), (425, 391)),
            ("right spring of portico cornice", (1.10, 1.89, 1.27), (799, 393)),
            ("centre-left column capital", (-.268, 1.735, 2.192), (583, 422)),
            ("centre-right column capital", (.268, 1.735, 2.192), (659, 423)),
            ("centre-left column shaft foot", (-.268, .66, 2.192), (583, 606)),
            ("centre-right column shaft foot", (.268, .66, 2.192), (661, 607)),
            ("right main cornice end", (2.56, 1.895, 1.305), (1118, 393)),
            ("Truman Balcony centre floor", (0, 1.225, 2.26), (622, 508)),
            ("lower centre portal at lawn", (0, .105, 2.28), (620, 695)),
        ],
        "holdout": ("holdout-north-facade-2007.jpg",
                    [[-.10, .76, -13.3], [0, 1.25, -1.64], 19]),
    },
    "brasilia-cathedral": {
        "photo": "shell-2020.jpg",
        "seed": [-.45, .60, -9.8, np.pi / 2, .15, 39],
        "bounds": ([-2.5, .16, -32, 1.12, -.14, 15], [1.5, 2.5, -5.6, 2.03, .37, 64]),
        "fitted": 5,
        "points": [
            ("leftmost concrete foot", (2.05, .300, 0), (17, 1080)),
            ("rightmost concrete foot", (-2.95, .300, 0), (1243, 1098)),
            ("foremost concrete foot", (-.45, .300, -2.50), (665, 1100)),
            ("foremost crown tip", (-.45, 2.800, -.958), (652, 447)),
            ("next crown tip right", (-.817, 2.800, -.885), (740, 455)),
            ("cross tip", (-.45, 3.290, 0), (645, 343)),
            ("cross arm intersection", (-.45, 3.040, 0), (645, 394)),
            ("left adjacent concrete foot", (.5067, .300, -2.3097), (319, 1091)),
            ("right adjacent concrete foot", (-1.4067, .300, -2.3097), (1003, 1101)),
        ],
        "holdout": ("holdout-high-oblique-2023.jpg",
                    [[17.5, 6.7, 12], [.1, 1.0, 1.0], 21]),
    },
    "great-mosque-djenne": {
        "photo": "qibla-2021.jpg",
        "seed": [4.0, 1.45, 11, -1.95, .09, 25],
        "bounds": ([-1, .45, 5, -2.53, -.28, 8], [20, 4.0, 43, -1.38, .26, 66]),
        "fitted": 5,
        "points": [
            ("left tower upper shoulder", (-1.31, 1.50, 2.472), (358, 98)),
            ("middle tower upper shoulder", (0, 1.67, 2.472), (553, 64)),
            ("right tower upper shoulder", (1.31, 1.527, 2.472), (799, 68)),
            ("central tower front foot", (0, .30, 2.66), (543, 339)),
            ("left corner wall foot", (-2.495, .30, 2.43), (223, 320)),
            ("right tower front foot", (1.31, .30, 2.66), (793, 347)),
            ("left finial", (-1.31, 1.73, 2.277), (360, 46)),
            ("right corner finial", (2.495, 1.50, 2.30), (1064, 91)),
        ],
        "holdout": ("holdout-southeast-corner-2007.jpg",
                    [[-7.65, 1.17, 5.9], [-.75, 1.02, 1.0], 34]),
    },
}


def register(case, photo, out):
    world = np.array([point[1] for point in case["points"]])
    picks = np.array([point[2] for point in case["points"]])
    fitted = case["fitted"]
    fit = least_squares(
        lambda p: (project_points(world, p, *photo.size)[0][:fitted] - picks[:fitted]).ravel(),
        case["seed"], bounds=case["bounds"], max_nfev=3000,
    )
    assert fit.success, fit.message
    projected, forward = project_points(world, fit.x, *photo.size)
    pose = [fit.x[:3].tolist(), (fit.x[:3] + 6 * forward).tolist(), fit.x[5]]
    points = [
        {"label": label, "world": xyz, "photoPx": pick, "modelPx": model.round(2).tolist(),
         "fitted": i < fitted, "deltaPx": round(float(np.linalg.norm(model - pick)), 2)}
        for i, ((label, xyz, pick), model) in enumerate(zip(case["points"], projected))
    ]
    overlay(photo, points, out / "primary-points.png")
    return {"pose": pose, "imageSize": photo.size, "boundReached": fit.active_mask.tolist(),
            "photo": case["photo"], "points": points}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--landmarks", nargs="+", choices=list(CASES))
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        for landmark in args.landmarks or CASES:
            case = CASES[landmark]
            folder = ROOT / landmark
            out = folder / "comparison"
            out.mkdir(exist_ok=True)
            primary = Image.open(folder / "references" / case["photo"]).convert("RGB")
            holdout, pose = case["holdout"]
            with Image.open(ROOT / "research" / landmark / "references" / holdout) as photo:
                ratio = min(1, 1280 / photo.width)
                holdout_size = (round(photo.width * ratio), round(photo.height * ratio))
            report = {
                "primary": register(case, primary, out),
                "holdout": {"pose": pose, "imageSize": holdout_size, "photo": holdout,
                            "method": "Independent photo, approximate view direction only"},
            }
            for label, entry in report.items():
                width, height = entry["imageSize"]
                page = browser.new_page(viewport={"width": width, "height": height + 64},
                                        device_scale_factor=1, reduced_motion="reduce")
                page.route("**/LandmarksCanvas3D.tsx*", instrument)
                page.goto("http://127.0.0.1:3000/#landmarks", wait_until="networkidle")
                page.locator(f'[data-landmark-id="{landmark}"]').click()
                dossier = page.get_by_role("button", name="收起介绍", exact=True)
                if dossier.is_visible():
                    dossier.click()
                page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", entry["pose"])
                page.wait_for_function("(id) => window.landmarkSample?.id === id", arg=landmark)
                snap_canvas(page, out / f"{label}-model.png")
                entry["rendered"] = page.evaluate("window.landmarkSample")
                page.close()
            (out / "registration.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
            print(landmark, [(point["fitted"], point["deltaPx"]) for point in report["primary"]["points"]])
        browser.close()


if __name__ == "__main__":
    main()
