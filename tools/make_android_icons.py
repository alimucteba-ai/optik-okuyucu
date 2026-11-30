"""Android uygulamasının başlatıcı ikonlarını (mipmap PNG) üretir. Ek kütüphane gerektirmez.

Web ikonlarıyla aynı çizimi kullanır (yeşil zemin, beyaz kâğıt, baloncuklar).
Çalıştırma (proje klasöründe):  py tools/make_android_icons.py
"""
import os

from make_icons import png, GREEN, WHITE, DARK, GRAY

RES = os.path.join(os.path.dirname(__file__), "..", "android", "app", "src", "main", "res")

# yoğunluk → (eski tip ikon boyutu, uyarlanabilir ikon ön katman boyutu)
YOGUNLUKLAR = {
    "mdpi": (48, 108),
    "hdpi": (72, 162),
    "xhdpi": (96, 216),
    "xxhdpi": (144, 324),
    "xxxhdpi": (192, 432),
}


def cizim(size, pad, zemin, yuvarlak):
    """pad: kâğıdın kenarlardan boşluğu (oran). zemin: False ise arka plan saydam."""
    def in_round_rect(x, y, x0, y0, x1, y1, r):
        if x < x0 or x > x1 or y < y0 or y > y1:
            return False
        cx = min(max(x, x0 + r), x1 - r)
        cy = min(max(y, y0 + r), y1 - r)
        return (x - cx) ** 2 + (y - cy) ** 2 <= r * r

    sx0, sx1 = size * (pad + 0.08), size * (1 - pad - 0.08)
    sy0, sy1 = size * pad, size * (1 - pad)
    filled = {0: 1, 1: 3, 2: 0, 3: 2}
    bw, bh = sx1 - sx0, sy1 - sy0
    rad = bw * 0.085
    halka = max(1.0, rad * 0.22)

    def pixel(x, y):
        px, py = x + 0.5, y + 0.5
        if yuvarlak:
            if (px - size / 2) ** 2 + (py - size / 2) ** 2 > (size / 2) ** 2:
                return (0, 0, 0, 0)
        elif zemin and not in_round_rect(px, py, 0, 0, size, size, 0.22 * size):
            return (0, 0, 0, 0)
        if in_round_rect(px, py, sx0, sy0, sx1, sy1, size * 0.03):
            for r in range(4):
                cy = sy0 + bh * (0.2 + r * 0.2)
                for c in range(4):
                    cx = sx0 + bw * (0.2 + c * 0.2)
                    d = ((px - cx) ** 2 + (py - cy) ** 2) ** 0.5
                    if filled[r] == c and d <= rad:
                        return (*DARK, 255)
                    if filled[r] != c and rad - halka <= d <= rad:
                        return (*GRAY, 255)
            return (*WHITE, 255)
        return (*GREEN, 255) if zemin else (0, 0, 0, 0)

    return pixel


def main():
    for ad, (eski, on) in YOGUNLUKLAR.items():
        klasor = os.path.join(RES, f"mipmap-{ad}")
        os.makedirs(klasor, exist_ok=True)
        # Android 7 ve öncesi: hazır ikon (köşeleri yuvarlatılmış kare ve daire)
        png(os.path.join(klasor, "ic_launcher.png"), eski, eski, cizim(eski, 0.14, True, False))
        png(os.path.join(klasor, "ic_launcher_round.png"), eski, eski, cizim(eski, 0.2, True, True))
        # Android 8+: uyarlanabilir ikonun ön katmanı (zemin rengi themes.xml'de). Kâğıt güvenli alanın içinde.
        png(os.path.join(klasor, "ic_launcher_foreground.png"), on, on, cizim(on, 0.26, False, False))
    print("Android ikonları oluşturuldu:", os.path.abspath(RES))


if __name__ == "__main__":
    main()
