# -*- coding: utf-8 -*-
"""生成 4 个预置头像 PNG（纯脚本绘制，无第三方依赖）"""
import math, zlib, struct, os

SIZE = 320
SS = 3           # 每个像素 3x3 超采样
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'avatars')


def in_poly(px, py, pts):
    inside = False
    j = len(pts) - 1
    for i in range(len(pts)):
        xi, yi = pts[i]
        xj, yj = pts[j]
        if ((yi > py) != (yj > py)) and (px < (xj - xi) * (py - yi) / (yj - yi + 1e-12) + xi):
            inside = not inside
        j = i
    return inside


def shape_spade(x, y):
    if in_poly(x, y, [(0, -0.62), (-0.36, 0.10), (0.36, 0.10)]):
        return True
    if (x + 0.21) ** 2 + (y - 0.03) ** 2 <= 0.27 ** 2: return True
    if (x - 0.21) ** 2 + (y - 0.03) ** 2 <= 0.27 ** 2: return True
    if in_poly(x, y, [(-0.05, 0.18), (0.05, 0.18), (0.16, 0.60), (-0.16, 0.60)]):
        return True
    return False


def shape_heart(x, y):
    if (x + 0.21) ** 2 + (y + 0.16) ** 2 <= 0.29 ** 2: return True
    if (x - 0.21) ** 2 + (y + 0.16) ** 2 <= 0.29 ** 2: return True
    return in_poly(x, y, [(-0.49, -0.14), (0.49, -0.14), (0, 0.62)])


def shape_diamond(x, y):
    return in_poly(x, y, [(0, -0.62), (0.44, 0.0), (0, 0.62), (-0.44, 0.0)])


def shape_club(x, y):
    if x * x + (y + 0.30) ** 2 <= 0.26 ** 2: return True
    if (x + 0.31) ** 2 + (y - 0.12) ** 2 <= 0.26 ** 2: return True
    if (x - 0.31) ** 2 + (y - 0.12) ** 2 <= 0.26 ** 2: return True
    if in_poly(x, y, [(-0.05, 0.20), (0.05, 0.20), (0.15, 0.60), (-0.15, 0.60)]):
        return True
    return False


def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def build(shape, suit_rgb, filename):
    buf = bytearray()
    for py in range(SIZE):
        buf.append(0)  # filter type 0
        for px in range(SIZE):
            r_sum = g_sum = b_sum = a_sum = 0
            for sy in range(SS):
                for sx in range(SS):
                    x = (px + (sx + 0.5) / SS) / SIZE * 2 - 1
                    y = (py + (sy + 0.5) / SS) / SIZE * 2 - 1
                    rad = math.sqrt(x * x + y * y)
                    if rad > 0.985:
                        continue
                    # 径向渐变底：左上偏亮
                    t = max(0.0, min(1.0, (x * 0.28 + y * 0.62 + 1) / 2))
                    base = lerp((36, 62, 46), (10, 24, 18), t)
                    # 顶部柔光
                    glow = max(0.0, 1 - math.sqrt((x + 0.12) ** 2 + (y + 0.62) ** 2) / 1.15)
                    if glow > 0:
                        base = lerp(base, (52, 84, 62), glow * 0.55)
                    # 金色描边
                    if rad > 0.90:
                        k = (rad - 0.90) / 0.085
                        base = lerp(base, (217, 184, 92), min(1.0, k) * 0.55)
                    # 花色
                    gx, gy = x / 0.56, y / 0.56
                    if shape(gx, gy):
                        base = lerp(base, suit_rgb, 0.92)
                    r_sum += base[0]; g_sum += base[1]; b_sum += base[2]; a_sum += 255
            n = SS * SS
            if a_sum == 0:
                buf += b'\x00\x00\x00\x00'
            else:
                alpha = a_sum // n
                k = a_sum / 255.0
                buf += bytes((int(r_sum / k), int(g_sum / k), int(b_sum / k), alpha))

    def chunk(tag, data):
        c = struct.pack('>I', len(data)) + tag + data
        return c + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)

    png = b'\x89PNG\r\n\x1a\n'
    png += chunk(b'IHDR', struct.pack('>IIBBBBB', SIZE, SIZE, 8, 6, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(bytes(buf), 9))
    png += chunk(b'IEND', b'')
    path = os.path.join(OUT, filename)
    with open(path, 'wb') as f:
        f.write(png)
    print('wrote', path, len(png), 'bytes')


if __name__ == '__main__':
    if not os.path.isdir(OUT):
        os.makedirs(OUT)
    build(shape_spade,   (217, 184, 92), 'suit-spade.png')
    build(shape_heart,   (239, 68, 68),  'suit-heart.png')
    build(shape_diamond, (59, 130, 246), 'suit-diamond.png')
    build(shape_club,    (16, 185, 129), 'suit-club.png')
