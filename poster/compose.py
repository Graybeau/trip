"""把 AI 底图 + 精确文案 + 真实可扫二维码合成为最终海报 PNG。

用法：python3 poster/compose.py
底图：poster/background.png（AI 生成，无任何文字）
输出：poster/喜马拉雅边境线-冬游西藏海报.png
二维码：qrcode 库生成，指向项目短链 https://trip.aboutmeking.cn/hb8
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import qrcode

HERE = Path(__file__).resolve().parent
BG = HERE / "background.png"
OUT = HERE / "喜马拉雅边境线-冬游西藏海报.png"
SHARE_URL = "https://trip.aboutmeking.cn/hb8"

W, H = 1024, 1536
SONGTI = "/System/Library/Fonts/Supplemental/Songti.ttc"
PINGFANG = "/System/Library/AssetsV2/com_apple_MobileAsset_Font8/86ba2c91f017a3749571a82f2c6d890ac7ffb2fb.asset/AssetData/PingFang.ttc"

CREAM = (250, 247, 242)
WARM = (243, 220, 182)
MUTED = (203, 196, 184)
GOLD = (232, 196, 132)
ACCENT = (198, 96, 63)
LINE = (255, 255, 255, 46)


def serif(size, bold=True):
    return ImageFont.truetype(SONGTI, size, index=1 if bold else 6)


def sans(size, weight="regular"):
    idx = {"regular": 3, "medium": 7, "semibold": 11}[weight]
    return ImageFont.truetype(PINGFANG, size, index=idx)


def text_w(draw, text, font, tracking=0):
    return sum(draw.textlength(c, font=font) for c in text) + tracking * max(len(text) - 1, 0)


def tracked(draw, xy, text, font, fill, tracking=0, anchor="lt"):
    x, y = xy
    if anchor == "ct":
        x -= text_w(draw, text, font, tracking) / 2
    elif anchor == "rt":
        x -= text_w(draw, text, font, tracking)
    for c in text:
        draw.text((x, y), c, font=font, fill=fill)
        x += draw.textlength(c, font=font) + tracking


def vtracked(draw, xy, text, font, fill, tracking=0):
    """竖排（从上到下，字符正立）"""
    x, y = xy
    for c in text:
        draw.text((x, y), c, font=font, fill=fill)
        y += draw.textlength(c, font=font) + tracking


def pill(draw, box, radius, fill=None, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def hairline(draw, x1, y, x2, color=LINE, width=1):
    draw.line([(x1, y), (x2, y)], fill=color, width=width)


def make_qr(module_px=4):
    """按整数像素逐模块绘制，避免缩放模糊导致扫码失败。
    version 4 = 33 模块 + 双侧 quiet zone 4 => 41 模块 * 4px = 164px。"""
    qr = qrcode.QRCode(version=None, error_correction=qrcode.constants.ERROR_CORRECT_H,
                       box_size=1, border=4)
    qr.add_data(SHARE_URL)
    qr.make(fit=True)
    matrix = qr.get_matrix()
    n = len(matrix)
    px = n * module_px
    img = Image.new("RGB", (px, px), "white")
    d = ImageDraw.Draw(img)
    for r, row in enumerate(matrix):
        for c, dark in enumerate(row):
            if dark:
                d.rectangle([c * module_px, r * module_px,
                             (c + 1) * module_px - 1, (r + 1) * module_px - 1],
                            fill=(27, 26, 23))
    return img


def main():
    base = Image.open(BG).convert("RGB")
    if base.size != (W, H):
        base = base.resize((W, H), Image.Resampling.LANCZOS)
    poster = base.copy()

    # 顶部天空压暗，保证白字可读
    top = Image.new("RGBA", (W, 520), (0, 0, 0, 0))
    td = ImageDraw.Draw(top)
    for y in range(520):
        a = int(118 * (1 - y / 520) ** 1.25)
        td.line([(0, y), (W, y)], fill=(8, 20, 38, a))
    poster.paste(top, (0, 0), top)

    # 底部渐变压暗（避开人物，从脚下开始）
    bottom = Image.new("RGBA", (W, 470), (0, 0, 0, 0))
    bd = ImageDraw.Draw(bottom)
    for i in range(470):
        a = int(232 * (i / 470) ** 1.15)
        bd.line([(0, i), (W, i)], fill=(7, 15, 28, a))
    poster.paste(bottom, (0, H - 470), bottom)

    d = ImageDraw.Draw(poster, "RGBA")

    # ── 顶部品牌行 ──
    d.rectangle([72, 62, 100, 90], outline=(255, 255, 255, 210), width=2)
    tracked(d, (77, 64), "T", serif(24), CREAM)
    tracked(d, (116, 61), "TRIP", sans(24, "semibold"), CREAM, tracking=5)
    tracked(d, (116, 92), "/ 西藏边境线", sans(19), (255, 255, 255, 205), tracking=2)

    # 冬游西藏胶囊
    label = "冬游西藏"
    f_label = sans(22, "medium")
    tw = text_w(d, label, f_label, tracking=3)
    pill(d, (W - 72 - tw - 52, 58, W - 72, 104), 23,
         fill=(12, 28, 50, 90), outline=(244, 216, 172, 200), width=1)
    tracked(d, (W - 72 - tw - 26, 67), label, f_label, WARM, tracking=3)

    hairline(d, 72, 132, W - 72, (255, 255, 255, 70))

    # ── 主文案 ──
    f_eyebrow = sans(23, "medium")
    d.rectangle([72, 180, 114, 182], fill=GOLD)
    tracked(d, (128, 169), "不挤人 · 湖泊与金山同框", f_eyebrow, WARM, tracking=2)

    f_h1 = serif(79)
    tracked(d, (68, 214), "喜马拉雅边境线", f_h1, CREAM, tracking=3)
    tracked(d, (68, 312), "走到珠峰南麓", f_h1, WARM, tracking=3)

    f_desc = serif(27, bold=False)
    tracked(d, (72, 410), "沿边境线，把雪山与湖泊连成一条路", f_desc, (255, 255, 255, 235), tracking=1)

    # 右侧竖排小字，增加海报感
    vtracked(d, (W - 82, 620), "HIMALAYA · EVEREST", sans(17), (255, 255, 255, 150), tracking=8)

    # ── 底部信息区（左栏文字 / 右栏二维码，互不重叠）──
    X = 72
    f_tag = sans(21, "semibold")
    tag_w = text_w(d, "早鸟价", f_tag, tracking=3)
    pill(d, (X, 1104, X + tag_w + 42, 1150), 23, fill=ACCENT)
    tracked(d, (X + 21, 1112), "早鸟价", f_tag, (255, 255, 255), tracking=3)
    tracked(d, (X + tag_w + 60, 1115), "EARLY BIRD", sans(16, "medium"), (244, 216, 172, 230), tracking=3)

    f_price = serif(94)
    tracked(d, (X - 4, 1160), "¥7,000", f_price, CREAM, tracking=-1)
    tracked(d, (X + 306, 1234), "/ 人", sans(23), (255, 255, 255, 220))

    # 第二行：原价 + 立减，控制在二维码左边界（qx=730）以内
    f_was = sans(21)
    tracked(d, (X + 2, 1258), "原价", sans(18), (255, 255, 255, 170))
    tracked(d, (X + 48, 1254), "¥7,880", f_was, (255, 255, 255, 150))
    d.line([(X + 46, 1272), (X + 156, 1272)], fill=(255, 255, 255, 150), width=2)
    pill(d, (X + 178, 1250, X + 336, 1288), 19, fill=(198, 96, 63, 230))
    tracked(d, (X + 194, 1257), "立减 ¥880", sans(18, "medium"), CREAM)

    hairline(d, X, 1300, W - 72, (255, 255, 255, 80))

    f_fact = sans(22, "medium")
    tracked(d, (X, 1314), "8 天 7 晚  ·  拉萨往返  ·  3 人成行  ·  越野车队", f_fact, (255, 255, 255, 235))
    tracked(d, (X, 1352), "12.19 / 01.01 出发    B 线 10 天 · 早鸟 ¥10,000", sans(19), (255, 255, 255, 185))

    # ── 真实二维码（右栏，不与左栏文字交叠）──
    qr = make_qr(4)  # 每模块 4px；41 模块 = 164px
    qx, qy = W - 72 - 208, 1098
    d.rounded_rectangle((qx - 14, qy - 14, qx + 190, qy + 190), radius=16,
                        fill=(255, 255, 255, 250))
    poster.paste(qr, (qx, qy))
    d = ImageDraw.Draw(poster, "RGBA")
    tracked(d, (qx + 76, qy + 198), "扫码咨询", sans(19, "medium"), WARM, anchor="ct")
    tracked(d, (qx + 88, qy + 226), "查看行程详情", sans(15), (255, 255, 255, 175), anchor="ct")

    # 底部署名
    tracked(d, (X, H - 56), "图片：用户提供 / 项目素材    ·    名额以旅行顾问确认为准",
            sans(16), (255, 255, 255, 130))
    tracked(d, (W - 72, H - 56), "trip.aboutmeking.cn/hb8", sans(15), (255, 255, 255, 130), anchor="rt")

    poster.save(OUT, "PNG", optimize=True)
    print(f"saved {OUT}  size={poster.size}  qr={SHARE_URL}")


if __name__ == "__main__":
    main()
