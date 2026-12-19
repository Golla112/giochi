import urllib.request
from PIL import Image
from io import BytesIO

items = [
 ("sweet-bonanza-xmas-2500","https://www.codebuff.com/api/v1/generate-image/42728c61-3c28-4429-8dac-6ffb618606a3.jpg"),
 ("pharaoh-gold","https://www.codebuff.com/api/v1/generate-image/dcbaeef8-a553-472a-87fb-f6241461b75b.jpg"),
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