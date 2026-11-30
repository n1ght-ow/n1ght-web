"""Compare the north/east silhouette and north entrances on the exhibit page."""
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


def main():
    u = 3.89 / 138.5
    base = (230.36 / 2) * u - .022
    top = .075 + 5407.9 * .0254 * u
    s = 5.9 * u
    points = [
        ("east foot, stone line", (-base, .075, -base), (63, 302)),
        ("north foot, stone line", (base, .075, base), (595, 310)),
        ("summit left", (-s, top, -s), (343, 81)),
        ("summit right", (s, top, s), (352, 81)),
        ("east arris, midpoint projection", (-1.67, top / 2, -1.67), (199, 191)),
        ("north arris, midpoint projection", (1.67, top / 2, 1.67), (465, 194)),
    ]
    w, h = 667, 500
    observed = np.array([point[2] for point in points])
    world = np.array([point[1] for point in points])
    project = lambda p: project_points(world, p, w, h)
    # Both outer base extremities are partially obscured by the foreground
    # mastaba and rock. Report deviations instead of treating them as geodesy.
    fit = least_squares(lambda p: (project(p)[0][:4] - observed[:4]).ravel(),
                        [-13.2, .12, 13, -.76, .14, 41],
                        bounds=([-22, -.4, 7, -1.35, -.4, 20], [-7, 1.0, 22, -.27, .6, 67]))
    assert fit.success
    positions, forward = project(fit.x)
    front = [fit.x[:3].tolist(), (fit.x[:3] + 11 * forward).tolist(), float(fit.x[5])]
    annotated = [{"label": label, "photoPx": list(mark), "modelPx": model.round(2).tolist(),
                  "deltaPx": round(float(np.linalg.norm(model - mark)), 2), "fitted": i < 4}
                 for i, ((label, _, mark), model) in enumerate(zip(points, positions))]
    output = ROOT / "comparison"
    output.mkdir(exist_ok=True)
    photo = Image.open(ROOT / "references/northeast-bodsworth.jpg").convert("RGB")
    overlay(photo, annotated, output / "northeast-points.png")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        poses = [
            ("northeast", (w, h), front),
            ("entrances", (920, 690), [[.01, .17, 4.55], [-.03, .49, 2.90], 38]),
            ("aerial", (920, 610), [[-7.3, 6.7, 11.2], [0, 1.45, 0], 41]),
        ]
        report = {"registration": annotated, "views": {}}
        for name, (width, height), pose in poses:
            page = browser.new_page(viewport={"width": width, "height": height + 64},
                                    device_scale_factor=1, reduced_motion="reduce")
            page.route("**/LandmarksCanvas3D.tsx*", instrument)
            page.goto("http://127.0.0.1:3000/#landmarks", wait_until="networkidle")
            page.locator('[data-landmark-id="giza-pyramid"]').click()
            dossier = page.get_by_role("button", name="收起介绍", exact=True)
            if dossier.is_visible():
                dossier.click()
            page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", pose)
            page.wait_for_function('window.landmarkSample?.id === "giza-pyramid"')
            snap_canvas(page, output / f"{name}-model.png")
            report["views"][name] = {"imageSize": [width, height], "dpr": 1,
                                     "rendered": page.evaluate("window.landmarkSample")}
            page.close()
        browser.close()
    (output / "registration.json").write_text(json.dumps(report, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
