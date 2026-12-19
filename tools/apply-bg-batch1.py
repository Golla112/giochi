import urllib.request, json, os
from PIL import Image
from io import BytesIO

items = [
 ("shining-crown","https://www.codebuff.com/api/v1/generate-image/6d34d06e-00cc-4874-8e5f-b1cb8e8d2a5b.jpg"),
 ("warlords-crystals-of-power","https://www.codebuff.com/api/v1/generate-image/1a7deb4c-666b-4139-aa82-2c1b1d2f700e.jpg"),
 ("extra-crown","https://www.codebuff.com/api/v1/generate-image/14571d2a-8dda-46cd-b748-aa966f5d946d.jpg"),
 ("book-of-ra-deluxe","https://www.codebuff.com/api/v1/generate-image/0e4dc9da-6a2e-4eea-a99a-52a76559cf8b.jpg"),
 ("christmas-buffalo-blitz-iii","https://www.codebuff.com/api/v1/generate-image/68503e27-854b-4f90-82d6-5a6b63a33bbd.jpg"),
 ("gold-blitz-infinite","https://www.codebuff.com/api/v1/generate-image/d01d6edb-d109-4b41-8468-1ee83b06b886.jpg"),
 ("starburst","https://www.codebuff.com/api/v1/generate-image/295a9f45-6ecf-4028-8a2c-1fc036ca0366.jpg"),
]
for slug,url in items:
    print("downloading", slug)
    data = urllib.request.urlopen(url).read()
    img = Image.open(BytesIO(data)).convert("RGB")
    # resize to cover 720x1400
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