import urllib.request
from PIL import Image
from io import BytesIO

items = [
 ("shining-crown","https://www.codebuff.com/api/v1/generate-image/1718d347-f2a2-4388-80ec-0bae98d22877.jpg"),
 ("warlords-crystals-of-power","https://www.codebuff.com/api/v1/generate-image/5de98825-e538-4940-87ef-927eb557bae1.jpg"),
]
for slug,url in items:
    print("downloading", slug)
    data = urllib.request.urlopen(url).read()
    img = Image.open(BytesIO(data)).convert("RGB")
    target_w, target_h = 720, 1400
    src_w, src_h = img.size
    scale = max(target_w/src_w, target_h/src_h)
    new_w, new_h = int(src_w*scale), int(src_h*scale)
    img = img.resize((new_w,new_h), Image.LANCZOS)
    left = (new_w-target_w)//2
    top = (new_h-target_h)//2
    img = img.crop((left,top,left+target_w,top+target_h))
    out = f"public/assets/games/{slug}/bg.jpg"
    img.save(out, "JPEG", quality=88)
    print("saved", out, img.size)
print("DONE")