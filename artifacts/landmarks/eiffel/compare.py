"""Repeat the two Eiffel reference angles with a pinhole camera and held-out points."""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / "pisa-tower"))
sys.path.insert(0, str(ROOT.parent))
from capture import instrument, snap_canvas
from photo_points import overlay, project_points

REFERENCES = {
    "trocadero": {
        "path": ROOT / "references" / "trocadero-2025.jpg",
        "initial": [0, .67, 13.2, -np.pi / 2, .17, 46],
        "bounds": ([-1.7, .32, 11.8, -1.95, -.12, 35], [1.7, 1.07, 17.6, -1.20, .50, 58]),
        "side": 1,
        "pixels": [(623, 50), (553, 499), (687, 496), (582, 389), (652, 389),
                   (610, 124), (636, 123), (621, 526), (526, 587), (711, 581)],
    },
    "montparnasse": {
        "path": ROOT.parent / "research" / "eiffel" / "references" / "holdout-from-montparnasse.jpg",
        "initial": [1.8, 5.65, -68, np.pi / 2, -.01, 8],
        "bounds": ([-6, 4.8, -74, 1.40, -.14, 5], [7, 6.4, -61, 1.75, .18, 14]),
        "side": -1,
        "pixels": [(696, 51), (805, 872), (588, 875), (755, 711), (639, 710),
                   (720, 208), (671, 208), (683, 932), (840, 1021), (521, 1020)],
    },
}
LABELS = ["antenna tip", "first floor left", "first floor right", "second floor left", "second floor right",
          "summit floor left", "summit floor right", "arch crown", "west outer foundation", "east outer foundation"]


def estimate(reference, width, height):
    sign = reference["side"]
    outline = [(0, 330, 0), (-35.345, 57.63, sign * 35.345), (35.345, 57.63, sign * 35.345),
               (-20.48, 115.73, sign * 20.48), (20.48, 115.73, sign * 20.48),
               (-9.325, 276.13, sign * 9.325), (9.325, 276.13, sign * 9.325),
               (0, 41.5, sign * 39.7), (-62.45, 0, sign * 50.7), (62.45, 0, sign * 50.7)]
    vertices = np.array(outline) / 41.25
    observed = np.array(reference["pixels"])

    def project(p):
        return project_points(vertices, p, width, height)

    solution = least_squares(lambda p: (project(p)[0][:5] - observed[:5]).ravel(),
                             reference["initial"], bounds=reference["bounds"], max_nfev=800)
    assert solution.success
    projected, forward = project(solution.x)
    distances = np.linalg.norm(projected - observed, axis=1)
    position = solution.x[:3]
    pose = [position.tolist(), (position + forward * 8).tolist(), float(solution.x[5])]
    points = [{"label": label, "photoPx": list(pixel), "modelPx": at.round(2).tolist(),
               "deltaPx": round(float(distance), 2), "fitted": i < 5}
              for i, (label, pixel, at, distance) in enumerate(zip(LABELS, reference["pixels"], projected, distances))]
    return pose, points


def main():
    output = ROOT / "comparison"
    output.mkdir(exist_ok=True)
    report = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        for name, reference in REFERENCES.items():
            photo = Image.open(reference["path"]).convert("RGB")
            width, height = photo.size
            pose, points = estimate(reference, width, height)
            page = browser.new_page(viewport={"width": width, "height": height + 64},
                                    device_scale_factor=1, reduced_motion="reduce")
            page.route("**/LandmarksCanvas3D.tsx*", instrument)
            page.goto("http://127.0.0.1:3000/#landmarks", wait_until="networkidle")
            page.locator('[data-landmark-id="eiffel"]').click()
            page.get_by_role("button", name="收起介绍", exact=True).click()
            page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", pose)
            page.wait_for_function('window.landmarkSample?.id === "eiffel"')
            bounds = page.locator("canvas[aria-label]").bounding_box()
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
