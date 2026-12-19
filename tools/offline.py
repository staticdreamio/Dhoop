"""Inline the production build and the computed city in a portable HTML file."""
import base64
import json
from areas import AREAS
import mimetypes
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
dist = root / "dist"
assets = dist / "assets"
out = root / "build/Dhoop.html"


def uri(path):
    mime = {".woff2": "font/woff2", ".svg": "image/svg+xml"}.get(path.suffix)
    if not mime:
        mime = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
    return "data:" + mime + ";base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def inline_url(match):
    value = match[1].strip("\"'")
    if value.startswith("data:"):
        return match[0]
    return "url(" + uri(assets / value) + ")"


def inline_js(match):
    body = (dist / match[1]).read_text(encoding="utf8")
    js = body.replace("</script", r"<\/script")
    return '<script type="module">' + js + '</script>'


def inline_css(match):
    css = (dist / match[1]).read_text(encoding="utf8")
    return "<style>" + re.sub(r"url\(([^)]+)\)", inline_url, css) + "</style>"


html = (dist / "index.html").read_text(encoding="utf8")
html = re.sub(r'href="(\./assets/[^"]+\.svg)"',
              lambda m: 'href="' + uri(dist / m[1]) + '"', html)
html, js_count = re.subn(r'<script type="module"[^>]*src="([^"]+)"[^>]*></script>', inline_js, html)
html, css_count = re.subn(r'<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>', inline_css, html)
slot = 'id="city-data"></script>'
if not js_count or not css_count or slot not in html:
    raise RuntimeError("Build layout changed, inspect dist/index.html")
maps = {key: json.loads((dist / (area["asset"] + ".json")).read_bytes())
        for key, area in AREAS.items()}
city = json.dumps(maps, separators=(",", ":")).replace("<", r"\u003c")
html = html.replace(slot, 'id="city-data">' + city + "</script>")
notices = (dist / "NOTICE.txt").read_text(encoding="utf8").replace("</", r"<\/")
html = html.replace("</body>", '<script type="text/plain" id="licences">' + notices + "</script></body>")
out.parent.mkdir(exist_ok=True)
out.write_bytes(html.encode("utf8"))
print(out.name, out.stat().st_size, "bytes")
