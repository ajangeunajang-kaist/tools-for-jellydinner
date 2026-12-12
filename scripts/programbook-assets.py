"""Build the program book's fixed assets from the InDesign print PDF.

    python scripts/programbook-assets.py "젤리디너 프로그램북_인쇄용.pdf"

Writes to public/programbook/:
  base-print.pdf   pages 2–20 as vectors, original image quality (page 1 = cover is built in the browser,
                   the Coming Next poster on page 20 is removed — the editor draws it on top)
  base-web.pdf     same, images downsampled to 150dpi
  pNN.jpg          preview images of pages 2–20 (trim box only)
                   (page 19's credits text and heading rules are removed — the editor draws them)
  coming-next.jpg  the default Coming Next poster
And public/landing/programbook.jpg (home page card).
"""

import json
from io import BytesIO
import sys
from pathlib import Path

import pymupdf
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "programbook"
NEXT_XREF = 179  # the Coming Next poster image on the last page
PREVIEW_W = 1050  # px per page (design width 700 × 1.5)


def main(src: str):
    OUT.mkdir(parents=True, exist_ok=True)
    doc = pymupdf.open(src)
    assert doc.page_count == 20, doc.page_count
    last = doc[19]

    # default Coming Next poster + where it sits (PDF user space, origin bottom-left)
    info = next(i for i in last.get_image_info(xrefs=True) if i["xref"] == NEXT_XREF)
    (OUT / "coming-next.jpg").write_bytes(doc.extract_image(NEXT_XREF)["image"])
    x0, y0, x1, y1 = info["bbox"]
    mh = last.mediabox.height
    t = last.trimbox
    geo = {
        "media": [last.mediabox.width, mh],
        "trim": [t.x0, mh - t.y1, t.width, t.height],
        "nextSlot": [x0, mh - y1, x1 - x0, y1 - y0],
    }
    (OUT / "geometry.json").write_text(json.dumps({k: [round(v, 3) for v in vs] for k, vs in geo.items()}, indent=2) + "\n")

    last.delete_image(NEXT_XREF)
    strip_credits(doc[18])
    doc.delete_page(0)  # cover
    doc.save(OUT / "base-print.pdf", garbage=4, deflate=True)

    # previews
    for i, page in enumerate(doc):
        page.set_cropbox(page.trimbox)
        pix = page.get_pixmap(matrix=pymupdf.Matrix(PREVIEW_W / page.rect.width, PREVIEW_W / page.rect.width), colorspace=pymupdf.csRGB)
        img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
        img.save(OUT / f"p{i + 2:02d}.jpg", quality=82, optimize=True, progressive=True)
        if i + 2 == 10:
            left = img
        if i + 2 == 11:
            spread = Image.new("RGB", (left.width * 2, left.height))
            spread.paste(left, (0, 0))
            spread.paste(img, (left.width, 0))
            h = spread.height
            w = h * 3 // 4
            card = spread.crop(((spread.width - w) // 2, 0, (spread.width + w) // 2, h)).resize((900, 1200), Image.LANCZOS)
            card.save(ROOT / "public" / "landing" / "programbook.jpg", quality=85, optimize=True, progressive=True)

    web = pymupdf.open(OUT / "base-print.pdf")
    downsample(web, dpi=150)
    web.save(OUT / "base-web.pdf", garbage=4, deflate=True)


# Page 19 credits: the editor draws this text (and the rules under the column headings) itself.
CREDITS_TEXT = pymupdf.Rect(70, 84, 463, 646)  # inside the white box, above the page number
CREDITS_RULES = [pymupdf.Rect(80, 106, 262, 109.5), pymupdf.Rect(270, 106, 452, 109.5), pymupdf.Rect(270, 506, 452, 509.5)]


def strip_credits(page: pymupdf.Page):
    for r in CREDITS_RULES:
        page.add_redact_annot(r, fill=False)
    page.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_NONE, graphics=pymupdf.PDF_REDACT_LINE_ART_REMOVE_IF_COVERED, text=pymupdf.PDF_REDACT_TEXT_NONE)
    page.add_redact_annot(CREDITS_TEXT, fill=False)
    page.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_NONE, graphics=pymupdf.PDF_REDACT_LINE_ART_NONE, text=pymupdf.PDF_REDACT_TEXT_REMOVE)
    left = [b for b in page.get_text("words") if CREDITS_TEXT.contains(pymupdf.Rect(b[:4]))]
    assert not left, left


def downsample(doc: pymupdf.Document, dpi: int):
    """Re-encode every image above `dpi` (as placed) as an RGB JPEG at `dpi`. Images with a soft mask stay."""
    done = set()
    for page in doc:
        for im in page.get_images(full=True):
            xref, smask = im[0], im[1]
            if xref in done or smask:
                continue
            done.add(xref)
            rects = page.get_image_rects(xref)
            if not rects:
                continue
            placed_in = max(max(r.width, r.height) for r in rects) / 72
            pix = pymupdf.Pixmap(doc, xref)
            have = max(pix.width, pix.height) / placed_in
            if have < dpi * 1.15:
                continue
            if pix.alpha:
                continue
            if pix.colorspace and pix.colorspace.n != 3:
                pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
            img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
            k = dpi / have
            img = img.resize((max(1, round(img.width * k)), max(1, round(img.height * k))), Image.LANCZOS)

            buf = BytesIO()
            img.save(buf, "JPEG", quality=82, optimize=True)
            page.replace_image(xref, stream=buf.getvalue())


if __name__ == "__main__":
    main(sys.argv[1])
