"""Register the Danube photograph and render the independent square-side entrance check."""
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

RIVER = [
    ("dome finial", (0, 3.782, 0), (640, 181)),
    ("dome front eave", (0, 2.390, .627), (640, 299)),
    ("west flanking spire", (-.914, 2.990, 1.337), (540, 251)),
    ("east flanking spire", (.914, 2.990, 1.337), (743, 250)),
    ("west end roof shoulder", (-5.545, 1.640, .650), (76, 399)),
    ("east end roof shoulder", (5.545, 1.640, .650), (1208, 399)),
    ("west embankment toe", (-5.420, .080, 1.970), (61, 555)),
    ("east embankment toe", (5.420, .080, 1.970), (1222, 555)),
]


def main():
    out = ROOT / "comparison"
    out.mkdir(exist_ok=True)
    river_file = ROOT / "references/danube-2025.jpg"
    river_size = (1280, 717)
    world = np.array([point[1] for point in RIVER])
    photo = np.array([point[2] for point in RIVER])
    fit = least_squares(
        lambda pose: (project_points(world, pose, *river_size)[0][:4] - photo[:4]).ravel(),
        [0, 1.18, 18.5, -np.pi / 2, .055, 34],
        bounds=([-2, .18, 11, -2.05, -.38, 18], [2, 3.8, 42, -1.0, .40, 68]),
        max_nfev=3000,
    )
    assert fit.success, fit.message
    projected, forward = project_points(world, fit.x, *river_size)
    pose = [fit.x[:3].tolist(), (fit.x[:3] + 7 * forward).tolist(), fit.x[5]]
    marks = [
        {"label": label, "world": xyz, "photoPx": mark, "modelPx": model.round(2).tolist(),
         "fitted": i < 4, "deltaPx": round(float(np.linalg.norm(model - mark)), 2)}
        for i, ((label, xyz, mark), model) in enumerate(zip(RIVER, projected))
    ]
    overlay(Image.open(river_file).convert("RGB"), marks, out / "river-points.png")

    report = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        for key, size, camera, file in [
            ("river", river_size, pose, out / "river-model.png"),
            ("east", (1195, 900), [[5.2, 1.35, -11.8], [.3, 1.45, -.2], 42],
             out / "east-model.png"),
        ]:
            page = browser.new_page(viewport={"width": size[0], "height": size[1] + 64},
                                    device_scale_factor=1, reduced_motion="reduce")
            page.route("**/LandmarksCanvas3D.tsx*", instrument)
            page.goto("http://127.0.0.1:3000/#landmarks", wait_until="networkidle")
            page.locator('[data-landmark-id="hungarian-parliament"]').click()
            dossier = page.get_by_role("button", name="收起介绍", exact=True)
            if dossier.is_visible():
                dossier.click()
            page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", camera)
            page.wait_for_function('window.landmarkSample?.id === "hungarian-parliament"')
            snap_canvas(page, file)
            report[key] = {"pose": camera, "imageSize": size,
                           "rendered": page.evaluate("window.landmarkSample")}
            page.close()
        browser.close()
    report["river"].update({
        "boundReached": fit.active_mask.tolist(),
        "points": marks,
    })
    (out / "registration.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print({key: value.get("points") for key, value in report.items()})


if __name__ == "__main__":
    main()
