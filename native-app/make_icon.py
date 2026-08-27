#!/usr/bin/env python3
# 从 icon-source.png 生成带 macOS 圆角+留边的 AppIcon.icns。
# 依赖 Pillow：  python3 -m pip install Pillow
# 用法：       python3 make_icon.py   ->  生成同目录 icon_1024.png（构建脚本再转 icns）
from PIL import Image, ImageDraw
import os

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "icon-source.png")

SS = 4
BASE = 1024
N = BASE * SS
def s(v): return int(round(v * SS))

MARGIN = 100          # 透明边距
ART = BASE - MARGIN * 2  # 824 画面
RADIUS = 186          # 圆角半径（≈Apple squircle 比例）

src = Image.open(SRC).convert("RGBA").resize((s(ART), s(ART)), Image.LANCZOS)

mask = Image.new("L", (s(ART), s(ART)), 0)
md = ImageDraw.Draw(mask)
md.rounded_rectangle([0, 0, s(ART) - 1, s(ART) - 1], radius=s(RADIUS), fill=255)

canvas = Image.new("RGBA", (N, N), (0, 0, 0, 0))
canvas.paste(src, (s(MARGIN), s(MARGIN)), mask)

out = canvas.resize((BASE, BASE), Image.LANCZOS)
dst = os.path.join(HERE, "icon_1024.png")
out.save(dst)
print("wrote", dst, out.size)
