"""Build the current Sydney Opera House comparisons and two-anchor west elevation overlay."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

FOLDER = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(FOLDER.parent))
from compare import FONT, crop_fraction, strip, tile

VIEWS = {
    "north": ("北侧 · 两厅前厅和临水台基", "ferry", (.15,.26,.91,.80)),
    "west": ("西侧 · 音乐厅壳体高低与落脚", "exterior-2130", (.10,.22,.88,.72)),
    "east": ("东侧独立复核 · 剧院短轴、遮挡与岸台", "east-holdout", (.06,.15,.98,.89)),
    "south": ("南侧 · 前庭、大台阶与两厅入口", "monumental-steps", None),
    "top": ("俯视 · 两厅收拢轴线与餐厅位置", "aerial", (.09,.25,.98,.72)),
    "low": ("北侧低视角 · 台基、壳口和壳尖", "north", (.33,.29,.89,.70)),
    "glass": ("北前厅近景 · 壳缘、玻璃退位与金属梃", "exterior-3054", None),
    "shell": ("屋壳近景 · 壳缘、收边与百叶过渡", "roof-shells", None),
    "stairs": ("南阶近景 · 踏步、平台及下层入口", "monumental-steps", (.13,.41,.91,.88)),
}

def photo(filename):
    return ImageOps.exif_transpose(Image.open(FOLDER / "references" / f"{filename}.jpg")).convert("RGB")

def west_overlay(credit):
    # The two anchors are on the Concert Hall A2 shell. Remaining points do not
    # affect the mapping. Coordinates are given in the image sizes below.
    reference = photo("exterior-2130").resize((825,550))
    rendered = Image.open(FOLDER / "after" / "west.png").convert("RGB")
    rp = {"高壳尖":[292,156], "高壳西脚":[376,326], "中壳尖":[238,198],
        "北前厅尖":[162,225], "南前厅尖":[519,244], "餐厅南尖":[648,281]}
    mp = json.loads((FOLDER/"model-stats.json").read_text(encoding="utf-8"))["westPoints"]
    origin, tip = rp["高壳西脚"], rp["高壳尖"]
    out_origin, out_tip = mp["高壳西脚"], mp["高壳尖"]
    # Scale by height, then translate to the model spring. Keep the models level
    # so that a difference in shell rake remains observable.
    scale = (out_origin[1]-out_tip[1])/(origin[1]-tip[1])
    projected = {label:[out_origin[0]+(x-origin[0])*scale,out_origin[1]+(y-origin[1])*scale]
        for label,(x,y) in rp.items()}
    a,b=ImageDraw.Draw(reference),ImageDraw.Draw(rendered)
    label_font=ImageFont.truetype(FONT,18)
    for i,label in enumerate(rp,1):
        p=rp[label]
        pair=projected[label]
        model=mp[label]
        a.ellipse((p[0]-4,p[1]-4,p[0]+4,p[1]+4),fill="#6dffef")
        a.text((p[0]+4,p[1]-22),str(i),font=label_font,fill="#6dffef",stroke_width=1,stroke_fill="#10141a")
        b.line([tuple(pair),tuple(model)],fill="#ddd7aa",width=2)
        b.ellipse((pair[0]-5,pair[1]-5,pair[0]+5,pair[1]+5),fill="#6dffef")
        b.ellipse((model[0]-5,model[1]-5,model[0]+5,model[1]+5),outline="#ffce74",width=2)
        b.text((model[0]+6,model[1]-24),str(i),font=label_font,fill="#ffce74",stroke_width=1,stroke_fill="#10141a")
    panel=Image.new("RGB",(1550,600),"#10141a")
    d=ImageDraw.Draw(panel)
    title=ImageFont.truetype(FONT,30)
    detail=ImageFont.truetype(FONT,17)
    d.text((24,18),"悉尼歌剧院 · 西侧屋面关键点叠图",font=title,fill="#f2eddf")
    d.text((24,64),"用最高壳尖与西侧落脚的高度差定尺度，以落脚平移。青点来自照片，金圈来自模型，保留斜拍误差。",font=detail,fill="#b2bfcc")
    panel.paste(tile(reference.crop((85,105,755,424)),(731,376)),(24,118))
    panel.paste(tile(rendered.crop((32,105,1040,552)),(746,376)),(780,118))
    d.text((24,515),"1 高壳尖　2 高壳西脚　3 中壳尖　4 北前厅尖　5 南前厅尖　6 餐厅南尖",font=detail,fill="#f2eddf")
    d.text((24,548),f"{credit} · 照片有裁切和标注，沿用原许可。叠点适合观察相对位置，像素差包含视角误差。",font=detail,fill="#b2bfcc")
    output=FOLDER/"comparisons"
    panel.save(output/"west-overlay.jpg",quality=93)
    (output/"west-anchors.json").write_text(json.dumps({
        "reference": "exterior-2130.jpg", "referenceImageSize":[825,550],
        "modelImage": "after/west.png", "modelImageSize":list(rendered.size),
        "anchors":["高壳西脚","高壳尖高度"],"referencePoints":rp, "modelPoints":mp,
        "projectedReferencePoints":projected, "scale":scale,
        "method":"Approximate vertical height scaling and translation from the west spring"
    },ensure_ascii=False,indent=2)+"\n",encoding="utf-8")

def main():
    sources={item["slug"]:item for item in json.loads((FOLDER/"references"/"metadata.json").read_text(encoding="utf-8"))}
    for key,(heading,filename,rect) in VIEWS.items():
        item=sources[filename]
        strip(FOLDER,key,heading,crop_fraction(photo(filename),rect),f"{item['artist']} · {item['license']}")
    item=sources["exterior-2130"]
    west_overlay(f"{item['artist']} · {item['license']}")

if __name__ == "__main__":
    main()
