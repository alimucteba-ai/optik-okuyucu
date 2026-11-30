"""Uygulama ikonlarını (PNG) üretir. Ek kütüphane gerektirmez.

Çalıştırma (proje klasöründe):  py tools/make_icons.py
"""
import os
import struct
import zlib

GREEN = (31, 111, 92)
WHITE = (255, 255, 255)
DARK = (29, 36, 32)
GRAY = (170, 178, 174)


def png(path, w, h, pixel):
    raw = bytearray()
    for y in range(h):
        raw.append(0)
        for x in range(w):
            raw.extend(pixel(x, y))
    def chunk(tag, data):
        c = struct.pack(">I", len(data)) + tag + data
        return c + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
    data = b"\x89PNG\r\n\x1a\n"
    data += chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
    data += chunk(b"IDAT", zlib.compress(bytes(raw), 9))
    data += chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(data)


def icon(size, maskable):
    # İçerik alanı: maskable ikonlarda kenarlardan %20 boşluk bırakılır.
    pad = 0.2 if maskable else 0.12
    corner = 0 if maskable else 0.22 * size

    def in_round_rect(x, y, x0, y0, x1, y1, r):
        if x < x0 or x > x1 or y < y0 or y > y1:
            return False
        cx = min(max(x, x0 + r), x1 - r)
        cy = min(max(y, y0 + r), y1 - r)
        return (x - cx) ** 2 + (y - cy) ** 2 <= r * r

    # Kağıt
    sx0, sx1 = size * (pad + 0.08), size * (1 - pad - 0.08)
    sy0, sy1 = size * pad, size * (1 - pad)
    # Baloncuklar: 4 satır x 4 sütun, her satırda bir dolu
    cols, rows = 4, 4
    filled = {0: 1, 1: 3, 2: 0, 3: 2}
    bw = (sx1 - sx0)
    bh = (sy1 - sy0)
    rad = bw * 0.085

    def pixel(x, y):
        px, py = x + 0.5, y + 0.5
        if not in_round_rect(px, py, 0, 0, size, size, corner):
            return (0, 0, 0, 0)
        if in_round_rect(px, py, sx0, sy0, sx1, sy1, size * 0.04):
            for r in range(rows):
                cy = sy0 + bh * (0.2 + r * 0.2)
                for c in range(cols):
                    cx = sx0 + bw * (0.2 + c * 0.2)
                    d = ((px - cx) ** 2 + (py - cy) ** 2) ** 0.5
                    if filled[r] == c and d <= rad:
                        return (*DARK, 255)
                    if filled[r] != c and rad - size * 0.012 <= d <= rad:
                        return (*GRAY, 255)
            return (*WHITE, 255)
        return (*GREEN, 255)

    return pixel


def main():
    out = os.path.join(os.path.dirname(__file__), "..", "icons")
    os.makedirs(out, exist_ok=True)
    png(os.path.join(out, "icon-192.png"), 192, 192, icon(192, False))
    png(os.path.join(out, "icon-512.png"), 512, 512, icon(512, False))
    png(os.path.join(out, "icon-maskable-512.png"), 512, 512, icon(512, True))
    print("İkonlar oluşturuldu:", os.path.abspath(out))


if __name__ == "__main__":
    main()
