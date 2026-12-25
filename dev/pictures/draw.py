#!/usr/bin/env python3
"""Draws the icon, cover and pictures in assets/ from real exchanges (exchanges.json: replies of dev/model-runs.mjs sessions, with no plugin loaded).
Needs Google Chrome and Pillow:  python3 dev/pictures/draw.py"""
import html, json, os, re, subprocess, sys, tempfile
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "..", "..", "assets")
CHROME = os.environ.get("CHROME", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")
# Three sessions, each with its turns: cover, rewrite and run.
SAID = json.load(open(os.path.join(HERE, "exchanges.json")))
HEAD, TAIL = "Prompt rewrite for review, not sent yet:", "Reply ++ to send it as written, or type your own prompt."

CSS = """
*{box-sizing:border-box;margin:0}
body{background:#dfe9ef;color:#15222c;font-family:'Avenir Next','Segoe UI',sans-serif;overflow:hidden}
.page{height:100vh;display:grid;align-content:center}
.mono{font-family:Menlo,Consolas,monospace}
.pp{position:relative;color:#c9252b;font-weight:700;white-space:nowrap}
.ring{position:absolute;left:-28%;top:-28%;width:156%;height:156%;overflow:visible}
.ring path{fill:none;stroke:#c9252b;stroke-width:3;stroke-linecap:round;vector-effect:non-scaling-stroke}
.you{background:#15222c;color:#eef4f7;border-radius:14px}
.you .pp{color:#ff8a80}
.reply{background:#fbfdfe;border-radius:14px;box-shadow:0 1px 0 #a9c8dc,0 18px 40px -24px #15222c66}
.notes{color:#527083}
.new{border-left:4px solid #c9252b}
.who{color:#527083;font-weight:600}
"""
RING = '<svg class="ring" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M70 6C38-4 4 16 5 52c1 34 30 46 55 42 26-4 38-24 35-48C92 20 66 4 34 9"/></svg>'


def esc(text):
    text = html.escape(text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", text)
    return re.sub(r"`([^`]+)`", r'<span class="mono" style="font-size:.9em">\1</span>', text)


def mark(text, ring=False):
    """The marker at the end of a prompt, in red."""
    return re.sub(r"\+\+$", '<span class="pp">++%s</span>' % (RING if ring else ""), html.escape(text))


def parts(reply):
    notes, rest = reply.split(HEAD)
    return notes.strip(), rest.replace(TAIL, "").strip()


def shoot(name, body, width, height, form="JPEG", scale=1):
    with tempfile.TemporaryDirectory() as tmp:
        page, shot = os.path.join(tmp, "p.html"), os.path.join(tmp, "p.png")
        open(page, "w").write("<!doctype html><meta charset=utf-8><style>%s</style>%s" % (CSS, body))
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=%s" % scale,
                        "--user-data-dir=" + tmp + "/c", "--window-size=%d,%d" % (width, height), "--screenshot=" + shot, "file://" + page],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60)
        image = Image.open(shot).convert("RGB")
        image.save(os.path.join(ASSETS, name), form, **({"quality": 90} if form == "JPEG" else {"optimize": True}))
        print(name, image.size, os.path.getsize(os.path.join(ASSETS, name)) // 1024, "KB")


def reply_card(reply, size, notes=True):
    before, new = parts(reply)
    lines = "".join("<div>%s</div>" % esc(line) for line in before.split("\n")) if notes else ""
    return """<div class="reply" style="padding:32px 36px;font-size:%dpx;line-height:1.5">
      <div class="notes" style="font-size:.86em;margin-bottom:%dpx">%s</div><div style="font-weight:600">%s</div>
      <div class="new" style="margin:16px 0;padding:2px 0 2px 22px">%s</div><div>%s</div></div>""" % (
        size, 20 if notes else 0, lines, HEAD, esc(new), html.escape(TAIL).replace("++", '<span class="pp">++</span>'))


def you(text, size):
    return '<div style="display:flex;justify-content:flex-end"><div class="you" style="padding:18px 26px;font-size:%dpx;max-width:80%%">%s</div></div>' % (size, mark(text))


first = SAID["cover"]["turns"][0]
shoot("cover.jpg", """<div class="page" style="padding:0 110px">
  <div class="mono" style="font-size:58px;line-height:1.42;letter-spacing:-.025em">%s</div>
  <div class="new" style="margin:70px 0 0;padding:4px 0 4px 38px;font-size:41px;line-height:1.46;color:#2b3f4d">%s</div></div>"""
      % (mark(first["prompt"], ring=True), esc(parts(first["reply"])[1])), 1600, 1000)

first = SAID["rewrite"]["turns"][0]
shoot("rewrite.jpg", """<div class="page" style="padding:0 110px;gap:26px">%s%s</div>"""
      % (you(first["prompt"], 25), reply_card(first["reply"], 22)), 1600, 1000)

ask, go = SAID["run"]["turns"]
shoot("run.jpg", """<div class="page" style="padding:0 110px;gap:18px">%s%s%s
  <div class="reply" style="padding:22px 36px;font-size:18px;line-height:1.45;white-space:pre-wrap">%s</div></div>"""
      % (you(ask["prompt"], 20), reply_card(ask["reply"], 17), you("++", 24), esc(go["reply"])), 1600, 1000)

shoot("icon.png", """<body style="background:#15222c"><svg style="display:block" width="256" height="256" viewBox="0 0 256 256" fill="none" stroke-linecap="round">
  <path d="M56 104v48M32 128h48" stroke="#a9c8dc" stroke-width="16"/>
  <path d="M172 76v104M120 128h104" stroke="#ff5a50" stroke-width="28"/></svg>""", 256, 256, "PNG")
