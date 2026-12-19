import urllib.request
from PIL import Image
from io import BytesIO

items = [
 ("phoenix-frenzy-triple-win","https://www.codebuff.com/api/v1/generate-image/c6d1f354-cb6a-4532-a8c1-53c71a45fad6.jpg"),
 ("voltage-blitz-christmas","https://www.codebuff.com/api/v1/generate-image/9fd84469-067a-481e-b704-ce4a2b8c3c53.jpg"),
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