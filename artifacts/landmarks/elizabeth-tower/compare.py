"""Reproject tower landmarks into the reserved June 2022 photograph."""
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

UNIT = 7.7475 / 96.3
DIAL = 55 * UNIT
RIM = 3.5 * UNIT
PAIRS = [
    ("finial tip", (0, 7.7475, 0), (475, 6)),
    ("left dial axis", (0, DIAL, .568), (389, 768)),
    ("right dial axis", (.568, DIAL, 0), (562, 776)),
    ("left upper dial rim", (0, DIAL + RIM, .568), (390, 695)),
    ("left lower dial rim", (0, DIAL - RIM, .568), (388, 835)),
    ("right upper dial rim", (.568, DIAL + RIM, 0), (560, 705)),
    ("right lower dial rim", (.568, DIAL - RIM, 0), (562, 849)),
    ("near clock cornice", (.57, 4.91, .57), (473, 651)),
    ("near belfry cornice", (.52, 5.30, .52), (474, 567)),
    ("near lantern floor", (.28, 5.86, .28), (478, 433)),
    ("near lantern cornice", (.27, 6.31, .27), (478, 337)),
    ("roof to finial neck", (0, 7.245, 0), (474, 124)),
]


def main():
    photo_path = ROOT.parent / "research" / "elizabeth-tower" / "references" / "holdout-elizabeth-tower.jpg"
    photo = Image.open(photo_path).convert("RGB").resize((960, 1440), Image.Resampling.LANCZOS)
    width, height = photo.size
    vertices = np.array([world for _, world, _ in PAIRS])
    observed = np.array([pixel for _, _, pixel in PAIRS])
    project = lambda p: project_points(vertices, p, width, height)
    solution = least_squares(lambda p: (project(p)[0][:7] - observed[:7]).ravel(),
                             [7, .2, 9, -2.25, .43, 49],
                             bounds=([1, .015, 1, -3, .03, 5], [35, 2.4, 40, -1.8, 1.1, 100]))
    assert solution.success
    predicted, forward = project(solution.x)
    distances = np.linalg.norm(predicted - observed, axis=1)
    position = solution.x[:3]
    pose = [position.tolist(), (position + forward * 8).tolist(), float(solution.x[5])]
    points = [{"label": label, "photoPx": list(pixel), "modelPx": model.round(2).tolist(),
               "deltaPx": round(float(distance), 2), "fitted": i < 7}
              for i, ((label, _, pixel), model, distance) in enumerate(zip(PAIRS, predicted, distances))]
    output = ROOT / "comparison"
    output.mkdir(exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        page = browser.new_page(viewport={"width": width, "height": height + 64}, device_scale_factor=1,
                                reduced_motion="reduce")
        page.route("**/LandmarksCanvas3D.tsx*", instrument)
        page.goto("http://127.0.0.1:3000/#landmarks", wait_until="networkidle")
        page.locator('[data-landmark-id="elizabeth-tower"]').click()
        dossier = page.get_by_role("button", name="收起介绍", exact=True)
        if dossier.is_visible():
            dossier.click()
        page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", pose)
        page.wait_for_function('window.landmarkSample?.id === "elizabeth-tower"')
        bounds = page.locator("canvas[aria-label]").bounding_box()
        assert (round(bounds["width"]), round(bounds["height"])) == (width, height), bounds
        snap_canvas(page, output / "holdout-model.png")
        overlay(photo, points, output / "holdout-points.png")
        report = {"imageSize": [width, height], "dpr": 1, "pose": pose, "points": points,
                  "rendered": page.evaluate("window.landmarkSample")}
        (output / "registration.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
        browser.close()


if __name__ == "__main__":
    main()
