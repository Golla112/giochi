import urllib.request
from PIL import Image
from io import BytesIO

items = [
 ("royal-secrets","https://www.codebuff.com/api/v1/generate-image/a26c40e6-d44d-4956-884c-f4cb2eeffde7.jpg"),
 ("golden-winner-bonus-cherries","https://www.codebuff.com/api/v1/generate-image/7f0a0a1b-5755-44cf-a1cf-b9e2e7d4fc7f.jpg"),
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