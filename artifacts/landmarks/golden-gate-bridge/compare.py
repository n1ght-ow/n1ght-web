"""Estimate pinhole camera poses and test held-back photo points on the real render."""
import argparse
import json
import sys

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
from scipy.optimize import least_squares

from capture import ID, ROOT, instrument, snap_canvas
sys.path.insert(0, str(ROOT.parent))
from photo_points import overlay, project_points

FEET = .3048 / 200
BATTERY = ROOT / "references" / "battery-east.jpg"
FORT_POINT = ROOT.parent / "research" / ID / "references" / "holdout-fort-point-underbridge-2009.jpg"

# Manual centreline picks in the two local images. Keep the other structural
# points out of the camera fit so they can independently indicate disagreement.
PAIRS = {
    "battery-east": (BATTERY, [
        ("south west saddle", (-2100, 742, -45), (630, 72)),
        ("south east saddle", (-2100, 742, 45), (695, 67)),
        ("north west saddle", (2100, 742, -45), (976, 377)),
        ("north east saddle", (2100, 742, 45), (1002, 373)),
        ("south roadway axis", (-2100, 246.25, 0), (665, 444)),
        ("north roadway axis", (2100, 246.25, 0), (993, 508)),
        ("south strut 2 centre", (-2100, 616.9, 0), (663, 167)),
        ("south strut 4 centre", (-2100, 376.9, 0), (666, 350)),
        ("south pier crown", (-2100, 44, 0), (668, 603)),
        ("south fender east end", (-2100, 15, 151), (777, 628)),
    ]),
    "fort-point": (FORT_POINT, [
        ("south west saddle", (-2100, 742, -45), (1243, 150)),
        ("south east saddle", (-2100, 742, 45), (1300, 136)),
        ("north west saddle", (2100, 742, -45), (1771, 459)),
        ("north east saddle", (2100, 742, 45), (1801, 453)),
        ("south roadway axis", (-2100, 246.25, 0), (1272, 485)),
        ("north roadway axis", (2100, 246.25, 0), (1784, 591)),
        ("south strut 2 centre", (-2100, 616.9, 0), (1270, 229)),
        ("south strut 4 centre", (-2100, 376.9, 0), (1274, 391)),
        ("south strut 6 centre", (-2100, 156.5, 0), (1274, 550)),
        ("south pier crown", (-2100, 44, 0), (1274, 630)),
        ("south fender east end", (-2100, 15, 151), (1373, 650)),
    ]),
}


def estimate(name, samples, width, height):
    vertices = np.array([world for _, world, _ in samples]) * FEET
    observed = np.array([pixel for _, _, pixel in samples])

    def project(params):
        return project_points(vertices, params, width, height)

    solution = least_squares(
        lambda p: (project(p)[0][:6] - observed[:6]).ravel(),
        [-6.5, .2 if name == "battery-east" else .04, 2.4, -.65, .03, 38],
        bounds=([-11, .003, .3, -1.5, -.6, 15], [-3.7, .7, 5., -.05, .6, 95]),
        max_nfev=1000,
    )
    assert solution.success
    predicted, forward = project(solution.x)
    camera = solution.x[:3]
    pose = [camera.tolist(), (camera + forward * 6).tolist(), float(solution.x[5])]
    distances = np.linalg.norm(predicted - observed, axis=1)
    points = [{"label": label, "photoPx": list(pixel), "modelPx": at.round(2).tolist(),
               "deltaPx": round(float(distance), 2), "fitted": i < 6}
              for i, ((label, _, pixel), at, distance) in enumerate(zip(samples, predicted, distances))]
    return pose, points


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://127.0.0.1:3000/")
    args = parser.parse_args()
    output = ROOT / "comparison"
    output.mkdir(exist_ok=True)
    report = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        for name, (path, samples) in PAIRS.items():
            photo = Image.open(path).convert("RGB")
            width, height = photo.size
            pose, points = estimate(name, samples, width, height)
            page = browser.new_page(viewport={"width": width, "height": height + 64},
                                    device_scale_factor=1, reduced_motion="reduce")
            page.route("**/LandmarksCanvas3D.tsx*", instrument)
            page.goto(args.url + "#landmarks", wait_until="networkidle")
            page.locator(f'[data-landmark-id="{ID}"]').click()
            page.get_by_role("button", name="收起介绍", exact=True).click()
            page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", pose)
            page.wait_for_function("(id) => window.landmarkSample?.id === id", arg=ID)
            canvas = page.locator("canvas[aria-label]")
            bounds = canvas.bounding_box()
            assert (round(bounds["width"]), round(bounds["height"])) == (width, height), bounds
            snap_canvas(page, output / f"{name}-model.png")
            overlay(photo, points, output / f"{name}-points.png")
            report[name] = {"imageSize": [width, height], "dpr": 1, "pose": pose, "points": points,
                            "rendered": page.evaluate("window.landmarkSample")}
            page.close()
        browser.close()
    (output / "registration.json").write_text(json.dumps(report, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
