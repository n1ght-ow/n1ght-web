"""Check architecture research and exercise the full catalogue in the built site."""
import argparse
import csv
import hashlib
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parents[1]
RESEARCH = ROOT / "research"

sys.path.insert(0, str(ROOT / "pisa-tower"))

DRAW_PROBE = """
window.landmarkDraws = {count: 0, last: new WeakMap()};
for (const context of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
  if (!context) continue;
  for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const draw = Object.getOwnPropertyDescriptor(context.prototype, name)?.value;
    if (typeof draw !== 'function') continue;
    context.prototype[name] = function (...args) {
      draw.apply(this, args);
      window.landmarkDraws.last.set(this.canvas, ++window.landmarkDraws.count);
    };
  }
}
"""


def require(condition, detail):
    if not condition:
        raise ValueError(detail)


def csv_rows(path, key):
    with path.open(encoding="utf-8", newline="") as stream:
        rows = list(csv.DictReader(stream))
    ids = [row[key] for row in rows]
    require(rows and all(ids) and len(ids) == len(set(ids)), f"{path}: missing or duplicate {key}")
    require(all(None not in row and None not in row.values() for row in rows), f"{path}: inconsistent CSV columns")
    return rows


def verify_research():
    data = (REPO / "landmarks/src/data/landmarks.ts").read_text(encoding="utf-8")
    catalogue = re.findall(r"^    id: '([a-z0-9-]+)',\n    index:", data, re.M)
    require(catalogue and len(catalogue) == len(set(catalogue)), "No catalogue or duplicate landmark IDs")
    summary = {"landmarks": len(catalogue), "components": 0, "sources": 0, "views": 0}
    tracked = subprocess.check_output(["git", "ls-files", "-z", "artifacts/landmarks"],
                                      cwd=REPO, encoding="utf-8").split("\0")
    for path in (Path(name) for name in tracked if name):
        if path.parts[2] == "research":
            require('references' not in path.parts and path.suffix in {'.csv', '.md', '.py'}, f'Local research assets tracked: {path}')
        else:
            require('local' not in path.parts and (path.suffix in {".py", ".ts", ".mjs"} or
                    path.name in {'README.md', 'FIDELITY-2026-12-18.md', 'WORKFLOW.md', 'SUBAGENT-BRIEF.md'}),
                    f"Local evidence is tracked: {path}")
    summary['missingCards'] = []
    index = (RESEARCH / "README.md").read_text(encoding="utf-8")
    for landmark in catalogue:
        folder = RESEARCH / landmark
        if not all((folder / name).is_file() for name in ('README.md', 'components.csv', 'sources.csv', 'views.csv')):
            summary['missingCards'].append(landmark)
            continue
        require(f"({landmark}/README.md)" in index, f"Missing in research index: {landmark}")
        card = (folder / "README.md").read_text(encoding="utf-8")
        headings = re.findall(r"^## (.+)$", card, re.M)
        required = [
            "年代与范围", "关键尺度与构造", "优先查看的来源", "实景视角", "待核实",
        ]
        require(f"`{landmark}`" in card and [h for h in headings if h in required] == required,
                f"{landmark}: unexpected research card sections or ID")
        components = csv_rows(folder / "components.csv", "component_id")
        sources = csv_rows(folder / "sources.csv", "source_id")
        views = csv_rows(folder / "views.csv", "view_id")
        source_ids = {row["source_id"] for row in sources}
        for row in components:
            label = row["component_id"]
            require(label.startswith(landmark + "-c"), f"{landmark}: {label}")
            references = {ref.strip() for ref in row["evidence_ids"].split(";")}
            require(references <= source_ids, f"{label}: unknown sources {references - source_ids}")
            for key in ("count_status", "size_status", "material_status"):
                require(row[key] in {"已证实", "估算", "未确认"}, f"{label}: invalid {key}")
        for row in sources + views:
            parsed = urlsplit(row["url"])
            require(parsed.scheme in {"http", "https"} and parsed.netloc and not re.search(r"\s", row["url"]),
                    f"{landmark}: invalid source URL {row['url']}")
        require(any(row["role"] == "独立实景" and row["author"] and row["license"] for row in views),
                f"{landmark}: missing independent photo provenance")
        for group, rows in (("components", components), ("sources", sources), ("views", views)):
            summary[group] += len(rows)
    return catalogue, summary


def verify_browser(catalogue, base_url, selected=None):
    from playwright.sync_api import expect, sync_playwright
    from acceptance import GLOBE, LANDING, button, check_errors
    from PIL import Image, ImageChops
    from io import BytesIO
    from matrix.common import source_revision

    revision = source_revision()
    result = {}
    args = ["--ignore-gpu-blocklist"]
    if os.name == "nt":
        args.append("--use-angle=d3d11")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=args)
        for width, height in ((1440, 900), (390, 844), (320, 700)):
            desktop = width == 1440
            context = browser.new_context(viewport={"width": width, "height": height}, device_scale_factor=1,
                                          has_touch=not desktop, is_mobile=not desktop, reduced_motion="reduce")
            try:
                page = context.new_page()
                errors = check_errors(page)
                page.add_init_script(DRAW_PROBE)
                page.goto(base_url.rstrip("/") + "/#landmarks", wait_until="networkidle")
                expect(page.locator(GLOBE + " canvas")).to_be_visible()
                entries = page.locator("[data-landmark-id]").evaluate_all("(items) => items.map(i => i.dataset.landmarkId)")
                require(entries == catalogue, f"{width}px: globe catalogue order or coverage differs")
                reports = {}
                for landmark in selected or catalogue:
                    canvas = LANDING + f'[data-mode="building:{landmark}"] canvas'
                    baseline = page.evaluate("window.landmarkDraws.count")
                    entry = page.locator(f'[data-landmark-id="{landmark}"]')
                    if desktop:
                        entry.click()
                    else:
                        entry.tap()
                    try:
                        expect(page.locator(canvas)).to_be_visible()
                        page.wait_for_function("""([selector, before]) => {
                            const canvas = document.querySelector(selector);
                            return window.landmarkDraws.last.get(canvas) > before;
                        }""", arg=[canvas, baseline])
                        expect(page.locator(LANDING + " canvas")).to_have_count(1)
                        overflow = page.evaluate("document.documentElement.scrollWidth - innerWidth")
                        require(overflow == 0, f"{width}px: {landmark} overflows by {overflow}px")
                        modes = {}
                        if desktop:
                            previous_frame = None
                            close = button(page, "收起介绍")
                            if close.is_visible():
                                close.click()
                            for mode in ("建筑白模", "线框结构", "实体材质"):
                                previous = page.evaluate('window.landmarkDraws.count')
                                control = button(page, mode)
                                control.click()
                                expect(control).to_have_attribute("aria-pressed", "true")
                                page.wait_for_function('''([selector, before]) => {
                                    const canvas = document.querySelector(selector);
                                    return window.landmarkDraws.last.get(canvas) > before;
                                }''', arg=[canvas, previous])
                                page.wait_for_timeout(150)
                                frame = page.locator(canvas).screenshot(animations='disabled')
                                current = Image.open(BytesIO(frame)).convert('RGB')
                                if previous_frame is not None:
                                    difference = ImageChops.difference(current, previous_frame).convert('L')
                                    changed = sum(difference.histogram()[16:])
                                    require(changed > 100, f'{landmark}: {mode} changed only {changed} pixels')
                                previous_frame = current
                                modes[mode] = hashlib.sha256(frame).hexdigest()
                            require(len(set(modes.values())) == 3, f'{landmark}: display modes returned identical frames')
                        reports[landmark] = {"webglDrawn": True, "overflow": overflow, "displayModes": modes}
                        button(page, "返回地球").first.click()
                        expect(page.locator(GLOBE + " canvas")).to_be_visible()
                    except Exception as error:
                        raise RuntimeError(f"{width}px: {landmark}: {error}") from error
                require(not errors, f"{width}px: {errors}")
                result[str(width)] = {"viewport": [width, height], "emulatedTouch": not desktop,
                                      "landmarks": reports, "errors": errors}
                print(f"{width}px: {len(reports)} landmarks rendered", flush=True)
            finally:
                context.close()
        require(revision == source_revision(), 'Source changed during browser verification')
        return {"browser": browser.version, "production": base_url, "viewports": result, 'revision': revision}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--production", default="http://127.0.0.1:4187/night-web/")
    parser.add_argument("--research-only", action="store_true")
    parser.add_argument("--browser-only", action="store_true")
    parser.add_argument('--landmark', action='append', help='Limit browser checks to selected IDs')
    parser.add_argument("--output", type=Path, default=ROOT / "local/catalogue-verification.json")
    args = parser.parse_args()
    if args.browser_only and args.research_only:
        parser.error('Choose one check')
    data = (REPO / 'src/data/landmarks.ts').read_text(encoding='utf-8')
    catalogue = re.findall(r"^    id: '([a-z0-9-]+)',\n    index:", data, re.M)
    if args.landmark and not set(args.landmark) <= set(catalogue):
        parser.error('Unknown landmark')
    summary = None
    if not args.browser_only:
        try:
            _, summary = verify_research()
        except (ValueError, OSError) as exc:
            summary = {'error': str(exc)}
        print(f"Research: {summary}", flush=True)
    failed = bool(summary and (summary.get('missingCards') or summary.get('error')))
    if args.research_only:
        return int(failed)
    result = {"research": summary, **verify_browser(catalogue, args.production, args.landmark)}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Local report: {args.output.resolve()}")
    return int(failed)


if __name__ == "__main__":
    sys.exit(main())
