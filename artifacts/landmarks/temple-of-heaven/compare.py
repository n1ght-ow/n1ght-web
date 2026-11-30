"""Fit the southern envelope and capture an independent low-angle eave view."""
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

W, H = 880, 567
POINTS = [
    ("gilded finial tip", 36.8 * 10.36 / 90.3, 0, 0, (411, 165)),
    ("south stair at paving", 0, 5.535, 0, (409, 456)),
    ("lower eave left", 1.549, 1.877, -1, (303, 327)),
    ("lower eave right", 1.549, 1.877, 1, (517, 326)),
    ("middle eave left", 2.209, 1.550, -1, (319, 282)),
    ("middle eave right", 2.209, 1.550, 1, (500, 282)),
    ("upper eave left", 2.970, 1.200, -1, (343, 237)),
    ("upper eave right", 2.970, 1.200, 1, (478, 237)),
    ("upper plaque center", 2.774, 1.017, 0, (409, 244)),
    ("altar lower left", .025, 5.180, -1, (39, 428)),
    ("altar lower right", .025, 5.180, 1, (773, 428)),
]


def landmarks(camera):
    horizontal = np.array([camera[0], camera[2]])
    distance = np.linalg.norm(horizontal)
    direction = horizontal / distance
    across = np.array([direction[1], -direction[0]])
    for _, y, radius, side, _ in POINTS:
        p = np.array([0., radius])
        if side:
            angle = radius / distance
            p = radius * (direction * angle + side * across * np.sqrt(1 - angle**2))
        yield p[0], y, p[1]


def capture(browser, out, name, size, pose):
    w, h = size
    page = browser.new_page(viewport={"width": w, "height": h + 64}, device_scale_factor=1,
                            reduced_motion="reduce")
    page.route("**/LandmarksCanvas3D.tsx*", instrument)
    page.goto("http://127.0.0.1:3000/#landmarks", wait_until="networkidle")
    page.locator('[data-landmark-id="temple-of-heaven"]').click()
    dossier = page.get_by_role("button", name="收起介绍", exact=True)
    if dossier.is_visible():
        dossier.click()
    page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", pose)
    page.wait_for_function('window.landmarkSample?.id === "temple-of-heaven"')
    bounds = page.locator("canvas[aria-label]").bounding_box()
    assert (round(bounds["width"]), round(bounds["height"])) == (w, h), bounds
    snap_canvas(page, out / f"{name}-model.png")
    stats = page.evaluate("window.landmarkSample")
    page.close()
    return stats


def main():
    out = ROOT / "comparison"
    out.mkdir(exist_ok=True)
    photo = Image.open(ROOT / "references/south-2014.jpg").convert("RGB").resize((W, H), Image.Resampling.LANCZOS)
    observed = np.array([point[-1] for point in POINTS])
    fit = [0, 1, 2, 3, 9, 10]
    project = lambda p: project_points(np.array(list(landmarks(p))), p, W, H)
    result = least_squares(lambda p: (project(p)[0][fit] - observed[fit]).ravel(), [0, .26, 13, -1.55, .1, 38],
                           bounds=([-1.4, .04, 9, -1.8, -.3, 20], [1.4, .8, 22, -1.3, .5, 60]))
    assert result.success
    px, direction = project(result.x)
    pose = [result.x[:3].tolist(), (result.x[:3] + 9 * direction).tolist(), float(result.x[5])]
    points = [{"label": label, "photoPx": list(mark), "modelPx": p.round(2).tolist(),
               "deltaPx": round(float(np.linalg.norm(p - mark)), 2), "fitted": i in fit}
              for i, ((label, _, _, _, mark), p) in enumerate(zip(POINTS, px))]
    overlay(photo, points, out / "south-points.png")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        south = capture(browser, out, "south", (W, H), pose)
        holdout = capture(browser, out, "holdout", (540, 720), [[.02, 1.00, 3.54], [0, 2.83, .60], 41.0])
        browser.close()
    report = {"south": {"imageSize": [W, H], "pose": pose, "points": points, "rendered": south},
              "holdout": {"imageSize": [540, 720], "rendered": holdout, "method": "qualitative"}}
    (out / "registration.json").write_text(json.dumps(report, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
