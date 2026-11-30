"""Register the west/south envelope and check the reserved east facade."""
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

SCALE = 3.32 / 30.88
X, Z = 14.38, 33.70


def axes(half, count):
    return [-half, *[-half + i * (2 * half + .94) / (count - 1) - .47
                     for i in range(1, count - 1)], half]


def column(x, z, capital):
    curve = .06 * (1 - (x / X)**2) + .11 * (1 - (z / Z)**2)
    return (x, 1.78 + curve + (10.43 if capital else 0), z)


def main():
    x = axes(X, 8)
    z = axes(Z, 17)
    checks = [
        ("west", ROOT / "references/west-2022.jpg", (1024, 682),
         [44, -6, 48, -2.3, .1, 7], ([20, -18, 20, -3.1, -.4, 3], [90, 5, 90, -1.65, .4, 14]),
         [
             ("northwest capital", column(x[0], Z, True), (127, 270)),
             ("southwest capital", column(x[7], Z, True), (421, 260)),
             ("southeast capital", column(X, -Z, True), (902, 286)),
             ("northwest foot", column(x[0], Z, False), (128, 402)),
             ("southwest foot", column(x[7], Z, False), (429, 400)),
             ("southeast foot", column(X, -Z, False), (900, 412)),
             ("west capital 3", column(x[2], Z, True), (208, 270)),
             ("west capital 6", column(x[5], Z, True), (333, 265)),
             ("south capital 13", column(X, z[12], True), (549, 271)),
             ("south capital 11 at break", column(X, z[10], True), (608, 277)),
         ]),
        ("east", ROOT.parent / "research/parthenon/references/holdout-east-2026.jpg", (1024, 576),
         [.9, .32, -6.5, 1.75, .37, 45], ([-2, -.1, -11, 1.05, -.10, 18], [3, .6, -4, 2.15, .65, 75]),
         [
             ("east south corner capital", column(x[7], -Z, True), (88, 277)),
             ("east north corner capital", column(x[0], -Z, True), (918, 222)),
             ("third shaft base from south", column(x[5], -Z, False), (251, 566)),
             ("fourth shaft base from south", column(x[4], -Z, False), (386, 568)),
             ("sixth shaft base from south", column(x[2], -Z, False), (662, 570)),
             ("second capital from south", column(x[6], -Z, True), (181, 275)),
             ("third capital from south", column(x[5], -Z, True), (296, 266)),
             ("fifth capital from south", column(x[3], -Z, True), (535, 249)),
             ("sixth capital from south", column(x[2], -Z, True), (658, 238)),
             ("east cornice loss", (x[4], 15.53, -Z - .9), (375, 168)),
         ]),
    ]
    output = ROOT / "comparison"
    output.mkdir(exist_ok=True)
    reports = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        for name, source, (width, height), initial, limits, pairs in checks:
            fitted = 6 if name == "west" else 5
            subject = np.array([xyz for _, xyz, _ in pairs]) * SCALE
            observed = np.array([xy for _, _, xy in pairs])
            result = least_squares(lambda p: (project_points(subject, p, width, height)[0][:fitted]
                                               - observed[:fitted]).ravel(),
                                   initial, bounds=limits)
            assert result.success
            projected, forward = project_points(subject, result.x, width, height)
            pose = [result.x[:3].tolist(), (result.x[:3] + 9 * forward).tolist(), float(result.x[5])]
            points = [{"label": label, "photoPx": list(mark), "modelPx": point.round(2).tolist(),
                       "deltaPx": round(float(np.linalg.norm(point - mark)), 2), "fitted": i < fitted}
                      for i, ((label, _, mark), point) in enumerate(zip(pairs, projected))]
            page = browser.new_page(viewport={"width": width, "height": height + 64},
                                    device_scale_factor=1, reduced_motion="reduce")
            page.route("**/LandmarksCanvas3D.tsx*", instrument)
            page.goto("http://127.0.0.1:3000/#landmarks", wait_until="networkidle")
            page.locator('[data-landmark-id="parthenon"]').click()
            dossier = page.get_by_role("button", name="收起介绍", exact=True)
            if dossier.is_visible():
                dossier.click()
            page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", pose)
            page.wait_for_function('window.landmarkSample?.id === "parthenon"')
            bounds = page.locator("canvas[aria-label]").bounding_box()
            assert (round(bounds["width"]), round(bounds["height"])) == (width, height), bounds
            snap_canvas(page, output / f"{name}-model.png")
            photo = Image.open(source).convert("RGB").resize((width, height), Image.Resampling.LANCZOS)
            overlay(photo, points, output / f"{name}-points.png")
            reports[name] = {"imageSize": [width, height], "dpr": 1, "pose": pose,
                             "points": points, "rendered": page.evaluate("window.landmarkSample")}
            page.close()
        (output / "registration.json").write_text(json.dumps(reports, indent=2), encoding="utf-8")
        browser.close()


if __name__ == "__main__":
    main()
