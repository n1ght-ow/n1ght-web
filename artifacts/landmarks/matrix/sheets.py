"""Build review contact sheets and real-photo comparisons for one landmark.

Supports both v2 compact plans (schema 3: macro/detail/local-extra at high resolution)
and legacy 169-view plans (schema 2).

If <round>/<id>/refs.json exists, also renders sheets/compare-real.jpg pairing each
real-world reference photo with the matching model shot (or a real/before/after triptych).

refs.json example:
[
  {"label": "西立面实景", "ref": "refs/west.jpg", "view": "M-front", "note": "核对穹顶与双前厅比例"}
]
"""
from __future__ import annotations

import argparse
import json
import sys
from collections import defaultdict
from pathlib import Path

import subprocess
import tempfile

try:
    from PIL import Image, ImageDraw, ImageFont, ImageOps
    HAS_PIL = True
except ImportError:
    Image = ImageDraw = ImageFont = ImageOps = None  # type: ignore[assignment]
    HAS_PIL = False

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import REPO, ROUND, VIEWS_DIR

BG = (8, 10, 16)
PANEL = (18, 21, 29)
TEXT = (226, 229, 236)
DIM = (140, 150, 168)
ACCENT = (212, 168, 83)
LABEL_H = 26


def load_font(size: int):
    if not HAS_PIL:
        return None
    for candidate in (
        "C:/Windows/Fonts/msyh.ttc",
        "C:/Windows/Fonts/msyhbd.ttc",
        "C:/Windows/Fonts/simhei.ttf",
        "C:/Windows/Fonts/arial.ttf",
        "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
        "/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc",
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


class _ImTile:
    def __init__(self, path: Path, w: int, h: int, label: str | None = None, accent: bool = False):
        self.path = path
        self.w = w
        self.h = h
        self.label = label
        self.accent = accent


class _ImGrid:
    def __init__(self, tiles: list[_ImTile], cols: int, cell_w: int, cell_h: int, title: str, subtitle: str = ""):
        self.tiles = tiles
        self.cols = cols
        self.cell_w = cell_w
        self.cell_h = cell_h
        self.title = title
        self.subtitle = subtitle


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


def tile_from_path(path: Path, w: int, h: int, label: str | None = None, accent: bool = False):
    if not HAS_PIL:
        return _ImTile(path, w, h, label, accent)
    label_h = LABEL_H if label is not None else 0
    out = Image.new("RGB", (w, h + label_h), PANEL)
    if not path.is_file():
        draw = ImageDraw.Draw(out)
        draw.text((16, h // 2 - 10), f"Missing: {path.name}", fill=ACCENT, font=F_LABEL)
    else:
        try:
            with Image.open(path) as raw:
                im = raw.convert("RGBA")
            backdrop = Image.new("RGB", im.size, (11, 14, 20))
            backdrop.paste(im, mask=im.getchannel("A"))
            fitted = ImageOps.contain(backdrop, (w, h), Image.LANCZOS)
            out.paste(fitted, ((w - fitted.width) // 2, (h - fitted.height) // 2))
        except OSError as exc:
            raise ValueError(f"Cannot read {path}") from exc
    if label is not None:
        draw = ImageDraw.Draw(out)
        draw.rectangle([0, h, w, h + label_h], fill=(24, 20, 14) if accent else (14, 17, 24))
        clipped = label
        while clipped and draw.textlength(clipped, font=F_LABEL) > w - 12:
            clipped = clipped[:-1]
        draw.text((6, h + 4), clipped, fill=ACCENT if accent else TEXT, font=F_LABEL)
    return out


def tile(record: dict, w: int, h: int, label: str | None = None):
    path = ROUND / record.get("screenshot", "")
    if not record.get("screenshot") or not path.exists():
        raise ValueError(f"Missing image: {path}")
    return tile_from_path(path, w, h, label)


def title_bar(width: int, title: str, subtitle: str = "", height: int = 48):
    bar = Image.new("RGB", (width, height), BG)
    draw = ImageDraw.Draw(bar)
    draw.text((10, 4), title, fill=TEXT, font=F_TITLE)
    if subtitle:
        draw.text((12, height - 19), subtitle, fill=DIM, font=F_SMALL)
    return bar


def grid(records, cols: int, cell_w: int, cell_h: int, title: str, subtitle: str = ""):
    if not HAS_PIL:
        im_tiles: list[_ImTile] = []
        for item in records:
            if item[1] is None and isinstance(item[0], _ImTile):
                im_tiles.append(item[0])
            else:
                rec, label = item
                im_tiles.append(tile(rec, cell_w, cell_h, label))
        return _ImGrid(im_tiles, cols, cell_w, cell_h, title, subtitle)
    rows = (len(records) + cols - 1) // cols
    width = cols * cell_w
    header = title_bar(width, title, subtitle)
    body = Image.new("RGB", (width, max(1, rows) * (cell_h + LABEL_H)), BG)
    for i, item in enumerate(records):
        r, c = divmod(i, cols)
        if item[1] is None and isinstance(item[0], Image.Image):
            body.paste(item[0], (c * cell_w, r * (cell_h + LABEL_H)))
        else:
            rec, label = item  # type: ignore[misc]
            body.paste(tile(rec, cell_w, cell_h, label), (c * cell_w, r * (cell_h + LABEL_H)))
    out = Image.new("RGB", (width, header.height + body.height), BG)
    out.paste(header, (0, 0))
    out.paste(body, (0, header.height))
    return out


def _ascii_safe(text: str) -> str:
    # Keep ASCII labels crisp when CJK fonts are absent on headless Linux ImageMagick
    return text.encode("ascii", "ignore").decode("ascii").strip() or "view"


def _im_font_args() -> list[str]:
    for cand in (
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/opentype/unifont/unifont.otf",
        "/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf",
    ):
        if Path(cand).is_file():
            return ["-font", cand]
    return []


def save_jpg(image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if HAS_PIL:
        image.save(path, "JPEG", quality=88, optimize=True)
        return
    assert isinstance(image, _ImGrid)
    cols = max(1, image.cols)
    rows = max(1, (len(image.tiles) + cols - 1) // cols)
    w, h = image.cell_w, image.cell_h
    font_args = _im_font_args()
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        tile_paths: list[str] = []
        for idx, t in enumerate(image.tiles):
            out_tile = tmp_dir / f"t{idx:03d}.png"
            lbl = _ascii_safe(t.label or "")
            lbl_bg = "#18140e" if t.accent else "#0e1118"
            lbl_fg = "#d4a853" if t.accent else "#e2e5ec"
            if t.path.is_file():
                cmd = [
                    "convert",
                    str(t.path),
                    "-background", "#0b0e14",
                    "-alpha", "remove",
                    "-alpha", "off",
                    "-resize", f"{w}x{h}",
                    "-background", "#12151d",
                    "-gravity", "center",
                    "-extent", f"{w}x{h}",
                    "(", "-size", f"{w}x{LABEL_H}", f"xc:{lbl_bg}",
                    *font_args, "-fill", lbl_fg, "-gravity", "west", "-pointsize", "14",
                    "-annotate", "+8+0", lbl[:72], ")",
                    "-append",
                    str(out_tile),
                ]
            else:
                cmd = [
                    "convert",
                    "-size", f"{w}x{h + LABEL_H}", "xc:#12151d",
                    *font_args, "-fill", "#d4a853", "-gravity", "center", "-pointsize", "16",
                    "-annotate", "+0+0", f"Missing: {t.path.name}",
                    str(out_tile),
                ]
            subprocess.run(cmd, check=True)
            tile_paths.append(str(out_tile))
        # Pad empty cells in final row
        total_cells = rows * cols
        while len(tile_paths) < total_cells:
            blank = tmp_dir / f"blank{len(tile_paths):03d}.png"
            subprocess.run(["convert", "-size", f"{w}x{h + LABEL_H}", "xc:#080a10", str(blank)], check=True)
            tile_paths.append(str(blank))
        body_path = tmp_dir / "body.png"
        subprocess.run(
            [
                "montage", *tile_paths,
                "-tile", f"{cols}x{rows}",
                "-geometry", "+0+0",
                "-background", "#080a10",
                str(body_path),
            ],
            check=True,
        )
        header_path = tmp_dir / "header.png"
        hdr_title = _ascii_safe(image.title)
        subprocess.run(
            [
                "convert",
                "-size", f"{cols * w}x40", "xc:#080a10",
                *font_args, "-fill", "#e2e5ec", "-gravity", "west", "-pointsize", "20",
                "-annotate", "+12+0", hdr_title,
                str(header_path),
            ],
            check=True,
        )
        subprocess.run(
            ["convert", str(header_path), str(body_path), "-append", "-quality", "88", str(path)],
            check=True,
        )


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


def id_map(manifest: dict | None) -> dict[str, dict]:
    if not manifest:
        return {}
    return {r["id"]: r for r in manifest.get("views", []) if r.get("status") == "ok"}


def resolve_ref_path(landmark: str, ref_value: str) -> Path:
    raw = Path(ref_value)
    if raw.is_absolute():
        return raw
    for base in (ROUND / landmark, ROUND, REPO):
        candidate = (base / raw).resolve()
        if candidate.is_file():
            return candidate
    return (ROUND / landmark / raw).resolve()


def real_compare_sheet(landmark: str, manifests: dict[str, dict | None], out_dir: Path, compare_phases: tuple[str, str] | None = None) -> int:
    refs_path = ROUND / landmark / "refs.json"
    if not refs_path.is_file():
        return 0
    refs = json.loads(refs_path.read_text(encoding="utf-8"))
    if not isinstance(refs, list) or not refs:
        return 0

    name = landmark_name(landmark)
    before_m = manifests.get("before")
    after_m = manifests.get("after")
    if compare_phases:
        left_name, right_name = compare_phases
        before_m = manifests.get(left_name) or read_manifest(landmark, left_name)
        after_m = manifests.get(right_name) or read_manifest(landmark, right_name)
    else:
        if after_m is None:
            for candidate in ("iter", "iter-white", "white"):
                if manifests.get(candidate):
                    after_m = manifests[candidate]
                    break
        if before_m is None:
            before_m = read_manifest(landmark, "before")
        if after_m is None:
            after_m = read_manifest(landmark, "after")

    if not after_m and not before_m:
        return 0

    before_map = id_map(before_m)
    after_map = id_map(after_m)
    has_pair = bool(before_m and after_m and before_m is not after_m)
    cols = 3 if has_pair else 2
    cell_w, cell_h = 640, 504
    tiles: list[tuple[Image.Image, None]] = []

    after_label = (after_m or {}).get("phase", "model")
    before_label = (before_m or {}).get("phase", "before")

    for entry in refs:
        vid = entry.get("view", "")
        label = entry.get("label", vid)
        note = entry.get("note", "")
        ref_path = resolve_ref_path(landmark, entry.get("ref", ""))
        tiles.append((tile_from_path(ref_path, cell_w, cell_h, f"实景 · {label}" + (f" · {note}" if note else ""), accent=True), None))
        if has_pair:
            b_rec = before_map.get(vid)
            a_rec = after_map.get(vid)
            if b_rec:
                tiles.append((tile(b_rec, cell_w, cell_h, f"{before_label} · {vid}"), None))
            else:
                tiles.append((tile_from_path(ROUND / "missing.png", cell_w, cell_h, f"{before_label} · 缺少 {vid}"), None))
            if a_rec:
                tiles.append((tile(a_rec, cell_w, cell_h, f"{after_label} · {vid}"), None))
            else:
                tiles.append((tile_from_path(ROUND / "missing.png", cell_w, cell_h, f"{after_label} · 缺少 {vid}"), None))
        else:
            rec = after_map.get(vid) or before_map.get(vid)
            tag = after_label if after_map.get(vid) else before_label
            if rec:
                tiles.append((tile(rec, cell_w, cell_h, f"{tag} · {vid}"), None))
            else:
                tiles.append((tile_from_path(ROUND / "missing.png", cell_w, cell_h, f"{tag} · 缺少 {vid}"), None))

    subtitle = "左：实景参考 / 中：修前 / 右：修后" if has_pair else "左：实景参考 / 右：当前模型"
    img = grid(tiles, cols, cell_w, cell_h, f"{name} · 实景对照", subtitle)
    save_jpg(img, out_dir / "compare-real.jpg")
    return 1


def phase_sheets_compact(landmark: str, phase: str, manifest: dict, out_dir: Path) -> int:
    name = landmark_name(landmark)
    records = [r for r in manifest.get("views", []) if r.get("status") == "ok"]
    macro = [r for r in records if r.get("kind") == "macro"]
    detail = [r for r in records if r.get("kind") in ("detail", "local-extra")]
    count = 0
    if macro:
        items = [(r, f"{r['id']} · {r.get('label', '')}") for r in macro]
        img = grid(
            items,
            5,
            640,
            504,
            f"{name} · {phase} · 宏观骨架（{len(macro)} 机位）",
            "四向正立面 / 四向 3/4 / 正俯视 / 贴地低仰 · 模型局部坐标 +Z 为 0°",
        )
        save_jpg(img, out_dir / f"sheet-{phase}-macro.jpg")
        count += 1
    if detail:
        items = [(r, f"{r['id']} · {r.get('label', '')}") for r in detail]
        img = grid(
            items,
            3,
            640,
            504,
            f"{name} · {phase} · 结构与热点细节（{len(detail)} 机位）",
            "含基座/冠部/交互热点及 extra-views 定向特写",
        )
        save_jpg(img, out_dir / f"sheet-{phase}-detail.jpg")
        count += 1
    return count


def phase_sheets_legacy(landmark: str, phase: str, manifest: dict, out_dir: Path) -> int:
    name = landmark_name(landmark)
    records = [r for r in manifest.get("views", []) if r.get("status") == "ok"]
    pano = [r for r in records if r.get("kind") == "panorama"]
    local = [r for r in records if str(r.get("kind", "")).startswith("local")]
    count = 0
    for key, ring in by_ring(records).items():
        items = [(r, f"{float(r.get('azimuthDeg') or 0):g}° · {r['id']}") for r in ring]
        img = grid(items, 6, 320, 252, f"{name} · {phase} · {ring_title(key)}", f"{len(ring)} 机位 · 模型局部坐标 +Z 为 0°")
        save_jpg(img, out_dir / f"sheet-{phase}-pano-{key}.jpg")
        count += 1
    for kind, label in (("local-mid", "建筑局部中景"), ("local-close", "构件近景"), ("local-extra", "追加专项机位")):
        subset = [r for r in local if r.get("kind") == kind]
        if not subset:
            continue
        cols = 3 if kind == 'local-close' else 4
        for start in range(0, len(subset), 12):
            items = [(r, f"{r['id']} · {r.get('label', '')}") for r in subset[start:start + 12]]
            img = grid(items, cols, 500, 394, f"{name} · {phase} · {label} · {start // 12 + 1}", "细部请查看原图。")
            save_jpg(img, out_dir / f"sheet-{phase}-{kind}-{start // 12 + 1}.jpg")
            count += 1
    ordered = pano + local
    items = [(r, f"{r['id']}" if r.get("kind") == "panorama" else f"{r['id']} · {r.get('label', '')}") for r in ordered]
    img = grid(items, 12, 232, 184, f"{name} · {phase} · 机位总览", f"远景 {len(pano)} · 局部 {len(local)} · {len(ordered)} 张截图")
    save_jpg(img, out_dir / f"overview-{phase}.jpg")
    count += 1
    return count


def compare_sheets_compact(landmark: str, left_label: str, before: dict, right_label: str, after: dict, out_dir: Path) -> int:
    name = landmark_name(landmark)
    b = id_map(before)
    a = id_map(after)
    common_ids = [r["id"] for r in before.get("views", []) if r.get("status") == "ok" and r["id"] in a]
    count = 0
    for kind, fname, title in (
        ("macro", "compare-macro.jpg", "宏观骨架同机位对照"),
        ("detail", "compare-detail.jpg", "细节与热点同机位对照"),
    ):
        ids = [rid for rid in common_ids if b[rid].get("kind") == kind or (kind == "detail" and b[rid].get("kind") == "local-extra")]
        if not ids:
            continue
        items = [
            (rec, f"{rid} · {lbl}")
            for rid in ids
            for rec, lbl in ((b[rid], left_label), (a[rid], right_label))
        ]
        img = grid(items, 2, 640, 504, f"{name} · {title}", f"左：{left_label} / 右：{right_label}")
        save_jpg(img, out_dir / fname)
        count += 1
    return count


def compare_sheets_legacy(landmark: str, before: dict, after: dict, out_dir: Path) -> int:
    name = landmark_name(landmark)
    b = id_map(before)
    a = id_map(after)
    common_ids = [r["id"] for r in before.get("views", []) if r.get("status") == "ok" and r["id"] in a]
    count = 0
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
            header = title_bar(cols * w, f"{name} · 同机位对照 · {ring_title(key)} · {chunk_index // 12 + 1}", "上行修前 / 下行修后")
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
            header = title_bar(len(chunk) * w, f"{name} · 同机位对照 · 建筑局部中景 · {ci // 6 + 1}", "上行修前 / 下行修后")
            out = Image.new("RGB", (len(chunk) * w, header.height + body.height), BG)
            out.paste(header, (0, 0))
            out.paste(body, (0, header.height))
            save_jpg(out, out_dir / f"compare-local-mid-{ci // 6 + 1}.jpg")
            count += 1
    for kind in ('local-close', 'local-extra'):
        ids = [rid for rid in common_ids if b[rid]['kind'] == kind]
        for start in range(0, len(ids), 6):
            items = [(record, f"{rid} · {label}") for rid in ids[start:start + 6]
                     for record, label in ((b[rid], '修前'), (a[rid], '修后'))]
            page = start // 6 + 1
            img = grid(items, 2, 600, 473, f'{name} · {kind} · {page}', '左侧修前，右侧修后。')
            save_jpg(img, out_dir / f'compare-{kind}-{page}.jpg')
            count += 1
    return count


def is_compact_manifest(manifest: dict) -> bool:
    if manifest.get("planSchema") == 3:
        return True
    return any(v.get("kind") == "macro" for v in manifest.get("views", []))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--landmark", required=True)
    parser.add_argument("--phases", default=None, help="comma list, default before,after")
    parser.add_argument("--compare-phases", default=None, help="e.g. before,iter")
    args = parser.parse_args()
    out_dir = ROUND / args.landmark / "sheets"
    out_dir.mkdir(parents=True, exist_ok=True)
    phases = [p.strip() for p in (args.phases or "before,after").split(",") if p.strip()]
    manifests = {p: read_manifest(args.landmark, p) for p in phases}
    total = 0
    for phase, manifest in manifests.items():
        if not manifest:
            print(f"skip {phase}: manifest missing")
            continue
        if is_compact_manifest(manifest):
            n = phase_sheets_compact(args.landmark, phase, manifest, out_dir)
        else:
            n = phase_sheets_legacy(args.landmark, phase, manifest, out_dir)
        print(f"{phase}: {n} sheets")
        total += n

    cmp_pair: tuple[str, str] | None = None
    if args.compare_phases:
        parts = [p.strip() for p in args.compare_phases.split(",")]
        if len(parts) == 2:
            cmp_pair = (parts[0], parts[1])
            left_m = manifests.get(parts[0]) or read_manifest(args.landmark, parts[0])
            right_m = manifests.get(parts[1]) or read_manifest(args.landmark, parts[1])
            if left_m and right_m:
                if is_compact_manifest(right_m) or is_compact_manifest(left_m):
                    n = compare_sheets_compact(args.landmark, parts[0], left_m, parts[1], right_m, out_dir)
                else:
                    n = compare_sheets_legacy(args.landmark, left_m, right_m, out_dir)
                print(f"compare ({parts[0]} vs {parts[1]}): {n} sheets")
                total += n
    elif manifests.get("before") and manifests.get("after"):
        if is_compact_manifest(manifests["after"]) or is_compact_manifest(manifests["before"]):
            n = compare_sheets_compact(args.landmark, "修前", manifests["before"], "修后", manifests["after"], out_dir)
        else:
            n = compare_sheets_legacy(args.landmark, manifests["before"], manifests["after"], out_dir)
        print(f"compare: {n} sheets")
        total += n

    real_n = real_compare_sheet(args.landmark, manifests, out_dir, cmp_pair)
    if real_n:
        print(f"real compare: {real_n} sheet (compare-real.jpg)")
        total += real_n

    print(f"sheets written: {total} -> {out_dir}")


if __name__ == "__main__":
    main()
