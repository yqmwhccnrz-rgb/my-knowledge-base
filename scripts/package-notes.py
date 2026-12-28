"""为 Chromium 打印稿添加章节页眉、纸质目录页码和电子书签。"""

import json
import re
import sys
import zipfile
from io import BytesIO
from pathlib import Path
from urllib.parse import unquote

import pypdfium2 as pdf
from lxml import html
from pypdf import PdfReader, PdfWriter
from pypdf.generic import (
    DecodedStreamObject,
    DictionaryObject,
    Fit,
    NameObject,
    TextStringObject,
)
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

pdfmetrics.registerFont(TTFont("CJK", sys.argv[2]))
o = Path(sys.argv[1])
dest = o / "课程笔记"
dest.mkdir(exist_ok=True)
names = []
for sub in json.load(open("docs/public/data/subjects.json")):
    if not sub["questionKey"]:
        continue
    k = Path(sub["notePath"]).stem
    f = o / (k + "Notes.pdf")
    new = dest / (sub["name"].replace("/", "、") + ".pdf")
    names.append(new)
    r = PdfReader(f)
    w = PdfWriter(clone_from=r)
    ids = {unquote(str(key)[1:]): v for key, v in r.named_destinations.items()}
    doc = html.parse("docs/.vitepress/dist/notes/" + k + ".html")
    parent = None
    for h in doc.xpath("//main//h2|//main//h3"):
        key = h.get("id")
        if key not in ids:
            continue
        v = ids[key]
        name = h.text_content().replace("\u200b", "").strip()
        ismain = h.tag == "h2"
        item = w.add_outline_item(
            name,
            r.get_destination_page_number(v),
            parent=None if ismain else parent,
            fit=Fit.fit_horizontally(float(v.top) + 10),
            is_open=False,
        )
        if ismain:
            parent = item
    # 章节起始页以浏览器实际分页后的 PDF 锚点为准。
    pages = {}
    toc = {}
    for h in doc.xpath("//main//h2"):
        if h.get("id") not in ids:
            continue
        target = ids[h.get("id")]
        num = r.get_destination_page_number(target)
        title = h.text_content().replace("\u200b", "").strip()
        pages.setdefault(num, []).append((float(target.top), title))
        if re.match(r"第\s*\d+\s*章", title):
            toc[h.get("id")] = num + 1
    buf = BytesIO()
    c = Canvas(buf, pagesize=(595, 842))
    prev = ""
    seen = set()
    for n, page in enumerate(r.pages):
        right = (210 - (19 if n % 2 else 14)) * 72 / 25.4
        c.setFillGray(0.27)
        labels = pages.get(n, [])
        if labels and labels[0][0] > 730:
            prev = labels[0][1]
        if n and prev:
            c.setFont("CJK", 8.5)
            c.drawRightString(right, 816, prev if len(prev) <= 23 else prev[:22] + "…")
        if labels:
            prev = labels[-1][1]
        for ref in page.get("/Annots", []):
            a = ref.get_object()
            key = unquote(str(a.get("/Dest"))[1:])
            if key not in toc or key in seen or n + 1 > min(toc.values()):
                continue
            x, y, x1, y1 = map(float, a["/Rect"])
            if x > 135:
                continue
            seen.add(key)
            c.setFont("CJK", 8)
            c.drawRightString(right + 22, (y + y1) / 2 - 3, "第" + str(toc[key]) + "页")
        c.showPage()
    c.save()
    layer = PdfReader(buf)
    # 给叠加层字体分配独立名称，保留正文已有的字体和可选中文本。
    for i, page in enumerate(w.pages):
        over = layer.pages[i]
        fonts = (
            page["/Resources"]
            .setdefault(NameObject("/Font"), DictionaryObject())
            .get_object()
        )
        overlay = over.get_contents().get_data()
        for key, font in over["/Resources"]["/Font"].items():
            newkey = NameObject("/KB" + key[1:])
            fonts[newkey] = font.clone(w)
            overlay = overlay.replace(key.encode() + b" ", newkey.encode() + b" ")
        stream = DecodedStreamObject()
        stream.set_data(b"q\n" + page.get_contents().get_data() + b"\nQ\n" + overlay)
        page.replace_contents(stream.flate_encode())
    assert seen == set(toc), (k, "缺少目录页码", set(toc) - seen)
    # 短目标名可避免部分阅读器截断中文锚点，链接与目标必须同步替换。
    mapping = {
        key: NameObject("/d" + str(i)) for i, key in enumerate(w.root_object["/Dests"])
    }
    for page in w.pages:
        for ref in page.get("/Annots", []):
            a = ref.get_object()
            if a.get("/Dest") in mapping:
                a[NameObject("/Dest")] = mapping[a["/Dest"]]
            if "/URI" in a.get("/A", {}):
                act = a["/A"]
                act[NameObject("/URI")] = TextStringObject(
                    re.sub(
                        r"^http://127\.0\.0\.1:\d+",
                        "https://my-knowledge-base-e0h.pages.dev",
                        act["/URI"],
                    )
                )
    w.root_object[NameObject("/Dests")] = DictionaryObject(
        {mapping[key]: v for key, v in w.root_object["/Dests"].items()}
    )
    w.write(new)
    verify = PdfReader(new)
    assert (
        len(verify.pages) == len(r.pages)
        and verify.outline
        and len(verify.named_destinations) == len(ids)
    ), k
    with pdf.PdfDocument(str(new)) as document:
        for i, page in enumerate(document):
            assert (
                abs(page.get_width() - 595) < 2 and abs(page.get_height() - 842) < 2
            ), (k, i + 1, "不是 A4")
            text = page.get_textpage()
            assert f"{i + 1} / {len(document)}" in text.get_text_bounded(), (
                k,
                i + 1,
                "缺少页码",
            )
            assert text.get_text_bounded(
                0, 47, page.get_width(), page.get_height() - 43
            ).strip(), (k, i + 1, "空白页")
            for j in range(text.count_rects()):
                left, _, right, _ = text.get_rect(j)
                assert left >= 18 and right <= page.get_width() - 14, (
                    k,
                    i + 1,
                    "文字超出页边界",
                )
            text.close()
            page.close()
    print(k, len(r.pages), len(verify.outline), flush=True)
with zipfile.ZipFile(
    o / f"{len(names)}门课程笔记.zip", "w", compression=zipfile.ZIP_DEFLATED
) as z:
    for f in names:
        z.write(f, f.name)
