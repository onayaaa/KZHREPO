"""Stamp a content hash as the asset version.

Why: `?v=` in the HTML and `ASSET_V` in app.js used to be bumped by hand every
time css/js changed. Forgetting one is a cache-mismatch bug that only shows up
in a browser with a warm cache.

    python tools/stamp_version.py            # rewrite if the hash changed
    python tools/stamp_version.py --check    # exit 1 when out of date

The hash covers the hand-written assets only. Data files keep `max-age=300`,
so they do not need to participate.
"""
import hashlib
import io
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, "site")
JS = os.path.join(SITE, "assets", "js")
CSS = os.path.join(SITE, "assets", "css")

# app.js carries the version itself; strip that line before hashing it.
HASHED_FILES = [
    os.path.join(CSS, "site.css"),
    os.path.join(JS, "i18n.js"),
    os.path.join(JS, "icons.js"),
    os.path.join(JS, "charts.js"),
    os.path.join(JS, "poster.js"),
    os.path.join(JS, "app.js"),
]
VERSION_LINE = re.compile(r'var ASSET_V = "[^"]*";')


def compute_hash():
    h = hashlib.sha1()
    for path in HASHED_FILES:
        if not os.path.exists(path):
            continue
        with open(path, "rb") as fh:
            data = fh.read()
        if path == os.path.join(JS, "app.js"):
            data = VERSION_LINE.sub("var ASSET_V = \"X\";", data.decode("utf-8")).encode("utf-8")
        h.update(os.path.basename(path).encode("utf-8"))
        h.update(data)
    return h.hexdigest()[:8]


def html_files():
    yield os.path.join(SITE, "index.html")
    yield os.path.join(SITE, "404.html")
    for name in os.listdir(SITE):
        candidate = os.path.join(SITE, name, "index.html")
        if os.path.isdir(os.path.join(SITE, name)) and os.path.exists(candidate):
            yield candidate


def read(path):
    return io.open(path, encoding="utf-8").read()


def write(path, text):
    io.open(path, "w", encoding="utf-8", newline="\n").write(text)


def current_versions():
    app = read(os.path.join(JS, "app.js"))
    m = VERSION_LINE.search(app)
    app_v = re.search(r'"([^"]*)"', m.group(0)).group(1) if m else ""
    html_vs = set()
    for path in html_files():
        # 「?v=」は資産 URL のものだけ。YouTube の ?v=<video id> を巻き込まないこと。
        html_vs.update(re.findall(r"/assets/[^\"?\s]+\?v=([0-9a-f]+)", read(path)))
    return app_v, html_vs


def main(argv):
    check_only = "--check" in argv
    want = compute_hash()
    app_v, html_vs = current_versions()

    stale = app_v != want or html_vs != {want}
    print("version: app.js={} html={} computed={}".format(app_v, sorted(html_vs) or "none", want))

    if not stale:
        print("up to date")
        return 0

    if check_only:
        print("VERSION OUT OF DATE — run: python tools/stamp_version.py")
        return 1

    app_path = os.path.join(JS, "app.js")
    app = read(app_path)
    app = VERSION_LINE.sub('var ASSET_V = "{}";'.format(want), app, count=1)
    write(app_path, app)

    changed = 0
    for path in html_files():
        text = read(path)
        new = re.sub(r"(/assets/[^\"?\s]+\?v=)[0-9a-f]+", r"\g<1>" + want, text)
        if new != text:
            write(path, new)
            changed += 1
    print("updated app.js and {} html file(s) to {}".format(changed, want))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
