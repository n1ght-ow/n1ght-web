"""Assemble licensed reference crops and fixed-camera browser captures."""
import json
import os
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parent
TEMP = Path(os.environ["TEMP"])
FONT = "C:/Windows/Fonts/msyh.ttc"

PI = {
    "front": ("正面与倾斜方向","front-full-preview.jpg","Lo Sky · CC BY 4.0", None),
    "side": ("侧向柱廊","side-preview.jpg","Adnergje · CC BY-SA 2.5",None),
    "back": ("背向石墙与钟室","full-2024-preview.jpg","PaestumPaestum · CC BY 4.0",None),
    "top": ("露天钟室俯视","scan-top-preview.jpg","CyArk · CC BY-SA 3.0",(.655,.475,.816,.753)),
    "low": ("低视角的层间关系","low-preview.jpg","John Samuel · CC BY-SA 4.0",None),
    "portal": ("门洞、门楣与半圆龛","portal.jpg","Lonewolf1976 · CC BY-SA 3.0",None),
    "loggia": ("开敞拱廊与柱列","front-full-preview.jpg","Lo Sky · CC BY 4.0",(.28,.31,.69,.59)),
    "belfry": ("钟室高低拱口与顶沿","crown-preview.jpg","Ingo Mehling · CC BY-SA 4.0",None),
}
CH = {
    "front": ("北侧阶梯与顶殿","north-preview.jpg","Lfyenrcnhan · 公有领域",None),
    "side": ("西侧单洞与石阶","west-preview.jpg","Yavidaxiu · CC BY-SA 3.0",None),
    "back": ("东南向退台与修复差异","east-preview.jpg","Bjørn Christian Tørrissen · CC BY-SA 3.0",None),
    "top": ("航拍台基与顶殿","aerial-preview.jpg","Kos Nina · CC0",(.37,.29,.72,.69)),
    "low": ("仰视轮廓与北阶","north-east-preview.jpg","Brian Snelson · CC BY 2.0",None),
    "serpent": ("北阶蛇首口部","serpent-preview.jpg","Frank Kovalchek · CC BY 2.0",None),
    "portal": ("北檐廊的两根残柱","serpent-column-2.png","McAvoy 等，2025，图 2 · CC BY 4.0",(.117,.361,.474,.563)),
    "masonry": ("退台、转角与石板饰带","north-east-preview.jpg","Brian Snelson · CC BY 2.0",(.35,.36,.78,.79)),
}

def crop_fraction(image, rect):
    if rect:
        x1,y1,x2,y2 = rect
        image = image.crop((int(image.width*x1),int(image.height*y1),
                            int(image.width*x2),int(image.height*y2)))
    return image

def model_crop(folder, phase, key):
    im = Image.open(folder / phase / f"{key}.png")
    if folder.name == "sydney-opera" and key == "top":
        return crop_fraction(im,(.15,.005,.85,.89)).rotate(180)
    if folder.name == "pisa-tower" and key in {"front","side","back","top","low"}:
        rect = (.26,.10,.74,.80) if key != "low" else (.18,.07,.82,.85)
    else:
        rect = (.025,.105,.975,.851)
    return crop_fraction(im,rect)

def tile(image, sizes):
    return ImageOps.contain(image.convert("RGB"),sizes,Image.Resampling.LANCZOS)

def strip(folder, key, heading, image, credit):
    output = folder / "comparisons"
    output.mkdir(exist_ok=True)
    cell_w, cell_h = 540, 490
    gap, top = 18, 98
    panel = Image.new("RGB",(3*cell_w+4*gap,top+cell_h+96),"#10141a")
    d = ImageDraw.Draw(panel)
    d.text((gap,18),heading,font=ImageFont.truetype(FONT,30),fill="#f2eddf")
    d.text((gap,61),"网页前后像素机位固定。实景照片的镜头与方位按记录近似。",
           font=ImageFont.truetype(FONT,16),fill="#b2bfcc")
    labels = (("实景参考",image),("改造前",model_crop(folder,"before",key)),
              ("改造后",model_crop(folder,"after",key)))
    for i,(name,item) in enumerate(labels):
        x = gap + i*(cell_w+gap)
        d.rectangle((x,top,x+cell_w,top+cell_h+50),fill="#1b232d")
        d.text((x+12,top+8),name,font=ImageFont.truetype(FONT,19),fill="#ead4a4")
        thumb = tile(item,(cell_w-20,cell_h-1))
        panel.paste(thumb,(x+(cell_w-thumb.width)//2,top+44+(cell_h-thumb.height)//2))
    d.text((gap,top+cell_h+62),credit+"。参考图已缩放或裁切，完整来源见同目录核验记录。",
           font=ImageFont.truetype(FONT,15),fill="#b2bfcc")
    panel.save(output / f"{key}.jpg",quality=91,optimize=True)

def build_collages():
    for landmark, temp, views in (("pisa-tower","night-web-pisa-qa",PI),
                                   ("chichen-itza","night-web-chichen-qa",CH)):
        folder = ROOT / landmark
        for key, (label,name,credit,crop) in views.items():
            image = ImageOps.exif_transpose(Image.open(TEMP/temp/name))
            strip(folder,key,label,crop_fraction(image,crop),credit)
    strip(ROOT/"pisa-tower","belfry","钟室独立复核照片 · 2026 年 4 月",
          Image.open(TEMP/"night-web-pisa-qa"/"holdout-preview.jpg"),"Mathieu Chollet · CC BY-SA 4.0")
    out=ROOT/"pisa-tower"/"comparisons"
    (out/"belfry.jpg").replace(out/"belfry-holdout.jpg")
    heading,name,credit,crop=PI["belfry"]
    strip(ROOT/"pisa-tower","belfry",heading,Image.open(TEMP/"night-web-pisa-qa"/name),credit)

def overlay():
    # Annotated north/west facade of Pisa. Photograph geotag is known but lens
    # pose and roll are unconstrained. Only rim and base y are used to register.
    photo_points = [[237,69,366,76],[213,129,384,137],[207,185,391,193],
                    [198,244,397,251],[186,315,399,324],[180,391,401,399],
                    [171,468,404,477],[162,560,403,571]]
    photo_base_y, photo_top_y = 741, 66
    model_base_y, model_top_y = 629, 101
    photo_base_x, model_base_x = 272, 539
    pixel_scale = (model_base_y-model_top_y)/(photo_base_y-photo_top_y)
    p = ROOT/"pisa-tower"
    photo = Image.open(TEMP/"night-web-pisa-qa"/"front-full-preview.jpg").convert("RGB")
    comparison = Image.open(p/"after"/"front.png").convert("RGB")
    real, projected = ImageDraw.Draw(photo),ImageDraw.Draw(comparison)
    for i,(x1,y1,x2,y2) in enumerate(photo_points):
        real.line((x1,y1,x2,y2),fill="#76f1de",width=3)
        for x,y in [(x1,y1),(x2,y2)]:
            sx=model_base_x+(x-photo_base_x)*pixel_scale
            sy=model_base_y+(y-photo_base_y)*pixel_scale
            projected.ellipse((sx-4,sy-4,sx+4,sy+4),fill="#76f1de")
    panel=Image.new("RGB",(980,750),"#10141a")
    d=ImageDraw.Draw(panel)
    d.text((24,17),"比萨斜塔 · 环线端点叠图",font=ImageFont.truetype(FONT,29),fill="#f2eddf")
    d.text((24,58),"钟沿和地面高度归一。青色点来自照片，透视差会改变投影宽度和中间各层的高度。",
           font=ImageFont.truetype(FONT,16),fill="#b2bfcc")
    panel.paste(tile(photo,(448,588)),(28,97))
    panel.paste(tile(comparison.crop((365,70,775,675)),(463,588)),(505,97))
    d.text((24,705),"Lo Sky · CC BY 4.0 · 对照图已加端点标注。相机记录与原网页截图见核验记录。",
           font=ImageFont.truetype(FONT,16),fill="#b2bfcc")
    panel.save(p/"comparisons"/"elevation-overlay.jpg",quality=93)
    (p/"comparisons"/"elevation-anchors.json").write_text(json.dumps({
        "reference": "Lo Sky, Leaning Tower Pisa - Front view.jpg",
        "referencePoints": photo_points,"referenceAnchors":{"base":[photo_base_x,photo_base_y],"rimY":photo_top_y},
        "renderAnchors":{"base":[model_base_x,model_base_y],"rimY":model_top_y},
        "scale":pixel_scale,"method":"Approximate 2D scale/translation from base and rim only"
    },indent=2),encoding="utf-8")

def castillo_elevation():
    p = ROOT / "chichen-itza"
    reference_dir = TEMP / "night-web-chichen-qa"
    # The image was taken at ground level and is cropped on both sides.
    # Two stair landings register only height and horizontal centre.
    photo = Image.open(reference_dir/"north-preview.jpg").convert("RGB")
    frame = Image.open(p/"after"/"front.png").convert("RGB")
    anchors = {"photo":[[430,560],[456,142]],"frame":[[458,586],[527,248]]}
    px0,py0 = anchors["photo"][0]
    px1,py1 = anchors["photo"][1]
    sx0,sy0 = anchors["frame"][0]
    sx1,sy1 = anchors["frame"][1]
    scale = (sy0-sy1)/(py0-py1)
    photo_mark,frame_mark = ImageDraw.Draw(photo),ImageDraw.Draw(frame)
    points = [(350,69),(566,65),(343,113),(567,113),(405,128),(503,128),
              (332,144),(585,143),(297,538),(566,538),(435,125),(480,125)]
    for x,y in points:
        t=(py0-y)/(py0-py1)
        cx=px0+(px1-px0)*t
        mx=sx0+(sx1-sx0)*t+(x-cx)*scale
        my=sy0+(y-py0)*scale
        photo_mark.ellipse((x-4,y-4,x+4,y+4),fill="#76f1de")
        frame_mark.ellipse((mx-5,my-5,mx+5,my+5),fill="#76f1de")
    panel=Image.new("RGB",(1276,627),"#10141a")
    d=ImageDraw.Draw(panel)
    d.text((22,17),"库库尔坎神庙 · 北阶与顶殿端点叠图",font=ImageFont.truetype(FONT,29),fill="#f2eddf")
    d.text((22,60),"以北阶上下平台定尺度和中轴。青色点显示照片轮廓，保留斜视和仰视造成的投影差。",
           font=ImageFont.truetype(FONT,16),fill="#b2bfcc")
    panel.paste(tile(photo,(605,467)),(22,97))
    panel.paste(tile(frame.crop((145,155,850,646)),(605,467)),(646,97))
    d.text((22,590),"Lfyenrcnhan · 公有领域 · 对照图已加端点标注。",
           font=ImageFont.truetype(FONT,16),fill="#b2bfcc")
    panel.save(p/"comparisons"/"elevation-overlay.jpg",quality=93)
    (p/"comparisons"/"elevation-anchors.json").write_text(json.dumps({
        "reference":"Lfyenrcnhan, Chichen Norte.JPG",
        "photoPoints":points,"scale":scale,"anchors":anchors,
        "method":"Approximate facade marks registered by the two north stair landings"
    },indent=2),encoding="utf-8")
    strip(p,"back","独立复核 · 保存较差的阶梯与饰面",
          Image.open(reference_dir/"holdout-side-preview.jpg"),"Aare1311 · CC BY-SA 3.0")
    (p/"comparisons"/"back.jpg").replace(p/"comparisons"/"back-holdout.jpg")
    heading,name,credit,crop=CH["back"]
    strip(p,"back",heading,crop_fraction(Image.open(reference_dir/name),crop),credit)
    strip(p,"top","独立复核 · 2018 年航拍的连续平顶",
          crop_fraction(Image.open(reference_dir/"holdout-aerial-preview.jpg"),(.30,.36,.75,.77)),
          "Patrickrichaud · CC BY-SA 4.0")
    (p/"comparisons"/"top.jpg").replace(p/"comparisons"/"top-holdout.jpg")
    heading,name,credit,crop=CH["top"]
    strip(p,"top",heading,crop_fraction(Image.open(reference_dir/name),crop),credit)


if __name__ == "__main__":
    build_collages()
    overlay()
    castillo_elevation()
