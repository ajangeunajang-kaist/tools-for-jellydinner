# Renders the 1200x630 OG image from the key illustration (scripts/og-source.webp).
# Run: python3 scripts/og-image.py  (needs Pillow; writes src/app/opengraph-image.jpg and twitter-image.jpg)
import shutil
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent.parent
W, H = 1200, 630
src = Image.open(root / "scripts/og-source.webp").convert("RGB")
s = max(W / src.width, H / src.height)
src = src.resize((round(src.width * s), round(src.height * s)), Image.LANCZOS)
ox, oy = (src.width - W) // 2, (src.height - H) // 2
out = root / "src/app/opengraph-image.jpg"
src.crop((ox, oy, ox + W, oy + H)).save(out, quality=88, optimize=True, progressive=True)
shutil.copy(out, root / "src/app/twitter-image.jpg")
