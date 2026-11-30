"""El yazısı rakam tanıyıcıyı eğitir ve js/rakam-model.js dosyasını yazar.

Kullanım:
  1) Uygulamayı yerelde açıp tools/rakam-uret.html sayfasıyla eğitim verisi üretin (rakamlar.bin).
  2) py tools/rakam_egit.py rakamlar.bin [test.bin]
Yalnızca numpy gerekir. Ağ: 784 → 256 → 128 → 10 (ReLU), ağırlıklar 8 bite sıkıştırılır (~250 KB).
"""
import base64, json, sys, os
import numpy as np

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def yukle(yol):
    v = np.fromfile(yol, dtype=np.uint8).reshape(-1, 785)
    return v[:, 1:].astype(np.float32) / 255.0, v[:, 0].astype(np.int64)


def kaydir(X, rng):
    """±2 piksel rastgele kaydırma + seyrek piksel gürültüsü (her devirde yeniden)."""
    n = len(X)
    G = X.reshape(n, 28, 28)
    out = np.zeros_like(G)
    dx = rng.integers(-2, 3, n); dy = rng.integers(-2, 3, n)
    for sx in range(-2, 3):
        for sy in range(-2, 3):
            m = (dx == sx) & (dy == sy)
            if m.any():
                out[m] = np.roll(np.roll(G[m], sy, axis=1), sx, axis=2)
    out = out.reshape(n, 784)
    gurultu = (rng.random(out.shape) < 0.004).astype(np.float32)
    return np.clip(out + gurultu, 0, 1)


def egit(X, Y, katman=(784, 256, 128, 10), devir=18, parti=128, oran=1e-3, tohum=1):
    rng = np.random.default_rng(tohum)
    W = [rng.normal(0, np.sqrt(2 / a), (a, b)).astype(np.float32) for a, b in zip(katman[:-1], katman[1:])]
    B = [np.zeros(b, np.float32) for b in katman[1:]]
    mW = [np.zeros_like(w) for w in W]; vW = [np.zeros_like(w) for w in W]
    mB = [np.zeros_like(b) for b in B]; vB = [np.zeros_like(b) for b in B]
    adim = 0
    for d in range(devir):
        Xa = kaydir(X, rng)
        sira = rng.permutation(len(X))
        lr = oran * (0.5 * (1 + np.cos(np.pi * d / devir)))
        kayip = 0
        for i in range(0, len(sira), parti):
            idx = sira[i:i + parti]
            a = [Xa[idx]]
            for k in range(len(W)):
                z = a[-1] @ W[k] + B[k]
                if k < len(W) - 1:
                    z = np.maximum(z, 0)
                    # bırakma (dropout)
                    z *= (rng.random(z.shape) > 0.2) / 0.8
                a.append(z)
            z = a[-1]
            z = z - z.max(1, keepdims=True)
            p = np.exp(z); p /= p.sum(1, keepdims=True)
            kayip += -np.log(p[np.arange(len(idx)), Y[idx]] + 1e-9).sum()
            g = p; g[np.arange(len(idx)), Y[idx]] -= 1; g /= len(idx)
            adim += 1
            for k in range(len(W) - 1, -1, -1):
                gW = a[k].T @ g + 1e-5 * W[k]; gB = g.sum(0)
                if k > 0:
                    g = (g @ W[k].T) * (a[k] > 0)
                for P, G, m, v in ((W, gW, mW, vW), (B, gB, mB, vB)):
                    m[k] = 0.9 * m[k] + 0.1 * G
                    v[k] = 0.999 * v[k] + 0.001 * G * G
                    mh = m[k] / (1 - 0.9 ** adim); vh = v[k] / (1 - 0.999 ** adim)
                    P[k] -= lr * mh / (np.sqrt(vh) + 1e-8)
        print(f'devir {d + 1}/{devir} kayıp {kayip / len(X):.4f}', flush=True)
    return W, B


def tahmin(W, B, X):
    a = X
    for k in range(len(W)):
        a = a @ W[k] + B[k]
        if k < len(W) - 1:
            a = np.maximum(a, 0)
    return a.argmax(1)


def nicemle(W, B):
    """Her çıkış nöronu için ayrı ölçekle 8 bit tamsayıya çevirir (JS tarafı aynısını çözer)."""
    katmanlar = []
    Wq, Bq = [], []
    for w, b in zip(W, B):
        wt = w.T  # [cikis][giris]
        olcek = np.abs(wt).max(1) / 127 + 1e-12
        q = np.clip(np.round(wt / olcek[:, None]), -127, 127).astype(np.int8)
        katmanlar.append({
            'giris': int(w.shape[0]), 'cikis': int(w.shape[1]),
            'W': base64.b64encode(q.tobytes()).decode(),
            'olcek': [float(f'{x:.6g}') for x in olcek],
            'b': [float(f'{x:.6g}') for x in b],
        })
        Wq.append((q.astype(np.float32) * olcek[:, None]).T); Bq.append(b)
    return katmanlar, Wq, Bq


def main():
    X, Y = yukle(sys.argv[1])
    print('örnek', len(X))
    rng = np.random.default_rng(0)
    sira = rng.permutation(len(X))
    ayir = len(X) // 20
    Xd, Yd = X[sira[:ayir]], Y[sira[:ayir]]
    Xe, Ye = X[sira[ayir:]], Y[sira[ayir:]]
    W, B = egit(Xe, Ye)
    print('doğrulama doğruluğu', (tahmin(W, B, Xd) == Yd).mean())
    katmanlar, Wq, Bq = nicemle(W, B)
    print('8 bit doğrulama doğruluğu', (tahmin(Wq, Bq, Xd) == Yd).mean())
    if len(sys.argv) > 2:
        Xt, Yt = yukle(sys.argv[2])
        tp = tahmin(Wq, Bq, Xt)
        print('gerçek test doğruluğu', (tp == Yt).mean(), list(zip(Yt.tolist(), tp.tolist())))
    hedef = os.path.join(KOK, 'js', 'rakam-model.js')
    with open(hedef, 'w', encoding='utf-8') as f:
        f.write('// Otomatik üretildi: tools/rakam_egit.py (el yazısı rakam tanıyıcı ağırlıkları). Elle düzenlemeyin.\n')
        f.write('export const MODEL = ' + json.dumps({'katmanlar': katmanlar}, separators=(',', ':')) + ';\n')
    print('yazıldı', hedef, os.path.getsize(hedef), 'bayt')


if __name__ == '__main__':
    main()
