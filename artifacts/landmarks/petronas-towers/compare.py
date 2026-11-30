"""Estimate cameras for the park-side and high crown views."""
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

UNIT = 8.22 / 451.9
AXIS = 1.02704674 / UNIT
PARK = [
    ("west spire tip", (-AXIS, 451.9, 0), (193, 251)),
    ("east spire tip", (AXIS, 451.9, 0), (284, 248)),
    ("west bridge end", (-29.22, 179.45, 2.645), (208, 454)),
    ("east bridge end", (29.22, 179.45, 2.645), (269, 452)),
    ("arch crown", (0, 169.31, 2.03), (239, 467)),
    ("west brace foot", (-29.55, 122, 2.06), (211, 521)),
    ("east brace foot", (29.55, 122, 2.06), (270, 520)),
]
CROWN = [
    ("spire ball tip", (AXIS, 451.9, 0), (272, 26)),
    ("ring-ball centre", (AXIS, 402.88, 0), (272, 195)),
    ("outer cone shoulder left", (AXIS - 12.5, 361.91, 0), (216, 335)),
    ("outer cone shoulder right", (AXIS + 12.5, 361.91, 0), (327, 335)),
    ("ring-ball left silhouette", (AXIS - 3.05, 402.88, 0), (260, 195)),
    ("ring-ball right silhouette", (AXIS + 3.05, 402.88, 0), (284, 195)),
    ("next lower setback left", (AXIS - 15.4, 348.83, 0), (206, 419)),
    ("next lower setback right", (AXIS + 15.4, 348.83, 0), (338, 419)),
]


def main():
    out = ROOT / "comparison"
    out.mkdir(exist_ok=True)
    studies = [
        ("park", ROOT / "references/park-2020.jpg", (450, 1000), PARK, 4,
         [0, .10, 14., -1.59, .28, 68], ([-4, .03, 6, -2.08, -.1, 35], [4, .45, 26, -1.1, .60, 112])),
        ("crown", ROOT.parent / "research/petronas-towers/references/holdout-petronas-crown.jpg",
         (550, 824), CROWN, 4, [1.65, 7.7, 2.4, -1.88, -.14, 43],
         ([.10, 6.15, 1.3, -2.5, -.65, 23], [3.6, 8.5, 5.8, -.85, .25, 70])),
    ]
    report = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        def capture(name, size, pose):
            w, h = size
            page = browser.new_page(viewport={"width": w, "height": h + 64}, device_scale_factor=1,
                                    reduced_motion="reduce")
            page.route("**/LandmarksCanvas3D.tsx*", instrument)
            page.goto("http://127.0.0.1:3000/#landmarks", wait_until="networkidle")
            page.locator('[data-landmark-id="petronas-towers"]').click()
            dossier = page.get_by_role("button", name="收起介绍", exact=True)
            if dossier.is_visible():
                dossier.click()
            page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", pose)
            page.wait_for_function('window.landmarkSample?.id === "petronas-towers"')
            snap_canvas(page, out / f"{name}-model.png")
            sample = page.evaluate("window.landmarkSample")
            page.close()
            return sample

        for name, file, size, points, fitted, initial, limits in studies:
            world = np.array([p[1] for p in points]) * UNIT
            photo = np.array([p[2] for p in points])
            project = lambda pose: project_points(world, pose, *size)
            fit = least_squares(lambda pose: (project(pose)[0][:fitted] - photo[:fitted]).ravel(),
                                initial, bounds=limits, max_nfev=2300)
            assert fit.success, (name, fit.message)
            px, forward = project(fit.x)
            pose = [fit.x[:3].tolist(), (fit.x[:3] + forward * (5 if name == "park" else 2.5)).tolist(), fit.x[5]]
            marks = [{"label": row[0], "photoPx": list(row[2]), "modelPx": screen.round(2).tolist(),
                      "deltaPx": round(float(np.linalg.norm(screen - row[2])), 2), "fitted": i < fitted}
                     for i, (row, screen) in enumerate(zip(points, px))]
            overlay(Image.open(file).convert("RGB").resize(size, Image.Resampling.LANCZOS), marks,
                    out / f"{name}-points.png")
            report[name] = {"imageSize": size, "boundReached": fit.active_mask.tolist(), "points": marks, "pose": pose,
                            "rendered": capture(name, size, pose)}
        low = [[0, .035, 1.02], [0, 3.85, .11], 68]
        report["low"] = {"pose": low, "rendered": capture("low", (1280, 852), low)}
        browser.close()
    (out / "registration.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print({name: [p["deltaPx"] for p in data["points"]] for name, data in report.items() if "points" in data})


if __name__ == "__main__":
    main()
