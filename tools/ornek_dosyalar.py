"""Deneme için örnek öğrenci listeleri üretir (ornekler/ klasörüne).

  ornek-8A.xlsx : düzgün bir Excel listesi (Okul No, Ad, Soyad)
  ornek-8B.csv  : Türkçe Excel'in kaydettiği gibi ';' ayraçlı, Windows-1254 kodlu CSV.
                  İçinde bilerek hatalı satırlar var (uzun numara, tekrar eden numara,
                  sayı olmayan numara, boş satır).

Çalıştırma (proje klasöründe):  py tools/ornek_dosyalar.py
"""
import os
import zipfile
from xml.sax.saxutils import escape

KLASOR = os.path.join(os.path.dirname(__file__), "..", "ornekler")

SINIF_8A = [
    (58, "Ayşe", "Yılmaz"),
    (112, "Mehmet Ali", "Kaya"),
    (7, "Zeynep", "Demir"),
    (1043, "Emre", "Şahin"),
    (215, "Elif", "Çelik"),
    (330, "Ömer", "Doğan"),
    (19, "İrem", "Aydın"),
    (871, "Burak", "Öztürk"),
    (402, "Gül", "Arslan"),
    (96, "Can", "Koç"),
]


def xlsx_yaz(yol, satirlar):
    strings = []
    def s_idx(s):
        if s not in strings:
            strings.append(s)
        return strings.index(s)

    def sutun(i):
        return "ABCDEFGHIJ"[i]

    rows_xml = []
    for r, satir in enumerate(satirlar, start=1):
        cells = []
        for c, deger in enumerate(satir):
            ref = f"{sutun(c)}{r}"
            if isinstance(deger, (int, float)):
                cells.append(f'<c r="{ref}"><v>{deger}</v></c>')
            else:
                cells.append(f'<c r="{ref}" t="s"><v>{s_idx(deger)}</v></c>')
        rows_xml.append(f'<row r="{r}">{"".join(cells)}</row>')

    sheet = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        f'<sheetData>{"".join(rows_xml)}</sheetData></worksheet>'
    )
    shared = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        f'<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="{len(strings)}" uniqueCount="{len(strings)}">'
        + "".join(f"<si><t>{escape(s)}</t></si>" for s in strings)
        + "</sst>"
    )
    workbook = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        '<sheets><sheet name="8-A" sheetId="1" r:id="rId1"/></sheets></workbook>'
    )
    wb_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>'
        "</Relationships>"
    )
    root_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
        "</Relationships>"
    )
    content_types = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>'
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>'
        "</Types>"
    )
    with zipfile.ZipFile(yol, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", content_types)
        z.writestr("_rels/.rels", root_rels)
        z.writestr("xl/workbook.xml", workbook)
        z.writestr("xl/_rels/workbook.xml.rels", wb_rels)
        z.writestr("xl/worksheets/sheet1.xml", sheet)
        z.writestr("xl/sharedStrings.xml", shared)


def main():
    os.makedirs(KLASOR, exist_ok=True)
    xlsx_yaz(os.path.join(KLASOR, "ornek-8A.xlsx"), [("Okul No", "Ad", "Soyad"), *SINIF_8A])

    csv = "\r\n".join([
        "8-B SINIFI LİSTESİ;;",
        "Okul No;Adı;Soyadı",
        "5;Hüseyin;Güneş",
        "0127;Şeyma;Işık",
        "  64 ;Çağrı;Erdoğan",
        ";;",
        "12345;Uzun;Numara",
        "64;Tekrar;Eden",
        "abc;Harfli;Numara",
        "1500;Nur;Ünal",
        "",
    ])
    with open(os.path.join(KLASOR, "ornek-8B.csv"), "w", encoding="cp1254", newline="") as f:
        f.write(csv)
    print("Örnek dosyalar oluşturuldu:", os.path.abspath(KLASOR))


if __name__ == "__main__":
    main()
