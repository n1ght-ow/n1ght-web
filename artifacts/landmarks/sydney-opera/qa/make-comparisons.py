from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps
from scipy import ndimage

ROOT = Path(r"C:\Users\qsr\night-web")
BASE = ROOT / "artifacts" / "landmarks" / "sydney-opera"
REFS = BASE / "references"
SHOTS = BASE / "screenshots"
OUT = BASE / "evidence" / "comparisons"
OUT.mkdir(parents=True, exist_ok=True)

FONT_REGULAR = r"C:\Windows\Fonts\msyh.ttc"
FONT_BOLD = r"C:\Windows\Fonts\msyhbd.ttc"


def font(size: int, bold: bool = False):
    return ImageFont.truetype(FONT_BOLD if bold else FONT_REGULAR, size)


def cover(image: Image.Image, size: tuple[int, int]) -> Image.Image:
    return ImageOps.fit(image.convert("RGB"), size, method=Image.Resampling.LANCZOS)


def panel(
    canvas: Image.Image,
    image: Image.Image,
    xy: tuple[int, int],
    size: tuple[int, int],
    label: str,
    sublabel: str,
) -> None:
    draw = ImageDraw.Draw(canvas)
    x, y = xy
    draw.rounded_rectangle(
        (x - 1, y - 1, x + size[0] + 1, y + size[1] + 1),
        radius=8,
        outline="#31343c",
        width=1,
    )
    canvas.paste(cover(image, size), (x, y))
    label_font = font(26, True)
    sub_font = font(17)
    draw.rectangle((x, y, x + size[0], y + 54), fill="#0b0e14")
    draw.text((x + 18, y + 10), label, font=label_font, fill="#f4f1ea")
    box = draw.textbbox((0, 0), sublabel, font=sub_font)
    draw.text(
        (x + size[0] - (box[2] - box[0]) - 18, y + 17),
        sublabel,
        font=sub_font,
        fill="#a9b0bb",
    )


def comparison_sheet(
    filename: str,
    title: str,
    reference: tuple[Path, str, str],
    before: tuple[Path, str, str],
    after: tuple[Path, str, str],
    note: str,
) -> None:
    width = 1860
    height = 780
    image = Image.new("RGB", (width, height), "#0b0c0e")
    draw = ImageDraw.Draw(image)
    draw.text((46, 28), title, font=font(32, True), fill="#f4f1ea")
    draw.text((47, 76), note, font=font(18), fill="#9398a3")
    panel_size = (578, 520)
    top = 128
    for index, item in enumerate([reference, before, after]):
        path, label, sub = item
        panel(
            image,
            Image.open(path),
            (46 + index * 594, top),
            panel_size,
            label,
            sub,
        )
    draw.line((46, 686, width - 46, 686), fill="#2c2f36", width=1)
    draw.text(
        (46, 704),
        "实景照片仅用于本地核验，许可见 research.md；网页画面来自 1440×900、单倍像素的 Chromium 实测截图。",
        font=font(17),
        fill="#8d93a0",
    )
    image.save(OUT / filename, quality=92, subsampling=1)


def largest_mask_bbox(
    image: Image.Image,
    crop: tuple[int, int, int, int],
    threshold: int = 158,
):
    rgb = np.asarray(image.convert("RGB"), dtype=np.int16)
    x0, y0, x1, y1 = crop
    region = rgb[y0:y1, x0:x1]
    red, green, blue = region[:, :, 0], region[:, :, 1], region[:, :, 2]
    mask = (
        (red >= threshold)
        & (green >= threshold - 5)
        & (blue >= threshold - 35)
        & (red >= blue - 10)
        & (green >= blue - 13)
    )
    mask = ndimage.binary_closing(mask, iterations=2)
    mask = ndimage.binary_opening(mask, iterations=1)
    labels, count = ndimage.label(mask)
    selected = np.zeros_like(mask)
    for index in range(1, count + 1):
        component = labels == index
        area = int(component.sum())
        if area < 350:
            continue
        ys, xs = np.where(component)
        if ys.size == 0:
            continue
        height = int(ys.max() - ys.min())
        if height < region.shape[0] * 0.035 and ys.mean() > region.shape[0] * 0.70:
            continue
        if ys.mean() > region.shape[0] * 0.92:
            continue
        selected |= component
    selected = ndimage.binary_fill_holes(selected)
    ys, xs = np.where(selected)
    if xs.size == 0:
        return np.zeros_like(selected), None
    bbox = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
    return selected, bbox


def normalized_mask(mask: np.ndarray, bbox, size=(1200, 360)) -> Image.Image:
    x0, y0, x1, y1 = bbox
    cropped = (mask[y0:y1, x0:x1] * 255).astype(np.uint8)
    return Image.fromarray(cropped, mode="L").resize(
        size, resample=Image.Resampling.BILINEAR
    )


def outline_overlay() -> None:
    reference = Image.open(REFS / "exterior-2130.jpg").convert("RGB")
    after = Image.open(SHOTS / "after" / "13-front-elevation.png").convert("RGB")

    # Crop only the roof/shell field; these boxes are deliberately generous so
    # that the masks come from the photographed/reconstructed mass, not water.
    reference_mask, reference_bbox = largest_mask_bbox(
        reference,
        crop=(300, 190, 1690, 900),
        threshold=154,
    )
    after_mask, after_bbox = largest_mask_bbox(
        after,
        crop=(180, 230, 1270, 650),
        threshold=164,
    )
    if reference_bbox is None or after_bbox is None:
        raise RuntimeError("silhouette mask extraction failed")

    size = (1200, 360)
    ref_small = normalized_mask(reference_mask, reference_bbox, size)
    after_small = normalized_mask(after_mask, after_bbox, size)
    ref_small.save(OUT / "mask-reference.png")
    after_small.save(OUT / "mask-after.png")

    canvas = Image.new("RGB", (1320, 620), "#0b0c0e")
    draw = ImageDraw.Draw(canvas)
    draw.text((60, 28), "悉尼歌剧院 · 海港立面体块轮廓叠图", font=font(32, True), fill="#f4f1ea")
    draw.text(
        (61, 78),
        "红色：2019 实景 · 黄色：改造后网页模型；两组轮廓按各自外接框归一化，不是同机位重投影。",
        font=font(18),
        fill="#949aa6",
    )
    area = Image.new("RGBA", size, (17, 22, 29, 255))
    for image_mask, color, fill_alpha in [
        (ref_small, (236, 96, 82, 255), 90),
        (after_small, (240, 202, 120, 255), 72),
    ]:
        fill = Image.new("RGBA", size, color)
        fill.putalpha(image_mask.point(lambda v: int(v * fill_alpha / 255)))
        area = Image.alpha_composite(area, fill)
        edge = image_mask.filter(ImageFilter.FIND_EDGES)
        edge = edge.point(lambda v: 255 if v > 30 else 0)
        edge = edge.filter(ImageFilter.MaxFilter(3))
        outline = Image.new("RGBA", size, color)
        outline.putalpha(edge)
        area = Image.alpha_composite(area, outline)
    canvas.paste(area.convert("RGB"), (60, 126))
    draw.rounded_rectangle((58, 124, 1262, 487), radius=10, outline="#323741", width=1)
    draw.ellipse((62, 508, 78, 524), fill="#ec6052")
    draw.text((88, 502), "实景轮廓（2019）", font=font(18), fill="#d7dbe2")
    draw.ellipse((262, 508, 278, 524), fill="#f0ca78")
    draw.text((288, 502), "网页模型轮廓", font=font(18), fill="#d7dbe2")
    draw.line((60, 546, 1260, 546), fill="#2c3037")
    draw.text(
        (61, 558),
        "能支持的结论：三组壳体与低矮台基的整体节奏、最高壳位置和左右展开关系；",
        font=font(18),
        fill="#c5cad3",
    )
    draw.text(
        (61, 584),
        "不能支持的结论：单壳净跨、壳脊精确投影、玻璃分格与台基各段透视长度。",
        font=font(18),
        fill="#c5cad3",
    )
    canvas.save(OUT / "comparison-05-front-overlay.jpg", quality=92, subsampling=1)


comparison_sheet(
    "comparison-01-overview.jpg",
    "悉尼歌剧院 · 整体体量与台基",
    (REFS / "exterior-2130.jpg", "实景参考", "Dietmar Rabich · CC BY-SA 4.0"),
    (SHOTS / "before" / "01-overview.png", "改造前", "网页截图 · 旧模型"),
    (SHOTS / "after" / "13-front-elevation.png", "改造后", "网页截图 · 1973 外观"),
    "机位不同：实景为海港侧平视；网页为固定 40° 视场、略俯视的体块校验机位。",
)

comparison_sheet(
    "comparison-02-roof.jpg",
    "悉尼歌剧院 · 120 mm 方砖与壳面",
    (REFS / "tiles-detail.jpg", "实景参考", "Jorge Láscar · CC BY 2.0"),
    (SHOTS / "before" / "06-closeup.png", "改造前", "网页截图 · 旧材质"),
    (SHOTS / "after" / "09-hotspot-3.png", "改造后", "网页截图 · 近景观察点"),
    "模型使用以 120 mm 标定的程序化砖格、法线和粗糙度关系，并非扫描原砖；近景机位位于壳面法向附近。",
)

comparison_sheet(
    "comparison-03-openings.jpg",
    "悉尼歌剧院 · 壳口、玻璃与预制肋",
    (REFS / "exterior-3054.jpg", "实景参考", "Dietmar Rabich · CC BY-SA 4.0"),
    (SHOTS / "before" / "06-closeup.png", "改造前", "网页截图 · 深色拱口"),
    (SHOTS / "after" / "11-hotspot-5.png", "改造后", "网页截图 · 壳下肋观察点"),
    "实景能确认玻璃墙退入壳口、壳缘有厚混凝土边梁、内侧有放射肋；精确分格数量仍为估算。",
)

comparison_sheet(
    "comparison-04-top.jpg",
    "悉尼歌剧院 · 壳体排布与屋面",
    (REFS / "aerial.jpg", "实景参考", "James Cridland · CC BY 2.0"),
    (SHOTS / "before" / "03-top.png", "改造前", "网页截图 · 旧俯视"),
    (SHOTS / "after" / "03-top.png", "改造后", "网页截图 · 14 片球面壳"),
    "实景拍摄高度与网页俯视预设不同；主要核对壳体组数、长轴方向、北向开口与南向台基关系。",
)

outline_overlay()
print(OUT)
