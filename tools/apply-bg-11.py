import urllib.request
from PIL import Image
from io import BytesIO

items = [
 ("tasty-bonanza-max-scatter","https://www.codebuff.com/api/v1/generate-image/53895e98-f1db-49d0-80b0-ee712c7434d1.jpg"),
 ("le-vampire","https://www.codebuff.com/api/v1/generate-image/a5e268f4-7a02-4da0-8550-5c277641cdba.jpg"),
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