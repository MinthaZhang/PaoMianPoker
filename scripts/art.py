# -*- coding: utf-8 -*-
"""
泡面牌 美术生成器 —— 全部卡面 / 花色 / 人头牌 / Boss 插画都用内联 SVG 代码绘制，
零外部图片。sync_excel.py 会把这里产出的 SVG 字符串写进 JSON 的 svgContent 字段。

风格约定：扁平矢量 + 粗描边（2.5px 墨线）+ 便利店暖色配色，统一 viewBox 0 0 100 100。
"""

INK = "#1d2433"
CREAM = "#fff3dc"
WHITE = "#ffffff"
RED = "#e5484d"
BLUE = "#3b82f6"
YELLOW = "#f5b301"
GREEN = "#2fa36b"
PINK = "#ff8fa3"
PURPLE = "#8e44ad"
ORANGE = "#f97316"
GREY = "#9aa5b1"
LGREY = "#dbe2ea"
SKIN = "#f7cfa8"
SKIN_D = "#e3a87d"
BROWN = "#8b5a2b"
DARK = "#2b3346"
TEAL = "#14b8a6"
GOLD = "#eab308"

SW = 2.5


# ---------------------------------------------------------------- 基础图元
def rr(x, y, w, h, r, fill, sw=SW, stroke=INK, extra=""):
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" '
            f'stroke="{stroke}" stroke-width="{sw}" {extra}/>')


def ci(cx, cy, r, fill, sw=SW, stroke=INK, extra=""):
    return (f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}" stroke="{stroke}" '
            f'stroke-width="{sw}" {extra}/>')


def el(cx, cy, rx, ry, fill, sw=SW, stroke=INK, extra=""):
    return (f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{fill}" '
            f'stroke="{stroke}" stroke-width="{sw}" {extra}/>')


def pa(d, fill="none", sw=SW, stroke=INK, extra=""):
    return (f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" '
            f'stroke-linejoin="round" stroke-linecap="round" {extra}/>')


def ln(x1, y1, x2, y2, sw=SW, stroke=INK, extra=""):
    return (f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{stroke}" '
            f'stroke-width="{sw}" stroke-linecap="round" {extra}/>')


def tx(x, y, s, size=10, fill=INK, anchor="middle", weight="800"):
    return (f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" fill="{fill}" '
            f'text-anchor="{anchor}" font-family="system-ui,-apple-system,sans-serif">{s}</text>')


def grp(body, tf=""):
    return f'<g transform="{tf}">{body}</g>'


def star(cx, cy, r, fill=YELLOW, sw=1.6, stroke=INK):
    import math
    pts = []
    for i in range(10):
        ang = -math.pi / 2 + i * math.pi / 5
        rad = r if i % 2 == 0 else r * 0.45
        pts.append(f"{cx + rad * math.cos(ang):.2f},{cy + rad * math.sin(ang):.2f}")
    return f'<polygon points="{" ".join(pts)}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round"/>'


def heart(cx, cy, s, fill=RED, sw=1.6, stroke=INK):
    d = (f"M{cx} {cy + s * 0.9} C{cx - s * 1.3} {cy + s * 0.1} {cx - s * 0.7} {cy - s * 0.9} "
         f"{cx} {cy - s * 0.3} C{cx + s * 0.7} {cy - s * 0.9} {cx + s * 1.3} {cy + s * 0.1} {cx} {cy + s * 0.9}Z")
    return pa(d, fill, sw, stroke)


def spade(cx, cy, s, fill=INK, sw=1.6, stroke=INK):
    d = (f"M{cx} {cy - s * 0.9} C{cx + s * 1.3} {cy - s * 0.1} {cx + s * 0.7} {cy + s * 0.9} "
         f"{cx} {cy + s * 0.3} C{cx - s * 0.7} {cy + s * 0.9} {cx - s * 1.3} {cy - s * 0.1} {cx} {cy - s * 0.9}Z")
    stem = pa(f"M{cx} {cy + s * 0.15} L{cx - s * 0.38} {cy + s * 0.95} L{cx + s * 0.38} {cy + s * 0.95}Z", fill, sw, stroke)
    return pa(d, fill, sw, stroke) + stem


def diamond(cx, cy, s, fill=RED, sw=1.6, stroke=INK):
    d = f"M{cx} {cy - s} L{cx + s * 0.72} {cy} L{cx} {cy + s} L{cx - s * 0.72} {cy}Z"
    return pa(d, fill, sw, stroke)


def club(cx, cy, s, fill=INK, sw=1.6, stroke=INK):
    r = s * 0.42
    body = (ci(cx, cy - s * 0.48, r, fill, sw, stroke)
            + ci(cx - s * 0.48, cy + s * 0.1, r, fill, sw, stroke)
            + ci(cx + s * 0.48, cy + s * 0.1, r, fill, sw, stroke)
            + ci(cx, cy, s * 0.3, fill, 0, stroke))
    stem = pa(f"M{cx} {cy + s * 0.1} L{cx - s * 0.36} {cy + s * 0.95} L{cx + s * 0.36} {cy + s * 0.95}Z", fill, sw, stroke)
    return body + stem


def suit_glyph(suit, cx, cy, s, sw=1.6):
    return {"hearts": heart, "spades": spade, "diamonds": diamond, "clubs": club}[suit](cx, cy, s, sw=sw)


def sparkle(cx, cy, r=5, fill=YELLOW, sw=1.4):
    d = (f"M{cx} {cy - r} Q{cx} {cy} {cx + r} {cy} Q{cx} {cy} {cx} {cy + r} "
         f"Q{cx} {cy} {cx - r} {cy} Q{cx} {cy} {cx} {cy - r}Z")
    return pa(d, fill, sw)


def steam_wisps(x, y, s=1.0, color=WHITE, sw=2.2):
    d = (f"M{x} {y} q{-4 * s} {-5 * s} 0 {-10 * s} t0 {-10 * s} "
         f"M{x + 7 * s} {y} q{-4 * s} {-5 * s} 0 {-10 * s} t0 {-10 * s}")
    return pa(d, "none", sw, color)


def coin(cx, cy, r=6, fill=GOLD):
    return ci(cx, cy, r, fill, 1.8) + tx(cx, cy + r * 0.42, "¥", r * 1.25, INK)


def card_shape(cx, cy, w, h, fill=WHITE, rot=0, sw=2.2):
    body = rr(cx - w / 2, cy - h / 2, w, h, 3, fill, sw)
    return grp(body, f"rotate({rot} {cx} {cy})")


def bg(fill=CREAM, deco=""):
    return rr(2, 2, 96, 96, 12, fill, 2.2) + deco


def frame(body, fill=CREAM, deco=""):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" '
            f'width="100" height="100">{bg(fill, deco)}{body}</svg>')


def bubble(cx, cy, r, fill=WHITE, sw=2):
    return ci(cx, cy, r, fill, sw)


# ---------------------------------------------------------------- 通用物件
def bowl(cx=50, cy=72, s=1.0, fill=RED, noodles=True, steam=True, face=False):
    out = []
    if steam:
        out.append(steam_wisps(cx - 8 * s, cy - 16 * s, s, WHITE, 2.2))
        out.append(steam_wisps(cx + 6 * s, cy - 16 * s, s, WHITE, 2.2))
    if noodles:
        out.append(pa(f"M{cx - 17 * s} {cy - 6 * s} q4 {-6 * s} 8 0 q4 {-6 * s} 8 0 q4 {-6 * s} 8 0 q4 {-6 * s} 8 0",
                      YELLOW, 2, INK))
    out.append(pa(f"M{cx - 20 * s} {cy - 6 * s} L{cx + 20 * s} {cy - 6 * s} "
                  f"Q{cx + 18 * s} {cy + 12 * s} {cx} {cy + 12 * s} Q{cx - 18 * s} {cy + 12 * s} {cx - 20 * s} {cy - 6 * s}Z",
                  fill, SW))
    out.append(rr(cx - 9 * s, cy + 11 * s, 18 * s, 5 * s, 2, fill, SW))
    out.append(ln(cx - 19 * s, cy - 2 * s, cx + 19 * s, cy - 2 * s, 1.6, WHITE))
    if face:
        out.append(ci(cx - 6 * s, cy + 3 * s, 1.6, INK, 0))
        out.append(ci(cx + 6 * s, cy + 3 * s, 1.6, INK, 0))
        out.append(pa(f"M{cx - 3 * s} {cy + 5 * s} Q{cx} {cy + 8 * s} {cx + 3 * s} {cy + 5 * s}", "none", 1.6))
    return "".join(out)


def chopsticks(x1, y1, x2, y2, s=1.0, color=BROWN):
    return (ln(x1, y1, x2, y2, 2.6 * s, color) + ln(x1 + 4 * s, y1, x2 + 3 * s, y2, 2.6 * s, color))


def hard_drive(cx=50, cy=55, s=1.0, fill=LGREY, led=GREEN, cracked=False):
    out = [rr(cx - 26 * s, cy - 18 * s, 52 * s, 36 * s, 5, fill, SW)]
    out.append(ci(cx - 6 * s, cy, 11 * s, WHITE, SW))
    out.append(ci(cx - 6 * s, cy, 3.5 * s, GREY, 1.8))
    out.append(ln(cx + 10 * s, cy - 9 * s, cx + 20 * s, cy - 9 * s, 2.2))
    out.append(ln(cx + 10 * s, cy - 3 * s, cx + 20 * s, cy - 3 * s, 2.2))
    out.append(ci(cx + 17 * s, cy + 8 * s, 2.6 * s, led, 1.4))
    if cracked:
        out.append(pa(f"M{cx - 24 * s} {cy - 14 * s} l8 7 l-6 6 l9 6", "none", 2, INK))
    return "".join(out)


def motherboard(cx=50, cy=55, s=1.0, fill=GREEN, cracked=False, glow=False):
    out = [rr(cx - 30 * s, cy - 24 * s, 60 * s, 48 * s, 4, fill, SW)]
    out.append(rr(cx - 12 * s, cy - 12 * s, 18 * s, 18 * s, 2, DARK, 2))
    out.append(rr(cx - 8 * s, cy - 8 * s, 10 * s, 10 * s, 1, GREY, 1.4))
    for i in range(3):
        out.append(rr(cx + 10 * s, cy - 16 * s + i * 9 * s, 14 * s, 5 * s, 1, LGREY, 1.6))
    out.append(rr(cx - 26 * s, cy + 8 * s, 20 * s, 8 * s, 1, YELLOW, 1.8))
    for i in range(4):
        out.append(ci(cx - 24 * s + i * 5 * s, cy - 18 * s, 1.6 * s, GOLD, 1))
    out.append(pa(f"M{cx - 26 * s} {cy - 6 * s} h10 M{cx - 26 * s} {cy - 1 * s} h10", "none", 1.6, GOLD))
    if cracked:
        out.append(pa(f"M{cx + 22 * s} {cy - 24 * s} l-8 12 l7 5 l-9 12", "none", 2.2, INK))
    if glow:
        out.append(sparkle(cx + 24 * s, cy - 22 * s, 6 * s))
    return "".join(out)


def dice(cx, cy, r=13, top=6, fill=WHITE):
    out = [rr(cx - r, cy - r, 2 * r, 2 * r, 4, fill, SW)]
    dots = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)],
            4: [(-1, -1), (1, -1), (-1, 1), (1, 1)], 5: [(-1, -1), (1, -1), (0, 0), (-1, 1), (1, 1)],
            6: [(-1, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (1, 1)]}[top]
    for dx, dy in dots:
        out.append(ci(cx + dx * r * 0.45, cy + dy * r * 0.45, r * 0.16, INK, 0))
    return "".join(out)


def money_note(cx, cy, w=44, h=24, rot=0, fill=GREEN):
    body = (rr(cx - w / 2, cy - h / 2, w, h, 3, fill, SW)
            + ci(cx, cy, h * 0.3, WHITE, 1.8)
            + tx(cx, cy + h * 0.16, "¥", h * 0.42, INK))
    return grp(body, f"rotate({rot} {cx} {cy})")


def mini_person(cx, cy, s=1.0, color=BLUE, skin=SKIN, hair=INK):
    return (pa(f"M{cx - 9 * s} {cy + 22 * s} Q{cx - 9 * s} {cy + 6 * s} {cx} {cy + 6 * s} "
               f"Q{cx + 9 * s} {cy + 6 * s} {cx + 9 * s} {cy + 22 * s}Z", color, 2)
            + ci(cx, cy - 2 * s, 8 * s, skin, 2)
            + pa(f"M{cx - 8 * s} {cy - 3 * s} Q{cx} {cy - 14 * s} {cx + 8 * s} {cy - 3 * s}Z", hair, 2))


def planet(cx=50, cy=52, r=22, hair=PINK, ring=True, mark=None):
    out = []
    if ring:
        out.append(el(cx, cy + 2, r * 1.55, r * 0.42, "none", SW))
    out.append(ci(cx, cy, r, hair, SW))
    out.append(pa(f"M{cx - r * 0.6} {cy - r * 0.2} q{r * 0.5} {-r * 0.3} {r * 1.1} 0", "none", 2, WHITE))
    out.append(ci(cx - r * 0.35, cy - r * 0.1, r * 0.16, WHITE, 0))
    if mark:
        out.append(tx(cx, cy + r * 0.55, mark, r * 0.62, INK))
    return "".join(out)


# ---------------------------------------------------------------- 泡面（青年男大学生）
def _eyes(kind, cx=50, cy=43, gap=7):
    l, r = cx - gap, cx + gap
    if kind == "normal":
        return (ci(l, cy, 2.6, INK, 0) + ci(r, cy, 2.6, INK, 0)
                + ci(l + 0.9, cy - 0.9, 0.9, WHITE, 0) + ci(r + 0.9, cy - 0.9, 0.9, WHITE, 0))
    if kind == "happy":
        return (pa(f"M{l - 3} {cy + 1} Q{l} {cy - 4} {l + 3} {cy + 1}", "none", 2.2)
                + pa(f"M{r - 3} {cy + 1} Q{r} {cy - 4} {r + 3} {cy + 1}", "none", 2.2))
    if kind == "closed":
        return ln(l - 3, cy, l + 3, cy, 2.2) + ln(r - 3, cy, r + 3, cy, 2.2)
    if kind == "angry":
        return (ci(l, cy + 0.6, 2.4, INK, 0) + ci(r, cy + 0.6, 2.4, INK, 0)
                + ln(l - 4, cy - 6.5, l + 3, cy - 3.5, 2.4) + ln(r + 4, cy - 6.5, r - 3, cy - 3.5, 2.4))
    if kind == "star":
        return star(l, cy, 4.2) + star(r, cy, 4.2)
    if kind == "heart":
        return heart(l, cy, 3.4) + heart(r, cy, 3.4)
    if kind == "money":
        return tx(l, cy + 3.4, "$", 9.5, GREEN) + tx(r, cy + 3.4, "$", 9.5, GREEN)
    if kind == "cry":
        return (ci(l, cy, 2.6, INK, 0) + ci(r, cy, 2.6, INK, 0)
                + pa(f"M{l - 1} {cy + 3} q-2.4 5 0 8 q2.4 -3 0 -8Z", BLUE, 0)
                + pa(f"M{r - 1} {cy + 3} q-2.4 5 0 8 q2.4 -3 0 -8Z", BLUE, 0))
    if kind == "smug":
        return (pa(f"M{l - 3.6} {cy} h7.2", "none", 2.2) + ci(l, cy + 1.3, 2, INK, 0)
                + pa(f"M{r - 3.6} {cy} h7.2", "none", 2.2) + ci(r, cy + 1.3, 2, INK, 0))
    if kind == "shock":
        return (ci(l, cy, 3.8, WHITE, 1.8) + ci(r, cy, 3.8, WHITE, 1.8)
                + ci(l, cy, 1.3, INK, 0) + ci(r, cy, 1.3, INK, 0))
    if kind == "dizzy":
        return (ln(l - 2.6, cy - 2.6, l + 2.6, cy + 2.6, 2) + ln(l + 2.6, cy - 2.6, l - 2.6, cy + 2.6, 2)
                + ln(r - 2.6, cy - 2.6, r + 2.6, cy + 2.6, 2) + ln(r + 2.6, cy - 2.6, r - 2.6, cy + 2.6, 2))
    if kind == "spiral":
        return (pa(f"M{l} {cy} m-3 0 a3 3 0 1 1 6 0 a1.8 1.8 0 1 1 -3.6 0", "none", 1.8)
                + pa(f"M{r} {cy} m-3 0 a3 3 0 1 1 6 0 a1.8 1.8 0 1 1 -3.6 0", "none", 1.8))
    if kind == "wink":
        return pa(f"M{l - 3} {cy + 1} Q{l} {cy - 4} {l + 3} {cy + 1}", "none", 2.2) + ci(r, cy, 2.6, INK, 0)
    if kind == "evil":
        return (pa(f"M{l - 4.5} {cy - 1.5} L{l + 3} {cy + 1} L{l - 4.5} {cy + 3}Z", INK, 0)
                + pa(f"M{r + 4.5} {cy - 1.5} L{r - 3} {cy + 1} L{r + 4.5} {cy + 3}Z", INK, 0))
    return ci(l, cy, 1.8, INK, 0) + ci(r, cy, 1.8, INK, 0)


def _mouth(kind, cx=50, cy=53):
    if kind == "smile":
        return pa(f"M{cx - 5} {cy} Q{cx} {cy + 5} {cx + 5} {cy}", "none", 2.2)
    if kind == "flat":
        return ln(cx - 4, cy, cx + 4, cy, 2.2)
    if kind == "open":
        return el(cx, cy + 1, 4.5, 5, INK, 0) + el(cx, cy + 3.6, 2.6, 2, PINK, 0)
    if kind == "big":
        return el(cx, cy + 1.5, 7.5, 8, "#7a1f2b", 2) + el(cx, cy + 6, 4.2, 3, PINK, 0)
    if kind == "frown":
        return pa(f"M{cx - 5} {cy + 3} Q{cx} {cy - 3} {cx + 5} {cy + 3}", "none", 2.2)
    if kind == "grin":
        return (pa(f"M{cx - 6.5} {cy - 1.5} Q{cx} {cy + 7.5} {cx + 6.5} {cy - 1.5}Z", WHITE, 2)
                + ln(cx - 3, cy + 0.6, cx - 3, cy + 3.6, 1.3) + ln(cx, cy + 1.6, cx, cy + 4.6, 1.3)
                + ln(cx + 3, cy + 0.6, cx + 3, cy + 3.6, 1.3))
    if kind == "pout":
        return ci(cx, cy + 1, 2, INK, 0)
    if kind == "drool":
        return (pa(f"M{cx - 5} {cy} Q{cx} {cy + 5} {cx + 5} {cy}", "none", 2.2)
                + pa(f"M{cx + 3} {cy + 2} q2.2 5 0 7 q-2.2 -2 0 -7Z", BLUE, 0))
    if kind == "tongue":
        return (pa(f"M{cx - 5} {cy} Q{cx} {cy + 4} {cx + 5} {cy}", "none", 2.2)
                + el(cx + 2, cy + 3, 2.6, 3, PINK, 1.6))
    if kind == "wavy":
        return pa(f"M{cx - 6} {cy} q3 -3.4 6 0 t6 0", "none", 2.2)
    if kind == "teeth":
        return (rr(cx - 5.5, cy - 2, 11, 5.5, 1.5, WHITE, 1.8)
                + ln(cx - 1.8, cy - 2, cx - 1.8, cy + 3.4, 1.2) + ln(cx + 1.8, cy - 2, cx + 1.8, cy + 3.4, 1.2))
    return ln(cx - 3, cy, cx + 3, cy, 2)


def _acc(kind):
    if kind == "glasses":
        return (rr(37, 38, 11, 9, 3, "none", 2, INK) + rr(52, 38, 11, 9, 3, "none", 2, INK)
                + ln(48, 42, 52, 42, 2) + ln(37, 41, 31, 40, 2) + ln(63, 41, 69, 40, 2))
    if kind == "shades":
        return (pa("M35 39 h13 l-1.5 7 h-10Z", INK, 1.6) + pa("M52 39 h13 l-1.5 7 h-10Z", INK, 1.6)
                + ln(48, 40, 52, 40, 2) + ln(37, 40, 31, 39, 2) + ln(63, 40, 69, 39, 2))
    if kind == "headband":
        return rr(30, 30, 40, 6, 2, RED, 2) + pa("M70 32 l10 -4 M70 34 l11 2", "none", 2.4, RED)
    if kind == "cap":
        return (pa("M29 32 Q50 12 71 32Z", BLUE, SW) + rr(28, 30, 46, 5, 2, BLUE, SW)
                + pa("M68 33 Q84 33 86 38 L68 36Z", BLUE, SW))
    if kind == "bandage":
        return rr(56, 47, 10, 5, 2, CREAM, 1.8) + ln(58, 49.5, 64, 49.5, 1.2)
    if kind == "mask":
        return rr(38, 48, 24, 12, 4, WHITE, 2) + ln(38, 52, 30, 50, 1.6) + ln(62, 52, 70, 50, 1.6)
    if kind == "blush":
        return el(38, 49, 4, 2.4, PINK, 0) + el(62, 49, 4, 2.4, PINK, 0)
    if kind == "sweat":
        return pa("M70 30 q3 6 0 8 q-3 -2 0 -8Z", BLUE, 0)
    if kind == "bow":
        return pa("M44 22 l6 4 l-6 4Z M56 22 l-6 4 l6 4Z", PINK, 2)
    return ""


def boy(eyes="normal", mouth="smile", hoodie=BLUE, hair=INK, acc=(), arms="down",
        body=True, scale=1.0, dx=0, dy=0, extra_back="", extra_front="", cy=42):
    out = [extra_back]
    if body:
        out.append(pa("M27 100 L29 73 Q31 64 42 63 L58 63 Q69 64 71 73 L73 100Z", hoodie, SW))
        out.append(el(50, 64, 21, 8, hoodie, SW))
        out.append(rr(41, 84, 18, 13, 4, "rgba(0,0,0,0.14)", 0, INK))
        out.append(ln(46, 66, 45, 76, 1.8, WHITE) + ln(54, 66, 55, 76, 1.8, WHITE))
    if arms == "up":
        out.append(pa("M31 74 L17 52", hoodie, 9) + pa("M69 74 L83 52", hoodie, 9))
        out.append(ci(16, 50, 4.6, SKIN, 2) + ci(84, 50, 4.6, SKIN, 2))
    elif arms == "point":
        out.append(pa("M69 74 L84 54", hoodie, 9) + ci(85, 52, 4.6, SKIN, 2) + ln(86, 50, 90, 42, 3, SKIN))
    elif arms == "hold":
        out.append(pa("M32 76 L45 86", hoodie, 9) + pa("M68 76 L55 86", hoodie, 9))
        out.append(ci(46, 87, 4.4, SKIN, 2) + ci(54, 87, 4.4, SKIN, 2))
    elif arms == "cross":
        out.append(pa("M32 76 L58 80", hoodie, 9) + pa("M68 76 L42 80", hoodie, 9))
        out.append(ci(58, 80, 4.2, SKIN, 2) + ci(42, 80, 4.2, SKIN, 2))
    out.append(rr(44, 57, 12, 9, 3, SKIN_D, 2))
    out.append(ci(29, 44, 4, SKIN, 2) + ci(71, 44, 4, SKIN, 2))
    out.append(ci(50, cy, 21, SKIN, SW))
    # 乱糟糟的头发 + 呆毛
    out.append(pa(f"M29 {cy - 2} Q27 {cy - 24} 50 {cy - 25} Q73 {cy - 24} 71 {cy - 2} "
                  f"Q66 {cy - 14} 58 {cy - 12} Q54 {cy - 18} 46 {cy - 12} Q38 {cy - 16} 34 {cy - 10}Z",
                  hair, SW))
    out.append(pa(f"M50 {cy - 24} Q54 {cy - 34} 61 {cy - 32}", "none", 2.6, INK))
    out.append(_eyes(eyes, cy=cy + 1))
    out.append(_mouth(mouth, cy=cy + 11))
    for a in acc:
        out.append(_acc(a))
    out.append(extra_front)
    tf = f"translate({dx} {dy}) scale({scale})"
    return grp("".join(out), tf)


# ---------------------------------------------------------------- 花色图标（currentColor 染色）
def _suit_svg(body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" '
            f'fill="currentColor">{body}</svg>')


SUITS = {
    "hearts": _suit_svg('<path d="M12 21.5C3.6 14.6 2 11.4 2 8.3 2 5.2 4.4 3 7.1 3c2 0 3.6 1 4.9 2.8C13.3 4 14.9 3 16.9 3 19.6 3 22 5.2 22 8.3c0 3.1-1.6 6.3-10 13.2z"/>'),
    "spades": _suit_svg('<path d="M12 2.5c5.6 5 9 8.4 9 12.2 0 2.7-2 4.8-4.5 4.8-1.6 0-2.9-.8-3.7-2v2.6l1.9 1.9H8.3l1.9-1.9v-2.6c-.8 1.2-2.1 2-3.7 2C4 19.5 2 17.4 2 14.7 2 10.9 5.4 7.5 12 2.5z"/>'),
    "diamonds": _suit_svg('<path d="M12 2.5l8.5 9.5-8.5 9.5L3.5 12z"/>'),
    "clubs": _suit_svg('<path d="M12 2.5a4.2 4.2 0 0 0-4.2 4.2c0 1 .4 2 1 2.7a4.3 4.3 0 1 0-1.6 8.2c1 0 2-.4 2.7-1 .2-.2.5-.5.7-.9v2.2L8.7 21.5h6.6l-1.9-1.6v-2.2c.2.4.5.7.7.9.7.6 1.7 1 2.7 1a4.3 4.3 0 1 0-1.6-8.2c.6-.7 1-1.7 1-2.7A4.2 4.2 0 0 0 12 2.5z"/>'),
}


# ---------------------------------------------------------------- 人头牌立绘
def face_j():
    """J = 牛冰：肌肉中年男人"""
    body = (
        pa("M14 100 L18 70 Q20 60 34 58 L66 58 Q80 60 82 70 L86 100Z", "#f0f0f0", SW)  # 背心
        + pa("M34 58 Q50 70 66 58", "none", 2.4)
        + pa("M18 74 Q10 62 14 52", SKIN, 9) + pa("M82 74 Q90 62 86 52", SKIN, 9)  # 粗臂
        + ci(14, 50, 7, SKIN, SW) + ci(86, 50, 7, SKIN, SW)
        + pa("M40 78 q10 6 20 0", "none", 2, GREY) + pa("M38 88 q12 6 24 0", "none", 2, GREY)  # 胸肌
        + rr(43, 50, 14, 12, 3, SKIN_D, 2)
        + pa("M30 34 Q30 12 50 12 Q70 12 70 34 L70 44 Q70 58 50 58 Q30 58 30 44Z", SKIN, SW)  # 大方脸
        + pa("M30 30 Q32 14 50 14 Q68 14 70 30 Q60 22 50 24 Q40 22 30 30Z", "#3a3a3a", SW)  # 平头
        + ln(36, 33, 46, 35, 3.4) + ln(64, 33, 54, 35, 3.4)  # 浓眉
        + ci(41, 40, 2.6, INK, 0) + ci(59, 40, 2.6, INK, 0)
        + pa("M44 50 Q50 54 56 50", "none", 2.4)  # 抿嘴
        + pa("M40 44 q-3 3 0 6 M60 44 q3 3 0 6", "none", 1.8, SKIN_D)
        + pa("M36 52 Q38 56 42 56 M64 52 Q62 56 58 56", "none", 1.8, SKIN_D)
    )
    return body


def face_q():
    """Q = 洋屁：刻薄瘦中年女人"""
    body = (
        pa("M22 100 L26 74 Q28 64 40 62 L60 62 Q72 64 74 74 L78 100Z", PURPLE, SW)
        + pa("M40 62 L50 76 L60 62", CREAM, 2)
        + pa("M74 72 Q90 66 84 52", PURPLE, 8) + ci(84, 50, 5, SKIN, 2)  # 手叉腰
        + rr(45, 54, 10, 10, 3, SKIN_D, 2)
        + pa("M34 34 Q34 14 50 14 Q66 14 66 34 Q66 44 60 52 Q54 60 50 60 Q46 60 40 52 Q34 44 34 34Z", SKIN, SW)  # 尖下巴
        + ci(50, 10, 8, "#5b3a29", SW)  # 发髻
        + pa("M33 36 Q30 16 50 14 Q70 16 67 36 Q62 22 50 22 Q38 22 33 36Z", "#5b3a29", SW)
        + ln(40, 34, 47, 31, 2.2) + ln(60, 34, 53, 31, 2.2)  # 挑眉
        + pa("M39 39 L47 40 M61 39 L53 40", "none", 2.2)  # 眯缝眼
        + ci(43, 40, 1.4, INK, 0) + ci(57, 40, 1.4, INK, 0)
        + pa("M40 48 q2 3 5 2 M60 48 q-2 3 -5 2", "none", 1.6, SKIN_D)  # 法令纹
        + pa("M45 52 Q50 49 55 52", "none", 2.2, RED)  # 撇嘴
        + pa("M55 52 l4 -2", "none", 2, RED)
        + pa("M36 44 q-2 6 1 9 M64 44 q2 6 -1 9", "none", 1.5, SKIN_D)
    )
    return body


def face_k():
    """K = 钟元：睿智老教授"""
    body = (
        pa("M16 100 L20 72 Q22 62 36 60 L64 60 Q78 62 80 72 L84 100Z", BROWN, SW)  # 粗花呢
        + pa("M36 60 L50 80 L64 60", CREAM, 2)
        + pa("M46 66 L50 84 L54 66Z", RED, 2)  # 领带
        + rr(44, 52, 12, 10, 3, SKIN_D, 2)
        + pa("M31 34 Q31 14 50 14 Q69 14 69 34 Q69 50 50 54 Q31 50 31 34Z", SKIN, SW)
        + pa("M29 34 Q27 12 50 11 Q73 12 71 34 Q66 20 50 20 Q34 20 29 34Z", WHITE, SW)  # 白发
        + pa("M33 44 Q34 66 50 68 Q66 66 67 44 Q60 52 50 52 Q40 52 33 44Z", WHITE, SW)  # 白胡子
        + pa("M40 56 Q50 62 60 56", "none", 2, LGREY)
        + ci(41, 37, 5.6, "none", 2) + ci(59, 37, 5.6, "none", 2) + ln(46.6, 37, 53.4, 37, 2)  # 圆眼镜
        + ci(41, 37, 1.6, INK, 0) + ci(59, 37, 1.6, INK, 0)
        + ln(36, 29, 45, 28, 2.2, WHITE) + ln(64, 29, 55, 28, 2.2, WHITE)
        + pa("M44 58 Q50 61 56 58", "none", 2)
    )
    return body


def _face_svg(body, tint):
    deco = (rr(6, 6, 88, 88, 10, CREAM, 2.2)
            + rr(12, 12, 76, 76, 8, "none", 1.6, tint))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">'
            f'{deco}{body}</svg>')


FACES = {
    "J": _face_svg(face_j(), "currentColor"),
    "Q": _face_svg(face_q(), "currentColor"),
    "K": _face_svg(face_k(), "currentColor"),
}


# ---------------------------------------------------------------- 泡面牌插画（45 张）
def _jk_01():
    return frame(boy("happy", "open", hoodie=RED, arms="hold")
                 + bowl(50, 88, 0.7, RED, True, False, face=True)
                 + steam_wisps(30, 74, 0.7) + steam_wisps(68, 74, 0.7), "#ffe9c9")


def _jk_02():
    return frame(boy("money", "grin", hoodie=GREEN, acc=("blush",), arms="hold")
                 + coin(40, 86, 6) + coin(60, 86, 6) + diamond(80, 24, 9), "#e6f6e9")


def _jk_03():
    return frame(boy("heart", "drool", hoodie=PINK, acc=("blush",), arms="up")
                 + heart(20, 26, 9) + heart(82, 22, 7) + heart(86, 44, 5), "#ffe6ec")


def _jk_04():
    return frame(boy("smug", "flat", hoodie=DARK, acc=("shades",), arms="cross")
                 + spade(80, 24, 9, INK), "#e4e8f2")


def _jk_05():
    return frame(boy("closed", "flat", hoodie="#3b3b4f", hair=DARK, arms="down")
                 + club(80, 24, 9, INK) + pa("M20 78 q4 8 0 14 M26 76 q4 8 0 14", "none", 2, GREY),
                 "#dfe1ec")


def _jk_06():
    return frame(boy("smug", "smile", hoodie=PURPLE, acc=("glasses",), arms="point")
                 + tx(84, 30, "精算", 11, PURPLE), "#f1e4f7")


def _jk_07():
    return frame(boy("wink", "tongue", hoodie=ORANGE, acc=("blush",), arms="up")
                 + tx(82, 28, "跟风", 11, ORANGE) + star(18, 26, 6), "#ffeeda")


def _jk_08():
    return frame(boy("spiral", "grin", hoodie=YELLOW, hair="#b45309", arms="up")
                 + tx(82, 28, "牌坊", 11, "#b45309") + pa("M14 30 l8 6 M14 40 l8 -4", "none", 2.4, RED),
                 "#fff6d6")


def _jk_09():
    return frame(boy("angry", "grin", hoodie=RED, acc=("headband",), arms="point")
                 + pa("M10 60 h14 M8 70 h18 M12 80 h12", "none", 2.6, GREY)
                 + tx(80, 16, "消费链", 10, RED), "#ffe4e1")


def _jk_10():
    return frame(boy("normal", "flat", hoodie=TEAL, acc=("glasses",), arms="hold")
                 + rr(38, 80, 24, 16, 3, LGREY, 2) + tx(50, 92, "8888", 8, INK)
                 + tx(82, 28, "随大流", 10, TEAL), "#e0f5f2")


def _jk_11():
    return frame(boy("evil", "grin", hoodie=DARK, arms="down")
                 + pa("M76 44 l14 -16 l4 4 l-14 16Z", LGREY, 2)
                 + ln(78, 46, 82, 52, 4, BROWN) + tx(20, 26, "精算", 11, DARK), "#e6e9f0")


def _jk_12():
    return frame(boy("smug", "smile", hoodie=BLUE, acc=("mask",), arms="cross")
                 + tx(80, 28, "跟风", 11, BLUE) + pa("M16 30 q8 -8 14 0 q-8 8 -14 0Z", WHITE, 2),
                 "#e3eefc")


def _jk_13():
    return frame(boy("smug", "wavy", hoodie=ORANGE, acc=("blush",), arms="hold")
                 + pa("M40 84 q10 -8 20 0 q-10 8 -20 0Z", "#f59e0b", 2)
                 + tx(80, 28, "牌坊", 11, ORANGE), "#fff0de")


def _jk_14():
    return frame(boy("evil", "grin", hoodie="#312e81", hair=DARK, arms="down")
                 + tx(80, 16, "消费链", 10, "#312e81") + pa("M12 20 q10 20 0 40", "none", 3, "#312e81"),
                 "#e2e3f5")


def _jk_15():
    return frame(boy("happy", "smile", hoodie=GREEN, acc=("glasses",), arms="point")
                 + ci(80, 24, 8, YELLOW, 2) + ln(80, 32, 80, 36, 2.4) + sparkle(84, 18, 5)
                 + tx(20, 26, "随大流", 10, GREEN), "#e6f6e9")


def _jk_16():
    return frame(boy("normal", "flat", hoodie=ORANGE, arms="hold")
                 + pa("M34 78 h32 v16 h-32Z", YELLOW, 2.2) + pa("M34 78 h32", "none", 2.2)
                 + ln(50, 78, 50, 94, 2, INK) + tx(20, 28, "≤3", 12, ORANGE), "#fff0de")


def _jk_17():
    return frame(rr(22, 20, 56, 62, 4, WHITE, SW)
                 + ln(30, 34, 70, 34, 1.8, GREY) + ln(30, 44, 70, 44, 1.8, GREY)
                 + ln(30, 54, 56, 54, 1.8, GREY)
                 + tx(50, 72, "AA", 20, RED) + pa("M36 82 h28", "none", 2.4, INK)
                 + coin(76, 80, 7), "#eef2f7")


def _jk_18():
    return frame(boy("big", "big", hoodie=RED, acc=("blush",), arms="hold")
                 + bowl(28, 86, 0.55, RED, True, False) + bowl(72, 86, 0.55, BLUE, True, False)
                 + tx(80, 26, "-20", 12, RED), "#ffe4e1")


def _jk_19():
    return frame(motherboard(50, 54, 1.0, "#7f9c6b", cracked=True)
                 + pa("M74 26 q6 -8 0 -14 M82 30 q6 -8 0 -14", "none", 2.4, GREY)
                 + tx(50, 92, "1/6", 12, RED), "#f0f2e6")


def _jk_20():
    return frame(motherboard(50, 54, 1.0, GREEN, glow=True)
                 + pa("M18 30 L50 18 L82 30", "none", 2.4, RED)
                 + sparkle(18, 20, 6) + sparkle(84, 20, 6) + tx(50, 92, "×3", 14, GREEN),
                 "#e6f6e9")


def _jk_21():
    return frame(boy("star", "smile", hoodie=BLUE, acc=("glasses",), arms="up")
                 + tx(20, 26, "1 2 3", 10, BLUE) + tx(80, 26, "5 8", 10, BLUE)
                 + pa("M50 86 q10 -10 20 0 q-10 10 -20 0", "none", 2, GREY), "#e3eefc")


def _jk_22():
    return frame(rr(18, 52, 64, 34, 6, "#cfe8ff", SW) + ln(50, 52, 50, 86, 2, INK)
                 + pa("M24 46 q4 -6 0 -12 M40 44 q4 -6 0 -12 M60 44 q4 -6 0 -12 M76 46 q4 -6 0 -12",
                      "none", 2.2, BLUE)
                 + hard_drive(50, 40, 0.8, LGREY, GREEN), "#e8f3ff")


def _jk_23():
    return frame(boy("spiral", "wavy", hoodie=PURPLE, hair="#7c3aed", arms="up")
                 + pa("M14 30 q8 -10 16 0 q-8 10 -16 0Z", "none", 2, PURPLE)
                 + tx(82, 30, "???", 12, PURPLE), "#f3e8ff")


def _jk_24():
    return frame(rr(24, 22, 52, 52, 5, WHITE, SW) + rr(24, 22, 52, 14, 5, RED, SW)
                 + tx(50, 33, "下月", 10, WHITE)
                 + tx(50, 62, "再买", 16, INK) + coin(72, 78, 7) + coin(30, 78, 6), "#fff0e6")


def _jk_25():
    return frame(pa("M50 88 q-18 -6 -16 -22 q2 -14 16 -12 q14 -2 16 12 q2 16 -16 22Z", "#7c3aed", SW)
                 + pa("M42 78 q-8 -8 0 -14 q8 -6 2 -14 M54 80 q8 -8 0 -14 q-8 -6 -2 -14 "
                      "M46 60 q4 -6 10 0", "none", 2.4, WHITE)
                 + tx(82, 26, "+1", 13, "#7c3aed"), "#f3e8ff")


def _jk_26():
    return frame(hard_drive(50, 56, 1.15, LGREY, GREEN)
                 + pa("M30 30 L50 20 L70 30 L62 34 L50 28 L38 34Z", RED, 2)
                 + tx(50, 92, "$5", 12, GREEN), "#e6f6e9")


def _jk_27():
    return frame(el(50, 46, 28, 16, WHITE, SW) + ci(50, 46, 12, RED, SW) + ci(50, 46, 5, INK, 0)
                 + pa("M22 46 q28 -22 56 0", "none", 2.4, INK)
                 + pa("M74 62 L88 88 M74 62 l-8 8 M74 62 l10 4", "none", 3.2, GREY)
                 + tx(24, 86, "×2", 12, RED), "#fde8e8")


def _jk_28():
    return frame(rr(24, 18, 34, 46, 3, WHITE, SW) + tx(41, 36, "装机", 11, INK)
                 + tx(41, 50, "指南", 11, INK) + ln(30, 58, 52, 58, 1.8, GREY)
                 + motherboard(68, 64, 0.62, GREEN) + pa("M58 42 h10 M64 38 l4 4 l-4 4", "none", 2.4, RED),
                 "#eef7ee")


def _jk_29():
    return frame(rr(22, 34, 52, 36, 4, WHITE, SW) + pa("M22 34 L28 22 L70 22 L74 34", LGREY, SW)
                 + ci(34, 78, 6, GREY, SW) + ci(62, 78, 6, GREY, SW)
                 + mini_person(44, 40, 0.6, RED) + mini_person(56, 40, 0.6, BLUE)
                 + pa("M78 46 h12 M84 40 l6 6 l-6 6", "none", 2.4, GREEN), "#eef2f7")


def _jk_30():
    return frame(rr(24, 18, 52, 64, 5, BROWN, SW)
                 + ln(24, 34, 76, 34, 1.8, INK) + ln(24, 50, 76, 50, 1.8, INK)
                 + ln(24, 66, 76, 66, 1.8, INK) + ln(41, 18, 41, 82, 1.8, INK)
                 + ln(59, 18, 59, 82, 1.8, INK)
                 + ci(74, 20, 9, CREAM, SW) + tx(74, 24, "4", 11, RED), "#fff3dc")


def _jk_31():
    return frame(rr(34, 16, 44, 72, 4, "#b45309", SW) + ci(70, 54, 3, GOLD, 1.8)
                 + rr(20, 8, 30, 14, 3, CREAM, 2) + tx(35, 18, "后门", 9, INK)
                 + pa("M12 60 l10 -8 M10 70 l12 -6", "none", 2.4, GREY), "#fff0de")


def _jk_32():
    return frame(bowl(50, 66, 1.15, BLUE, True, True)
                 + pa("M14 40 q10 -6 18 2 q-6 8 -18 -2Z", SKIN, 2)
                 + chopsticks(20, 44, 46, 60, 1.0)
                 + coin(80, 28, 6) + pa("M74 34 l-6 6", "none", 2, INK), "#e3eefc")


def _jk_33():
    return frame(pa("M32 16 L44 16 L50 30 L56 16 L68 16 L74 34 L74 86 L26 86 L26 34Z", YELLOW, SW)
                 + pa("M32 16 L44 16 L50 30 L56 16 L68 16", "none", 2.2)
                 + rr(38, 46, 24, 16, 3, "#d97706", 2) + ln(26, 60, 74, 60, 2, INK)
                 + tx(50, 80, "K", 14, INK), "#fff6d6")


def _jk_34():
    return frame(dice(36, 44, 15, 6) + dice(64, 62, 15, 6, CREAM)
                 + sparkle(80, 26, 6) + tx(50, 92, "×2", 13, RED), "#fff0e6")


def _jk_35():
    return frame(money_note(50, 48, 54, 28, -8, GREEN)
                 + pa("M18 80 q10 -12 22 -6 q-4 10 -22 6Z", SKIN, 2)
                 + tx(50, 54, "10", 18, INK) + pa("M70 74 h14 M78 68 l6 6 l-6 6", "none", 2.4, RED),
                 "#e6f6e9")


def _jk_36():
    return frame(pa("M20 30 L30 22 L40 30 L46 26 L54 30 L60 22 L70 30 L70 78 L20 78Z", RED, SW)
                 + heart(45, 52, 8, WHITE, 1.6)
                 + pa("M50 40 L60 32 L70 40 L76 36 L84 40 L90 32 L90 84 L50 84Z", PINK, SW)
                 + heart(70, 60, 8, WHITE, 1.6), "#ffe6ec")


def _jk_37():
    body = (pa("M30 100 L32 72 Q34 62 44 60 L56 60 Q66 62 68 72 L70 100Z", PINK, SW)
            + pa("M44 60 L50 70 L56 60", CREAM, 2)
            + rr(45, 52, 10, 10, 3, SKIN_D, 2)
            + ci(50, 38, 17, SKIN, SW)
            + pa("M32 40 Q30 16 50 15 Q70 16 68 40 Q64 24 50 24 Q36 24 32 40Z", "#5b3a29", SW)
            + pa("M30 36 q-6 14 2 22 M70 36 q6 14 -2 22", "none", 6, "#5b3a29")
            + ci(44, 39, 2.2, INK, 0) + ci(56, 39, 2.2, INK, 0)
            + pa("M45 47 Q50 51 55 47", "none", 2.2, RED)
            + rr(72, 54, 20, 22, 3, "#f59e0b", SW) + pa("M78 54 q4 -8 8 0", "none", 2.4, INK)
            + tx(82, 70, "W", 13, WHITE)
            + tx(20, 28, "+0.1", 11, RED))
    return frame(body, "#ffe9f0")


def _jk_38():
    return frame(pa("M16 40 L70 40 L70 52 L16 52Z", WHITE, SW)
                 + rr(62, 34, 22, 24, 4, BLUE, SW)
                 + pa("M66 38 l14 14 M80 38 l-14 14", "none", 2, WHITE)
                 + pa("M18 44 l-6 -6 M18 50 l-7 0 M22 42 l-3 -8", "none", 2.2, GREY)
                 + tx(50, 76, "$1=+2", 11, INK), "#e3eefc")


def _jk_39():
    body = (pa("M18 70 Q18 52 36 50 L58 50 Q70 52 76 64 L86 68 Q90 76 84 80 L18 80Z", WHITE, SW)
            + pa("M18 74 L86 74 L86 80 L18 80Z", RED, 2)
            + pa("M34 58 q8 -6 18 0 q-8 6 -18 0Z", BLUE, 0)
            + pa("M24 62 q6 -10 14 -8", "none", 3, GREEN)
            + pa("M40 30 q10 -10 20 0 q-10 6 -20 0Z", "none", 2.4, PINK)
            + tx(50, 94, "$5=+2", 11, INK))
    return frame(body, "#eef2f7")


def _jk_40():
    return frame(rr(18, 28, 64, 40, 5, DARK, SW) + rr(18, 38, 64, 8, 0, GOLD, 0)
                 + rr(26, 54, 20, 6, 2, LGREY, 1.6) + tx(70, 60, "透支", 10, WHITE)
                 + pa("M40 82 L60 82 M50 74 L50 90", "none", 3, RED) + tx(80, 92, "×0.5", 11, RED),
                 "#fde8e8")


def _jk_41():
    return frame(pa("M30 30 L70 30 L66 78 L34 78Z", CREAM, SW)
                 + rr(30, 30, 40, 10, 3, RED, SW) + tx(50, 58, "52", 14, GREY)
                 + ln(34, 50, 66, 70, 3, RED) + tx(80, 30, "-1", 12, RED)
                 + tx(50, 92, "+4", 12, GREEN), "#fff0e6")


def _jk_42():
    return frame(rr(26, 20, 48, 58, 5, WHITE, SW) + star(50, 40, 9, YELLOW)
                 + pa("M38 58 h24", "none", 2.4, GREY)
                 + pa("M68 66 l8 -10 l4 4 l-8 12Z", SKIN, 2) + ci(74, 74, 5, SKIN, 2)
                 + tx(50, 94, "0~23", 11, ORANGE), "#fff6d6")


def _jk_43():
    return frame(ln(24, 80, 70, 22, 3.4, BROWN) + ln(76, 80, 30, 22, 3.4, BROWN)
                 + pa("M30 30 q20 -14 40 0 q10 20 -10 30 q-24 8 -30 -10 q-6 -14 0 -20Z", "none", 3, PURPLE)
                 + pa("M36 36 q14 -8 26 2 q6 14 -8 18 q-16 4 -18 -8", "none", 2.4, PINK)
                 + tx(82, 28, "+0.25", 11, PURPLE), "#f3e8ff")


def _jk_44():
    return frame(pa("M28 40 L72 40 L68 86 L32 86Z", GREY, SW)
                 + pa("M24 40 L76 40 L72 30 L28 30Z", LGREY, SW)
                 + ln(38, 48, 40, 80, 2, INK) + ln(50, 48, 50, 80, 2, INK) + ln(62, 48, 60, 80, 2, INK)
                 + pa("M34 30 q-6 -12 4 -16 q6 6 10 -2 q8 6 12 -2 q6 8 4 20Z", CREAM, 2)
                 + tx(82, 26, "23", 12, RED), "#f0f2e6")


def _jk_45():
    return frame(rr(14, 26, 72, 50, 6, WHITE, SW)
                 + pa("M14 36 Q30 26 46 36 T78 36 T86 36", "none", 2, GREY)
                 + el(36, 56, 12, 8, "#eab308", 0) + el(42, 60, 6, 4, "#ca8a04", 0)
                 + el(66, 50, 8, 6, "#eab308", 0)
                 + heart(26, 76, 6) + diamond(46, 78, 6) + spade(66, 76, 6) + club(84, 76, 5),
                 "#fff6d6")


JOKER_ART = {
    "JK_01": _jk_01, "JK_02": _jk_02, "JK_03": _jk_03, "JK_04": _jk_04, "JK_05": _jk_05,
    "JK_06": _jk_06, "JK_07": _jk_07, "JK_08": _jk_08, "JK_09": _jk_09, "JK_10": _jk_10,
    "JK_11": _jk_11, "JK_12": _jk_12, "JK_13": _jk_13, "JK_14": _jk_14, "JK_15": _jk_15,
    "JK_16": _jk_16, "JK_17": _jk_17, "JK_18": _jk_18, "JK_19": _jk_19, "JK_20": _jk_20,
    "JK_21": _jk_21, "JK_22": _jk_22, "JK_23": _jk_23, "JK_24": _jk_24, "JK_25": _jk_25,
    "JK_26": _jk_26, "JK_27": _jk_27, "JK_28": _jk_28, "JK_29": _jk_29, "JK_30": _jk_30,
    "JK_31": _jk_31, "JK_32": _jk_32, "JK_33": _jk_33, "JK_34": _jk_34, "JK_35": _jk_35,
    "JK_36": _jk_36, "JK_37": _jk_37, "JK_38": _jk_38, "JK_39": _jk_39, "JK_40": _jk_40,
    "JK_41": _jk_41, "JK_42": _jk_42, "JK_43": _jk_43, "JK_44": _jk_44, "JK_45": _jk_45,
}


# ---------------------------------------------------------------- 消耗品插画
def _tr_01():
    return frame(mini_person(26, 44, 0.9, GREY) + mini_person(50, 40, 1.0, BLUE)
                 + mini_person(74, 44, 0.9, ORANGE) + bowl(50, 84, 0.6, RED, True, False)
                 + tx(50, 20, "候面中…", 10, INK), "#eef2f7")


def _tr_02():
    return frame(bowl(50, 70, 1.3, ORANGE, True, True, face=True)
                 + mini_person(50, 36, 0.9, ORANGE) + sparkle(20, 24, 6) + sparkle(82, 26, 6),
                 "#ffeeda")


def _tr_03():
    body = (pa("M28 100 L30 74 Q32 64 42 62 L58 62 Q68 64 70 74 L72 100Z", WHITE, SW)
            + ci(50, 40, 18, SKIN, SW)
            + pa("M30 38 Q30 16 50 15 Q70 16 70 38 Q64 24 50 24 Q36 24 30 38Z", "#fde68a", SW)
            + el(50, 14, 26, 5, "none", 2.4, GOLD)
            + ci(44, 41, 2.2, INK, 0) + ci(56, 41, 2.2, INK, 0)
            + pa("M45 49 Q50 53 55 49", "none", 2.2)
            + ci(50, 82, 12, "#bae6fd", SW) + sparkle(50, 82, 6, WHITE))
    return frame(body, "#e0f2fe")


def _tr_04():
    body = (pa("M20 100 L24 72 Q26 62 38 60 L62 60 Q74 62 76 72 L80 100Z", RED, SW)
            + pa("M38 60 L50 74 L62 60", GOLD, 2)
            + rr(43, 52, 14, 10, 3, SKIN_D, 2)
            + pa("M28 34 Q28 14 50 14 Q72 14 72 34 L72 46 Q72 60 50 60 Q28 60 28 46Z", SKIN, SW)
            + pa("M30 30 L36 12 L44 24 L50 10 L56 24 L64 12 L70 30Z", GOLD, SW)
            + ln(36, 34, 46, 36, 3) + ln(64, 34, 54, 36, 3)
            + ci(41, 41, 2.4, INK, 0) + ci(59, 41, 2.4, INK, 0)
            + pa("M42 51 L58 51", "none", 3))
    return frame(body, "#ffe4e1")


def _tr_05():
    body = (ci(50, 46, 12, YELLOW, SW) + ci(50, 30, 8, PINK, SW) + ci(64, 42, 8, PINK, SW)
            + ci(36, 42, 8, PINK, SW) + ci(50, 60, 8, PINK, SW) + ci(50, 46, 5, ORANGE, 2)
            + ln(50, 68, 50, 88, 3, GREEN)
            + pa("M30 84 q10 -8 20 0 M50 84 q10 -8 20 0", "none", 2.4, GREEN)
            + pa("M18 88 L82 88", "none", 3, "#7c3aed"))
    return frame(body, "#f3e8ff")


def _tr_06():
    return _jk_37()


def _tr_07():
    body = (rr(22, 46, 56, 30, 6, GREEN, SW) + rr(34, 36, 32, 14, 4, GREEN, SW)
            + pa("M22 60 L78 60", "none", 2.4, INK)
            + ci(38, 70, 7, DARK, 2) + ci(62, 70, 7, DARK, 2)
            + ln(34, 46, 34, 36, 3, INK) + pa("M26 46 L26 36 L78 36 L78 46", "none", 3)
            + ci(50, 24, 10, SKIN, SW) + pa("M40 22 Q50 12 60 22", "#5b3a29", SW)
            + pa("M44 30 Q50 34 56 30", "none", 2)
            + heart(82, 26, 6))
    return frame(body, "#e6f6e9")


def _tr_08():
    body = (pa("M22 100 L26 74 Q28 64 40 62 L60 62 Q72 64 74 74 L78 100Z", RED, SW)
            + rr(44, 52, 12, 10, 3, SKIN_D, 2)
            + pa("M30 36 Q30 16 50 16 Q70 16 70 36 Q70 52 50 54 Q30 52 30 36Z", SKIN, SW)
            + pa("M28 34 Q26 12 50 12 Q74 12 72 34 Q64 22 50 24 Q36 22 28 34Z", RED, SW)
            + ln(36, 34, 46, 37, 3) + ln(64, 34, 54, 37, 3)
            + ci(41, 42, 2.4, INK, 0) + ci(59, 42, 2.4, INK, 0)
            + pa("M42 50 Q50 46 58 50", "none", 2.4)
            + star(82, 24, 7) + star(18, 26, 5))
    return frame(body, "#ffe4e1")


def _tr_09():
    return frame(ci(46, 56, 22, RED, SW) + pa("M46 34 q6 -10 14 -8", "none", 3, BROWN)
                 + el(38, 48, 6, 4, WHITE, 0)
                 + pa("M56 26 L86 18 L88 28 L60 34Z", WHITE, SW) + ln(72, 22, 76, 32, 2, INK)
                 + tx(46, 62, "×2", 14, WHITE), "#e3eefc")


def _tr_10():
    return frame(rr(26, 18, 48, 64, 4, PURPLE, SW) + rr(32, 24, 36, 52, 2, "none", 1.6, GOLD)
                 + star(50, 46, 12, GOLD) + pa("M40 66 h20", "none", 2.4, GOLD)
                 + sparkle(82, 24, 6) + tx(50, 94, "1/4", 11, PURPLE), "#f3e8ff")


def _tr_11():
    return frame(bowl(50, 74, 1.2, RED, True, True)
                 + pa("M34 40 q16 -10 32 0 q-6 12 -16 12 q-10 0 -16 -12Z", SKIN, SW)
                 + pa("M38 44 q12 8 24 0", "none", 2.4, "#7a1f2b")
                 + pa("M42 46 q2 10 -2 18 M50 46 q0 12 0 20 M58 46 q-2 10 2 18", "none", 2.6, YELLOW)
                 + tx(20, 28, "+1", 12, GREEN), "#ffe9c9")


def _tr_12():
    body = (pa("M14 84 Q30 70 50 76 Q70 70 86 84 L86 92 L14 92Z", DARK, SW)
            + pa("M26 60 Q26 30 50 28 Q74 30 74 60 Q74 74 50 76 Q26 74 26 60Z", DARK, SW)
            + pa("M30 40 L40 20 L48 36 M70 40 L60 20 L52 36", DARK, SW)
            + ci(40, 52, 5, RED, 0) + ci(60, 52, 5, RED, 0)
            + pa("M40 64 Q50 72 60 64", "none", 2.4, WHITE)
            + pa("M18 84 q8 -6 16 0 M66 84 q8 -6 16 0", "none", 2, GREY))
    return frame(body, "#e2e3f5")


def _tr_13():
    body = (pa("M50 88 Q36 70 34 52 Q34 36 50 30 Q66 36 66 52 Q64 70 50 88Z", WHITE, SW)
            + pa("M50 30 Q44 20 36 24 M50 30 Q56 20 64 24 M50 30 Q50 18 50 14", "none", 3, GREEN)
            + pa("M44 52 q6 -4 12 0", "none", 2, GREY)
            + el(50, 12, 18, 5, "none", 2.4, GOLD)
            + sparkle(20, 24, 6) + sparkle(82, 24, 6))
    return frame(body, "#f0fdf4")


def _tr_14():
    body = (pa("M18 46 L50 24 L82 46Z", LGREY, SW)
            + rr(22, 46, 56, 38, 3, WHITE, SW)
            + ln(34, 46, 34, 84, 2.4) + ln(50, 46, 50, 84, 2.4) + ln(66, 46, 66, 84, 2.4)
            + rr(14, 84, 72, 8, 2, LGREY, SW)
            + coin(76, 26, 8) + coin(24, 26, 6)
            + tx(50, 20, "¥", 12, GOLD))
    return frame(body, "#eef7ee")


def _tr_15():
    return frame(hard_drive(50, 58, 1.1, "#fca5a5", RED)
                 + pa("M32 30 L40 14 L46 28 M68 30 L60 14 L54 28", RED, SW)
                 + pa("M40 34 q10 -8 20 0", "none", 2.4, INK)
                 + ci(40, 36, 2, INK, 0) + ci(60, 36, 2, INK, 0)
                 + tx(80, 26, "+3", 11, GOLD), "#fde8e8")


def _tr_16():
    return frame(rr(22, 36, 56, 30, 6, DARK, SW) + rr(30, 44, 20, 12, 3, BLUE, SW)
                 + ci(64, 50, 5, RED, 2) + ci(74, 56, 3, GREEN, 1.6)
                 + pa("M30 66 L34 76 M70 66 L66 76", "none", 3, INK)
                 + tx(50, 24, "Switch", 10, INK) + tx(50, 92, "PS4/Xbox/PC", 9, GREY), "#eef2f7")


def _sp_01():
    return frame(bowl(50, 68, 1.2, GREY, False, False)
                 + coin(40, 58, 6) + coin(60, 56, 6) + coin(50, 46, 6)
                 + pa("M18 40 q10 -12 22 -4", "none", 2.4, SKIN_D)
                 + tx(80, 28, "+20", 12, GREEN), "#eef2f7")


def _sp_02():
    return frame(boy("money", "grin", hoodie=GOLD, acc=("shades", "blush"), arms="up")
                 + coin(16, 26, 6) + coin(84, 26, 6) + coin(84, 60, 5) + star(18, 60, 6), "#fff6d6")


def _sp_03():
    return frame(rr(16, 56, 68, 22, 5, BROWN, SW) + rr(20, 46, 28, 12, 5, WHITE, SW)
                 + pa("M60 56 q6 -18 18 -18 q6 10 -2 18Z", SKIN, SW)
                 + pa("M64 52 q6 -8 12 -6", "none", 2, SKIN_D)
                 + ln(22, 80, 22, 90, 3) + ln(78, 80, 78, 90, 3)
                 + tx(50, 26, "全牌型+1", 11, RED), "#fff0de")


def _sp_04():
    return frame(pa("M50 20 Q24 20 24 52 Q24 76 34 86 L40 78 L46 88 L54 78 L60 88 L66 78 "
                    "Q76 66 76 52 Q76 20 50 20Z", CREAM, SW)
                 + ci(42, 46, 4, INK, 0) + ci(58, 46, 4, INK, 0)
                 + pa("M42 60 Q50 66 58 60", "none", 2.4)
                 + pa("M30 34 q6 -8 14 -6 M70 34 q-6 -8 -14 -6", "none", 2.4, YELLOW)
                 + tx(50, 96, "+1槽", 10, PURPLE), "#f3e8ff")


def _sp_05():
    return frame(pa("M50 10 L58 60 L50 66 L42 60Z", LGREY, SW)
                 + pa("M42 60 L58 60 L50 70Z", LGREY, SW)
                 + ln(36, 70, 64, 70, 4, GOLD) + ln(50, 70, 50, 86, 4, BROWN)
                 + ci(50, 88, 4, GOLD, 2)
                 + sparkle(24, 24, 7) + sparkle(78, 30, 5), "#eef2f7")


CONSUMABLE_ART = {
    "TR_01": _tr_01, "TR_02": _tr_02, "TR_03": _tr_03, "TR_04": _tr_04, "TR_05": _tr_05,
    "TR_06": _tr_06, "TR_07": _tr_07, "TR_08": _tr_08, "TR_09": _tr_09, "TR_10": _tr_10,
    "TR_11": _tr_11, "TR_12": _tr_12, "TR_13": _tr_13, "TR_14": _tr_14, "TR_15": _tr_15,
    "TR_16": _tr_16, "SP_01": _sp_01, "SP_02": _sp_02, "SP_03": _sp_03, "SP_04": _sp_04,
    "SP_05": _sp_05,
}


# 219 牌（9 张，对应 9 种牌型）—— 由脚本按牌型展开
PLANET_ART = {
    "high_card": ("#eab308", "挽"), "pair": ("#22c55e", "精"), "two_pair": ("#a855f7", "坊"),
    "three_kind": ("#ef4444", "风"), "straight": ("#3b82f6", "链"), "flush": ("#f8fafc", "流"),
    "full_house": ("#1f2937", "众"), "four_kind": ("#f472b6", "刻"), "straight_flush": ("#f59e0b", "传"),
}


def planet_art(hand_key, color, mark):
    return frame(planet(50, 50, 22, color, True, mark)
                 + pa("M36 30 q6 -16 14 -6 q8 -10 14 6", "none", 4, color)
                 + sparkle(18, 22, 6) + sparkle(82, 76, 5), "#eef2f7")


# ---------------------------------------------------------------- Boss 插画
def _boss_1():
    return frame(ci(50, 52, 26, WHITE, SW) + ln(50, 52, 50, 34, 3) + ln(50, 52, 62, 58, 3)
                 + ci(50, 52, 3, INK, 0)
                 + rr(70, 20, 22, 26, 2, WHITE, SW) + ln(74, 28, 88, 28, 1.6, GREY)
                 + ln(74, 34, 88, 34, 1.6, GREY) + ln(74, 40, 84, 40, 1.6, GREY)
                 + tx(50, 94, "5分钟", 11, RED), "#fde8e8")


def _boss_2():
    return frame(rr(28, 20, 44, 70, 4, "#b45309", SW) + ci(64, 56, 3, GOLD, 1.8)
                 + tx(50, 50, "C", 26, INK) + pa("M20 20 L20 90", "none", 3, GREY)
                 + tx(50, 14, "提前回寝", 9, INK), "#fff0de")


def _boss_3():
    return frame(pa("M30 100 L32 74 Q34 64 44 62 L56 62 Q66 64 68 74 L70 100Z", PINK, SW)
                 + ci(50, 42, 18, SKIN, SW)
                 + pa("M32 42 Q30 18 50 17 Q70 18 68 42 Q64 26 50 26 Q36 26 32 42Z", "#5b3a29", SW)
                 + ci(44, 43, 2.2, INK, 0) + ci(56, 43, 2.2, INK, 0)
                 + pa("M44 52 Q50 56 56 52", "none", 2.2, RED)
                 + rr(68, 56, 20, 24, 3, "#f59e0b", SW) + tx(78, 72, "W", 13, WHITE)
                 + tx(22, 26, "-$1", 12, RED), "#ffe9f0")


def _boss_4():
    return frame(rr(16, 44, 68, 34, 6, "#cfe8ff", SW) + ln(50, 44, 50, 78, 2, INK)
                 + pa("M26 38 q4 -6 0 -12 M44 36 q4 -6 0 -12 M60 36 q4 -6 0 -12 M76 38 q4 -6 0 -12",
                      "none", 2.2, BLUE)
                 + pa("M24 60 q8 -8 16 0 q-8 8 -16 0Z", SKIN, 2)
                 + pa("M60 60 q8 -8 16 0 q-8 8 -16 0Z", SKIN, 2)
                 + tx(50, 92, "弃牌=0", 11, BLUE), "#e8f3ff")


def _boss_5():
    return frame(rr(18, 28, 64, 40, 5, DARK, SW) + rr(18, 38, 64, 8, 0, GOLD, 0)
                 + tx(50, 60, "花呗", 13, WHITE)
                 + pa("M30 78 L70 78 M40 86 L60 86", "none", 3, RED)
                 + tx(50, 22, "只出1次", 11, RED), "#fde8e8")


def _boss_6():
    return frame(pa("M42 20 L58 20 L60 56 L40 56Z", RED, SW) + rr(38, 54, 24, 30, 3, GOLD, SW)
                 + pa("M40 56 Q50 64 60 56", "none", 2, INK)
                 + pa("M44 34 L56 34", "none", 2, WHITE)
                 + tx(50, 94, "目标×2", 11, RED), "#ffe4e1")


BOSS_ART = {
    "hook": _boss_1, "club": _boss_2, "tooth": _boss_3,
    "water": _boss_4, "needle": _boss_5, "wall": _boss_6,
}


def art_for(kind, key):
    """按类别取 SVG 字符串；没有专属美术时返回 None（由调用方兜底）。"""
    table = {"joker": JOKER_ART, "consumable": CONSUMABLE_ART, "boss": BOSS_ART}.get(kind, {})
    fn = table.get(key)
    return fn() if fn else None
