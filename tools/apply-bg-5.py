import urllib.request
from PIL import Image
from io import BytesIO

items = [
 ("starburst","https://www.codebuff.com/api/v1/generate-image/ca1b110e-cdaf-44f3-b577-4289f625104e.jpg"),
 ("pirots-5","https://www.codebuff.com/api/v1/generate-image/f0988617-db1b-4757-8bc5-c952b9d53a67.jpg"),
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