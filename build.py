#!/usr/bin/env python3
"""Bundle vendor/three.min.js + src/*.js into a single self-contained index.html."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
VENDOR = ROOT / "vendor" / "three.min.js"
OUT = ROOT / "index.html"

CSS = """
html,body{margin:0;padding:0;background:#050506;overflow:hidden;height:100%;width:100%;
  touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;
  -webkit-tap-highlight-color:transparent;overscroll-behavior:none;}
#wrap{position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:100%;background:#050506;
  touch-action:none;-webkit-touch-callout:none;overscroll-behavior:none;}
#c,#hud{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;-webkit-touch-callout:none;}
#c{z-index:0;background:#140818;}
#hud{z-index:1;pointer-events:auto;}
""".strip()

three = VENDOR.read_text()
# drop the r160 deprecation console.warn so the playtest console stays clean
# The UMD file is `console.warn(...),function(t,e){...}(this,...)`.
# Keep it an expression so the anonymous function is not parsed as a statement.
three = re.sub(r"^console\.warn\([^)]+\)", "0", three, count=1)

js_parts = [f"/* ==== three.min.js (r160.1, MIT) ==== */\n{three}"]
for path in sorted(SRC.glob("*.js")):
    js_parts.append(f"/* ==== {path.name} ==== */\n" + path.read_text())
js = "\n\n".join(js_parts)
# TKS3: toast-with-a-skull favicon (inline, so file:// and Pages never 404)
FAVICON = (ROOT / "assets" / "favicon.svg.txt").read_text().strip()

html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<title>Mr. Toasty's CyberToaster Kart</title>
<meta name="version" content="v0.6.0">
<link rel="icon" type="image/svg+xml" href="{FAVICON}">
<link rel="alternate icon" href="favicon.ico">
<style>
{CSS}
</style>
</head>
<body>
<div id="wrap">
<canvas id="c" aria-label="Mr. Toasty's CyberToaster Kart"></canvas>
<canvas id="hud" aria-hidden="true"></canvas>
</div>
<script>
{js}
</script>
</body>
</html>
"""
OUT.write_text(html)
print(f"wrote {OUT} ({OUT.stat().st_size:,} bytes, {len(js_parts)} modules)")
