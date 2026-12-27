"""Build review contact sheets for one landmark (per phase + aligned before/after).

Usage:
  python artifacts/landmarks/matrix/sheets.py --landmark temple-of-heaven

Reads the manifests written by capture.py and writes JPGs under
artifacts/landmarks/local/<run>/<id>/sheets/.
"""
from __future__ import annotations

import argparse
import json
import sys
from collections import defaultdict
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import ROUND, VIEWS_DIR

BG = (8, 10, 16)
PANEL = (18, 21, 29)
TEXT = (226, 229, 236)
DIM = (140, 150, 168)
ACCENT = (212, 168, 83)
LABEL_H = 24


def load_font(size: int) -> ImageFont.ImageFont:
    for candidate in (
        "C:/Windows/Fonts/msyh.ttc",
        "C:/Windows/Fonts/msyhbd.ttc",
        "C:/Windows/Fonts/simhei.ttf",
        "C:/Windows/Fonts/arial.ttf",
    ):
        try:
            return ImageFont.truetype(candidate, size)
        except Exception:
            continue
    return ImageFont.load_default()


F_TITLE = load_font(26)
F_SUB = load_font(16)
F_LABEL = load_font(14)
F_SMALL = load_font(12)


def read_manifest(landmark: str, phase: str):
    path = ROUND / landmark / phase / "manifest.json"
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def landmark_name(landmark: str) -> str:
    try:
        index = json.loads((VIEWS_DIR / "index.json").read_text(encoding="utf-8"))
        for row in index:
            if row.get("landmark") == landmark:
                return row.get("nameZh") or landmark
    except Exception:
        pass
    return landmark


def tile(record: dict, w: int, h: int, label: str | None = None) -> Image.Image:
    label_h = LABEL_H if label is not None else 0
    out = Image.new("RGB", (w, h + label_h), PANEL)
    path = ROUND / record.get("screenshot", "")
    if record.get("screenshot") and path.exists():
        try:
            with Image.open(path) as raw:
                im = raw.convert("RGBA")
            backdrop = Image.new("RGB", im.size, (11, 14, 20))
            backdrop.paste(im, mask=im.getchannel("A"))
            fitted = ImageOps.contain(backdrop, (w, h), Image.LANCZOS)
        except OSError as exc:
            raise ValueError(f"Cannot read {path}") from exc
    else:
        raise ValueError(f"Missing image: {path}")
    out.paste(fitted, ((w - fitted.width) // 2, (h - fitted.height) // 2))
    if label is not None:
        draw = ImageDraw.Draw(out)
        draw.rectangle([0, h, w, h + label_h], fill=(14, 17, 24))
        clipped = label
        while clipped and draw.textlength(clipped, font=F_LABEL) > w - 12:
            clipped = clipped[:-1]
        draw.text((6, h + 3), clipped, fill=TEXT, font=F_LABEL)
    return out


def title_bar(width: int, title: str, subtitle: str = "", height: int = 46) -> Image.Image:
    bar = Image.new("RGB", (width, height), BG)
    draw = ImageDraw.Draw(bar)
    draw.text((10, 4), title, fill=TEXT, font=F_TITLE)
    if subtitle:
        draw.text((12, height - 19), subtitle, fill=DIM, font=F_SMALL)
    return bar


def grid(records: list[tuple[dict, str]], cols: int, cell_w: int, cell_h: int, title: str, subtitle: str = "") -> Image.Image:
    rows = (len(records) + cols - 1) // cols
    width = cols * cell_w
    header = title_bar(width, title, subtitle)
    body = Image.new("RGB", (width, rows * (cell_h + LABEL_H)), BG)
    for i, (record, label) in enumerate(records):
        r, c = divmod(i, cols)
        body.paste(tile(record, cell_w, cell_h, label), (c * cell_w, r * (cell_h + LABEL_H)))
    out = Image.new("RGB", (width, header.height + body.height), BG)
    out.paste(header, (0, 0))
    out.paste(body, (0, header.height))
    return out


def save_jpg(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, "JPEG", quality=84, optimize=True)


def ring_key(record: dict) -> str:
    el = float(record.get("elevationDeg") or 0)
    return f"{el:g}".replace(".", "p")


def by_ring(records: list[dict]) -> dict[str, list[dict]]:
    rings: dict[str, list[dict]] = defaultdict(list)
    for record in records:
        if record.get("kind") == "panorama" and record.get("status") == "ok":
            rings[ring_key(record)].append(record)
    for ring in rings.values():
        ring.sort(key=lambda r: float(r.get("azimuthDeg") or 0))
    return rings


def ring_title(key: str) -> str:
    names = {
        "0": "近地平线 0°–5°",
        "2p5": "近地平线 0°–5°",
        "15": "低斜视 15°",
        "30": "中低斜视 30°",
        "45": "中高斜视 45°",
        "60": "高斜视 60°",
        "75": "近俯视 75°",
        "90": "正俯视 90°",
    }
    return names.get(key, f"仰角 {key}°")


def phase_sheets(landmark: str, phase: str, manifest: dict, out_dir: Path) -> int:
    name = landmark_name(landmark)
    records = [r for r in manifest.get("views", []) if r.get("status") == "ok"]
    pano = [r for r in records if r.get("kind") == "panorama"]
    local = [r for r in records if str(r.get("kind", "")).startswith("local")]
    count = 0
    for key, ring in by_ring(records).items():
        cols = 6
        items = [(r, f"{float(r.get('azimuthDeg') or 0):g}° · {r['id']}") for r in ring]
        img = grid(
            items,
            cols,
            320,
            252,
            f"{name} · {phase} · {ring_title(key)}",
            f"{len(ring)} 机位 · 模型局部坐标 +Z 为 0°",
        )
        save_jpg(img, out_dir / f"sheet-{phase}-pano-{key}.jpg")
        count += 1
    # local mid and close each in their own 4-column sheet
    for kind, label in (("local-mid", "建筑局部中景"), ("local-close", "构件近景"), ("local-extra", "追加专项机位")):
        subset = [r for r in local if r.get("kind") == kind]
        if not subset:
            continue
        cols = 3 if kind == 'local-close' else 4
        for start in range(0, len(subset), 12):
            items = [(r, f"{r['id']} · {r.get('label', '')}") for r in subset[start:start+12]]
            img = grid(items, cols, 500, 394, f"{name} · {phase} · {label} · {start//12+1}",
                       '近景每行依次为定位、侧向进深、接合处。细部请查看原图。')
            save_jpg(img, out_dir / f"sheet-{phase}-{kind}-{start//12+1}.jpg")
            count += 1
    # whole-phase overview
    ordered = pano + local
    items = [
        (r, f"{r['id']}" if r.get("kind") == "panorama" else f"{r['id']} · {r.get('label', '')}")
        for r in ordered
    ]
    img = grid(
        items,
        12,
        232,
        184,
        f"{name} · {phase} · 机位总览",
        f"远景 {len(pano)} · 局部 {len(local)} · {len(ordered)} 张截图",
    )
    save_jpg(img, out_dir / f"overview-{phase}.jpg")
    count += 1
    return count


def id_map(manifest: dict) -> dict[str, dict]:
    return {r["id"]: r for r in manifest.get("views", []) if r.get("status") == "ok"}


def compare_sheets(landmark: str, before: dict, after: dict, out_dir: Path) -> int:
    name = landmark_name(landmark)
    b = id_map(before)
    a = id_map(after)
    common_ids = [r["id"] for r in before.get("views", []) if r.get("status") == "ok" and r["id"] in a]
    count = 0
    # panorama pairs, chunks of 12 views: two rows (before, after)
    rings_b: dict[str, list[dict]] = defaultdict(list)
    for rid in common_ids:
        rec = b[rid]
        if rec.get("kind") == "panorama":
            rings_b[ring_key(rec)].append(rec)
    for key, ring in rings_b.items():
        ring.sort(key=lambda r: float(r.get("azimuthDeg") or 0))
        for chunk_index in range(0, len(ring), 12):
            chunk = ring[chunk_index:chunk_index + 12]
            w, h = 264, 208
            cols = len(chunk)
            body = Image.new("RGB", (cols * w, 2 * (h + LABEL_H)), BG)
            for i, rec in enumerate(chunk):
                az = float(rec.get("azimuthDeg") or 0)
                body.paste(tile(rec, w, h, f"{az:g}° · before"), (i * w, 0))
                body.paste(tile(a[rec["id"]], w, h, f"{az:g}° · after"), (i * w, h + LABEL_H))
            header = title_bar(
                cols * w,
                f"{name} · 同机位对照 · {ring_title(key)} · {chunk_index // 12 + 1}",
                "上行修前 / 下行修后 · 方位交错按机位清单",
            )
            out = Image.new("RGB", (cols * w, header.height + body.height), BG)
            out.paste(header, (0, 0))
            out.paste(body, (0, header.height))
            save_jpg(out, out_dir / f"compare-pano-{key}-{chunk_index // 12 + 1}.jpg")
            count += 1

    mid = [b[i] for i in common_ids if b[i].get("kind") == "local-mid"]
    if mid:
        for ci in range(0, len(mid), 6):
            chunk = mid[ci:ci + 6]
            w, h = 320, 252
            body = Image.new("RGB", (len(chunk) * w, 2 * (h + LABEL_H)), BG)
            for i, rec in enumerate(chunk):
                short = f"{rec.get('label', rec['id'])}".replace("局部中景 · ", "")
                body.paste(tile(rec, w, h, f"{short} · before"), (i * w, 0))
                body.paste(tile(a[rec["id"]], w, h, f"{short} · after"), (i * w, h + LABEL_H))
            header = title_bar(
                len(chunk) * w,
                f"{name} · 同机位对照 · 建筑局部中景 · {ci // 6 + 1}",
                "上行修前 / 下行修后 · 基座与入口 / 主体立面与转角 / 顶部与屋面",
            )
            out = Image.new("RGB", (len(chunk) * w, header.height + body.height), BG)
            out.paste(header, (0, 0))
            out.paste(body, (0, header.height))
            save_jpg(out, out_dir / f"compare-local-mid-{ci // 6 + 1}.jpg")
            count += 1

    for kind in ('local-close', 'local-extra'):
        ids = [rid for rid in common_ids if b[rid]['kind'] == kind]
        for start in range(0, len(ids), 6):
            items = [(record, f"{rid} · {label}") for rid in ids[start:start+6]
                     for record, label in ((b[rid], '修前'), (a[rid], '修后'))]
            page = start // 6 + 1
            img = grid(items, 2, 600, 473, f'{name} · {kind} · {page}', '左侧修前，右侧修后。逐行比对，疑点回看原图。')
            save_jpg(img, out_dir / f'compare-{kind}-{page}.jpg')
            count += 1
    return count


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--landmark", required=True)
    parser.add_argument("--phases", default=None, help="comma list, default before,after")
    args = parser.parse_args()
    out_dir = ROUND / args.landmark / "sheets"
    out_dir.mkdir(parents=True, exist_ok=True)
    phases = (args.phases or "before,after").split(",")
    manifests = {p: read_manifest(args.landmark, p) for p in phases}
    total = 0
    for phase, manifest in manifests.items():
        if not manifest:
            print(f"skip {phase}: manifest missing")
            continue
        n = phase_sheets(args.landmark, phase, manifest, out_dir)
        print(f"{phase}: {n} sheets")
        total += n
    if manifests.get("before") and manifests.get("after"):
        n = compare_sheets(args.landmark, manifests["before"], manifests["after"], out_dir)
        print(f"compare: {n} sheets")
        total += n
    print(f"sheets written: {total} -> {out_dir}")


if __name__ == "__main__":
    main()
