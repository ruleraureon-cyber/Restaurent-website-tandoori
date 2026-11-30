# Kept for reference: how the hero photo was prepared (run from a scratch folder holding the photo as ../images/5.jpg).
import cv2, numpy as np
im = cv2.imread('ext5-fixed.png'); H, W = im.shape[:2]
lab = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32); L, a, b = lab[..., 0], lab[..., 1] - 128, lab[..., 2] - 128
hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV).astype(np.float32); S = hsv[..., 1]
yy = np.arange(H)[:, None] * np.ones((1, W)); xx = np.ones((H, 1)) * np.arange(W)[None, :]
mask = np.full((H, W), cv2.GC_PR_FGD, np.uint8)
rects_fg = [(109, 0, 233, 330), (772, 0, 906, 120), (958, 40, 1044, 160)]  # chimneys and the spire
skyish = ((L > 130) & ((S > 70) | (b < -2))) | ((L > 90) & (b < -6))
n, lbl = cv2.connectedComponents((skyish & (yy < 420)).astype(np.uint8)); top = set(np.unique(lbl[0, :])) - {0}
sky = np.isin(lbl, list(top))
for x0, y0, x1, y1 in rects_fg: sky[y0:y1, x0:x1] = False
mask[sky] = cv2.GC_BGD
mask[(skyish) & (yy < 380) & ~sky] = cv2.GC_PR_BGD
mask[(L < 100) & (yy > 40) & ~sky] = cv2.GC_FGD
mask[yy > 430] = cv2.GC_FGD
for x0, y0, x1, y1 in rects_fg: mask[y0 + 4:y1, x0 + 6:x1 - 6] = cv2.GC_FGD
bg = np.zeros((1, 65)); fg = np.zeros((1, 65))
cv2.grabCut(im, mask, None, bg, fg, 6, cv2.GC_INIT_WITH_MASK)
m = np.where((mask == 1) | (mask == 3), 1, 0).astype(np.uint8)
n, lbl, st, _ = cv2.connectedComponentsWithStats(m); k = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]); m = (lbl == k).astype(np.uint8)
for x0, y0, x1, y1 in rects_fg[1:]:
    r = m[y0:y1, x0:x1]; sk = ((L[y0:y1, x0:x1] > 128) & ((S[y0:y1, x0:x1] > 60) | (b[y0:y1, x0:x1] < -2)))
    sk = cv2.morphologyEx(sk.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(bool); r[sk] = 0
    r[:] = cv2.morphologyEx(cv2.morphologyEx(r, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
inv = 1 - m; n, lbl = cv2.connectedComponents(inv); edge = set(np.unique(np.r_[lbl[0], lbl[-1], lbl[:, 0], lbl[:, -1]])); m[~np.isin(lbl, list(edge)) & (inv > 0) & (yy > 200)] = 1
for (x0, y0, x1, y1), th in [((868, 0, 908, 26), 150), ((898, 55, 962, 148), 158), ((958, 38, 1040, 78), 158), ((1030, 70, 1060, 160), 158)]:
    r = m[y0:y1, x0:x1]; r[L[y0:y1, x0:x1] > th] = 0; r[:] = cv2.morphologyEx(r, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
big = cv2.resize(m * 255, (W * 2, H * 2), interpolation=cv2.INTER_CUBIC); big = (big > 127).astype(np.uint8); big = cv2.erode(big, np.ones((3, 3), np.uint8))
sm = cv2.GaussianBlur(big.astype(np.float32), (0, 0), 1.3); out = cv2.resize(sm, (W, H), interpolation=cv2.INTER_AREA)
cv2.imwrite('matte5.png', (np.clip(out, 0, 1) * 255).astype(np.uint8))
g = np.zeros_like(im, np.float32); g[:] = (200, 140, 60)
cv2.imwrite('matte5-prev.jpg', (im * out[..., None] + g * (1 - out[..., None])).astype(np.uint8)); print('ok')
