"""Fit facade and minaret points on the garden axis and the reserved river view."""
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

U = 6.62 / 95.65
MINARET = 44.4
CROWN = 6.7 + 137 * .3048


def main():
    front = [
        ("main finial", (0, 73, 0), (373, 77)),
        ("near west minaret tip", (-MINARET, CROWN, MINARET), (107, 123)),
        ("near east minaret tip", (MINARET, CROWN, MINARET), (645, 114)),
        ("west plinth corner", (-47.825, 6.7, 47.825), (83, 371)),
        ("east plinth corner", (47.825, 6.7, 47.825), (680, 354)),
        ("far west minaret tip", (-MINARET, CROWN, -MINARET), (206, 226)),
        ("far east minaret tip", (MINARET, CROWN, -MINARET), (541, 216)),
        ("west roof chhatri tip", (-1.12/U, 28.05+1.327*.86/U, 1.12/U), (299, 187)),
        ("east roof chhatri tip", (1.12/U, 28.05+1.327*.86/U, 1.12/U), (457, 184)),
        ("centre of big arch apex", (0, 6.7+1.514/U, 2.025/U), (381, 256)),
    ]
    rear = [
        ("main finial", (0, 73, 0), (551, 316)),
        ("near west minaret tip", (MINARET, CROWN, -MINARET), (459, 351)),
        ("near east minaret tip", (-MINARET, CROWN, -MINARET), (623, 346)),
        ("far west minaret tip", (MINARET, CROWN, MINARET), (494, 364)),
        ("far east minaret tip", (-MINARET, CROWN, MINARET), (636, 355)),
        ("west roof chhatri tip", (1.12/U, 28.05+1.327*.86/U, -1.12/U), (523, 361)),
        ("east roof chhatri tip", (-1.12/U, 28.05+1.327*.86/U, -1.12/U), (578, 356)),
        ("centre of big arch apex", (0, 6.7+1.514/U, -2.025/U), (543, 391)),
    ]
    setups = [
        ("south", ROOT / "references/south-2011.jpg", 800, 600, front, 5,
         [0, .24, 10, -1.55, .12, 34], ([-3, -.1, 5, -2.1, -.4, 14], [3, 1.4, 17, -1.09, .6, 80])),
        ("river", ROOT.parent / "research/taj-mahal/references/holdout-mehtab-garden.jpg", 960, 624, rear, 5,
         [-3, .10, -31, 1.5, .004, 42], ([-13, -3, -54, 1.03, -.35, 20], [13, 1.5, -10, 2.10, .25, 76])),
    ]
    output = ROOT / "comparison"
    output.mkdir(exist_ok=True)
    report = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        for name, photo_path, w, h, pairs, fitted, initial, bounds in setups:
            world = np.array([xyz for _, xyz, _ in pairs]) * U
            photo_px = np.array([xy for _, _, xy in pairs])
            result = least_squares(lambda p: (project_points(world, p, w, h)[0][:fitted] - photo_px[:fitted]).ravel(),
                                   initial, bounds=bounds)
            assert result.success
            px, forward = project_points(world, result.x, w, h)
            pose = [result.x[:3].tolist(), (result.x[:3] + 9 * forward).tolist(), float(result.x[5])]
            marks = [{"label": label, "photoPx": list(observed), "modelPx": loc.round(2).tolist(),
                      "deltaPx": round(float(np.linalg.norm(loc - observed)), 2), "fitted": i < fitted}
                     for i, ((label, _, observed), loc) in enumerate(zip(pairs, px))]
            source = Image.open(photo_path).convert("RGB").resize((w, h), Image.Resampling.LANCZOS)
            overlay(source, marks, output / f"{name}-points.png")
            page = browser.new_page(viewport={"width": w, "height": h + 64}, device_scale_factor=1,
                                    reduced_motion="reduce")
            page.route("**/LandmarksCanvas3D.tsx*", instrument)
            page.goto("http://127.0.0.1:3000/#landmarks", wait_until="networkidle")
            page.locator('[data-landmark-id="taj-mahal"]').click()
            dossier = page.get_by_role("button", name="收起介绍", exact=True)
            if dossier.is_visible():
                dossier.click()
            page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", pose)
            page.wait_for_function('window.landmarkSample?.id === "taj-mahal"')
            pixel = page.locator("canvas[aria-label]").bounding_box()
            assert (round(pixel["width"]), round(pixel["height"])) == (w, h)
            snap_canvas(page, output / f"{name}-model.png")
            report[name] = {"imageSize": [w, h], "pose": pose, "points": marks,
                            "rendered": page.evaluate("window.landmarkSample")}
            page.close()
        browser.close()
    (output / "registration.json").write_text(json.dumps(report, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
