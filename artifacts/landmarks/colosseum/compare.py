"""Recapture the northwest outline, Stern end and independent Palatine view."""
import json
import math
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
    unit = 3.94 / 94.5
    radius = (3.94, 78 * unit)
    datum = .055
    w, h = 1000, 587

    def edge(i, y):
        a = i * math.tau / 80
        return (radius[0] * math.cos(a), datum + y * unit, radius[1] * math.sin(a))

    def west_extension(offset, height):
        a = 44 * math.tau / 80
        tangent = np.array([-radius[0] * math.sin(a), 0, radius[1] * math.cos(a)])
        return np.array(edge(44, height)) - offset * tangent / np.linalg.norm(tangent)

    pairs = [
        ("west outer attic edge", edge(44, 48.5), (279, 42)),
        ("west restoration bottom line", west_extension(.61, 0), (511, 535)),
        ("upper arch cornice at west end", west_extension(.19, 33.75), (364, 119)),
        ("lower arch cornice at west end", west_extension(.59, 10.45), (470, 365)),
        ("middle arch cornice at west end", west_extension(.40, 22.1), (420, 236)),
        ("north attic edge towards near corner", edge(48, 48.5), (161, 118)),
    ]
    xyz = np.array([xyz for _, xyz, _ in pairs])
    observed = np.array([px for _, _, px in pairs])
    fit = least_squares(lambda p: (project_points(xyz, p, w, h)[0][:4] - observed[:4]).ravel(),
                        [-6.4, .29, -2.6, .41, .25, 62],
                        bounds=([-15, .045, -11, -.25, -.08, 21], [-4, .85, -.8, 1.2, .75, 98]))
    assert fit.success
    pixels, forward = project_points(xyz, fit.x, w, h)
    pose = [fit.x[:3].tolist(), (fit.x[:3] + 8 * forward).tolist(), float(fit.x[5])]
    marks = [{"label": label, "photoPx": list(mark), "modelPx": px.round(2).tolist(),
              "deltaPx": round(float(np.linalg.norm(px - mark)), 2), "fitted": i < 4}
             for i, ((label, _, mark), px) in enumerate(zip(pairs, pixels))]
    output = ROOT / "comparison"
    output.mkdir(exist_ok=True)
    photo = Image.open(ROOT / "references/northwest-iliff.jpg").convert("RGB").resize((w, h), Image.Resampling.LANCZOS)
    overlay(photo, marks, output / "northwest-points.png")
    shots = [
        ("northwest", (w, h), pose),
        ("stern", (480, 700), [[5.55, .29, .4], [3.65, .84, -.8], 49]),
        ("palatine", (1000, 667), [[-8.1, 2.24, 12.9], [0, .92, 0], 28]),
    ]
    data = {"registration": marks, "pose": pose, "rendered": {}}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        for name, (ww, hh), position in shots:
            page = browser.new_page(viewport={"width": ww, "height": hh + 64},
                                    device_scale_factor=1, reduced_motion="reduce")
            page.route("**/LandmarksCanvas3D.tsx*", instrument)
            page.goto("http://127.0.0.1:3000/#landmarks", wait_until="networkidle")
            page.locator('[data-landmark-id="colosseum"]').click()
            dossier = page.get_by_role("button", name="收起介绍", exact=True)
            if dossier.is_visible():
                dossier.click()
            page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", position)
            page.wait_for_function('window.landmarkSample?.id === "colosseum"')
            snap_canvas(page, output / f"{name}-model.png")
            data["rendered"][name] = {"imageSize": [ww, hh], "dpr": 1,
                                      "pose": page.evaluate("window.landmarkSample")}
            page.close()
        browser.close()
    (output / "registration.json").write_text(json.dumps(data, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
