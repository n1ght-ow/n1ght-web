"""Compare independent south aerial and west entrance views of the centre."""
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

U = 7.24 / 215
WEST = [
    ("central tower top", (0, 65, 0), (644, 269)),
    ("northwest tower top", (-24.5, 51, 24.5), (491, 303)),
    ("southwest tower top", (24.5, 51, 24.5), (797, 302)),
    ("western gate lintel", (0, 12.35, 126.5), (639, 489)),
    ("western centre door sill", (0, 3.2, 126.5), (644, 559)),
    ("south secondary opening edge (partly obscured)", (26.4, 3.2, 123.5), (1056, 559)),
    ("north secondary opening edge (partly obscured)", (-26.4, 3.2, 123.5), (200, 558)),
]
AERIAL = [
    ("southwest pavilion", (88.8, 17.4, 118.3), (849, 402)),
    ("southeast pavilion", (88.8, 17.4, -87.3), (1147, 401)),
    ("northwest pavilion", (-88.8, 17.4, 118.3), (861, 321)),
    ("northeast pavilion", (-88.8, 17.4, -87.3), (1136, 321)),
    ("central tower top", (0, 65, 0), (1017, 301)),
    ("southwest Bakan tower top", (24.5, 51, 24.5), (983, 308)),
    ("southeast Bakan tower top", (24.5, 51, -24.5), (1049, 310)),
    ("south gate centre", (89.8, 17.5, 15.5), (1019, 403)),
]


def main():
    out = ROOT / "comparison"
    out.mkdir(exist_ok=True)
    source = ROOT.parent / "research/angkor-wat/references/holdout-angkor-wat.jpg"
    west = ([.1, .116, 6.4, -1.59, .015, 46],
            ([-1.2, .07, 4.85, -1.80, -.18, 33], [1.2, .26, 12, -1.36, .23, 78]))
    air = ([24, 19, 1, 3.14, -.62, 21],
           ([9.5, 5, -5, 2.88, -1.12, 8], [65, 60, 13, 3.49, -.15, 50]))
    studies = [
        ("west", ROOT / "references/west-2026.jpg", (1280, 960), WEST, 5, None, west),
        ("aerial", source, (1065, 516), AERIAL, 4, (810, 275, 1165, 447), air),
    ]
    report = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
        def capture(name, width, height, pose):
            page = browser.new_page(viewport={"width": width, "height": height + 64}, device_scale_factor=1,
                                    reduced_motion="reduce")
            page.route("**/LandmarksCanvas3D.tsx*", instrument)
            page.goto("http://127.0.0.1:3000/#landmarks", wait_until="networkidle")
            page.locator('[data-landmark-id="angkor-wat"]').click()
            dossier = page.get_by_role("button", name="收起介绍", exact=True)
            if dossier.is_visible():
                dossier.click()
            page.evaluate("(pose) => { window.landmarkPose = pose; window.landmarkSample = null; }", pose)
            page.wait_for_function('window.landmarkSample?.id === "angkor-wat"')
            snap_canvas(page, out / f"{name}-model.png")
            sample = page.evaluate("window.landmarkSample")
            page.close()
            return sample

        for name, path, size, pairs, fit_count, crop, (initial, limits) in studies:
            width, height = size
            image = Image.open(path).convert("RGB")
            if crop:
                image = image.crop(crop)
            scale = width / image.width
            image = image.resize(size, Image.Resampling.LANCZOS)
            world = np.array([p[1] for p in pairs]) * U
            offset = crop[:2] if crop else (0, 0)
            photo = (np.array([p[2] for p in pairs]) - offset) * scale
            project = lambda p: project_points(world, p, width, height)
            fit = least_squares(lambda p: (project(p)[0][:fit_count] - photo[:fit_count]).ravel(),
                                initial, bounds=limits)
            assert fit.success
            pixels, forward = project(fit.x)
            pose = [fit.x[:3].tolist(), (fit.x[:3] + 7 * forward).tolist(), float(fit.x[5])]
            marks = [{"label": row[0], "photoPx": observed.round(2).tolist(), "modelPx": projected.round(2).tolist(),
                      "deltaPx": round(float(np.linalg.norm(projected - observed) / scale), 2),
                      "fitted": i < fit_count} for i, (row, observed, projected) in enumerate(zip(pairs, photo, pixels))]
            overlay(image, marks, out / f"{name}-points.png")
            report[name] = {"imageSize": size, "crop": crop, "pixelErrorUnits": "pre-enlargement source pixels",
                            "pose": pose, "boundReached": fit.active_mask.tolist(), "points": marks,
                            "rendered": capture(name, width, height, pose)}
        pose = [[.916, .74, -.48], [.910, .773, .30], 62]
        report["bakan-vault"] = {"pose": pose, "rendered": capture("bakan-vault", 1000, 696, pose)}
        browser.close()
    (out / "registration.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print({name: [p["deltaPx"] for p in data["points"]] for name, data in report.items() if "points" in data})


if __name__ == "__main__":
    main()
