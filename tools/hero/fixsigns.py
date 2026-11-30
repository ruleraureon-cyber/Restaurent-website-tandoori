# Kept for reference: how the hero photo was prepared (run from a scratch folder holding the photo as ../images/5.jpg).
import cv2, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
src = cv2.imread('../images/5.jpg')
FONT = '/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf'
# (box x0,y0,x1,y1), replacement text, slant in px across the width
fixes = [((300, 556, 347, 576), '453 379', 0), ((700, 561, 732, 576), '453 379', 0), ((1200, 550, 1237, 567), '453 379', 1), ((706, 468, 721, 492), '6', 0)]
out = src.copy()
for (x0, y0, x1, y1), txt, slant in fixes:
    patch = out[y0:y1, x0:x1].copy(); lum = patch.mean(2)
    textmask = (lum > np.percentile(lum, 55)) & (lum > 70)
    col = np.percentile(patch[textmask], 92, axis=0) if textmask.any() else np.array([150, 210, 230])
    m = np.zeros(out.shape[:2], np.uint8); m[y0:y1, x0:x1] = cv2.dilate(textmask.astype(np.uint8) * 255, np.ones((3, 3), np.uint8))
    out = cv2.inpaint(out, m, 3, cv2.INPAINT_TELEA)
    # letter the right digits at 8x, condensed to the original's width, then bring down to size
    S = 8; w, h = (x1 - x0) * S, (y1 - y0) * S
    ink = int(h * .86); f = ImageFont.truetype(FONT, ink); tw = f.getbbox(txt)[2]
    lay = Image.new('L', (max(tw, 1) + 20, h), 0); ImageDraw.Draw(lay).text((10, h * .07), txt, font=f, fill=255)
    lay = lay.crop(lay.getbbox()); lay = lay.resize((int(w * .9), int(h * (.7 if len(txt) > 1 else .74))), Image.LANCZOS)
    full = Image.new('L', (w, h), 0); full.paste(lay, ((w - lay.width) // 2, (h - lay.height) // 2))
    if slant: full = full.transform(full.size, Image.AFFINE, (1, 0, 0, -slant * S / w * 0 + 0, 1, slant * S), Image.BICUBIC) if False else full.rotate(-np.degrees(np.arctan2(slant, x1 - x0)), resample=Image.BICUBIC)
    a = np.asarray(full.resize((x1 - x0, y1 - y0), Image.LANCZOS).filter(ImageFilter.GaussianBlur(.35))).astype(np.float32)[..., None] / 255
    reg = out[y0:y1, x0:x1].astype(np.float32); out[y0:y1, x0:x1] = (reg * (1 - a) + col[None, None, :] * a).astype(np.uint8)
cv2.imwrite('ext5-fixed.png', out)
parts = [(225, 545, 370, 585), (650, 550, 740, 585), (920, 538, 1245, 570), (665, 460, 728, 498)]
im = Image.open('ext5-fixed.png').convert('RGB'); c = Image.new('RGB', (1300, 560), 'gray'); y = 0
for b in parts:
    cr = im.crop(b); s = 4 if b[2] - b[0] < 200 else 3; cr = cr.resize((cr.width * s, cr.height * s), Image.LANCZOS); c.paste(cr, (0, y)); y += cr.height + 8
c.save('tels2.png'); print('ok')
