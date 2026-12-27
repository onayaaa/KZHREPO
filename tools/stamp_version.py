"""Stamp a content hash as the asset version.

Why: `?v=` in the HTML and `ASSET_V` in app.js used to be bumped by hand every
time css/js changed. Forgetting one is a cache-mismatch bug that only shows up
in a browser with a warm cache.

    python tools/stamp_version.py            # rewrite if the hash changed
    python tools/stamp_version.py --check    # exit 1 when out of date

Two rules keep the hash identical on every machine:
  * only files tracked by git participate — an untracked file that exists in one
    checkout and not in another must not move the hash;
  * line endings are normalised to LF before hashing, so a Windows checkout and
    a Linux runner agree.
"""
import hashlib
import io
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, "site")
JS = os.path.join(SITE, "assets", "js")
CSS = os.path.join(SITE, "assets", "css")
VERSION_LINE = re.compile(r'var ASSET_V\s*=\s*"[^"]*";')
ASSET_PATH = re.compile(r"^site/assets/(?:js|css)/[^/]+\.(?:js|css)$")
# Generated search alias data carries its own hash input; app.js loads it with ASSET_V.
DATA_ASSETS = ("site/assets/data/search-aliases.js",)
# app.js carries the version itself; its version line is normalised before hashing.
APP_JS = "site/assets/js/app.js"


def tracked_assets():
    """site/assets/js|css 配下で git が管理しているファイル（相対パス、ソート済み）。"""
    try:
        out = subprocess.run(
            ["git", "-C", ROOT, "ls-files", "-z", "--", "site/assets/js", "site/assets/css"],
            capture_output=True,
            check=True,
        ).stdout
    except (OSError, subprocess.CalledProcessError):
        # git が無い環境では「実在する固定リスト」で代用する
        files = [
            p
            for p in (
                "site/assets/css/site.css",
                "site/assets/js/app.js",
                "site/assets/js/charts.js",
                "site/assets/js/i18n.js",
                "site/assets/js/icons.js",
                "site/assets/js/poster.js",
            )
            if os.path.exists(os.path.join(ROOT, p))
        ]
    else:
        files = [p for p in out.decode("utf-8").split("\0") if p and ASSET_PATH.match(p)]
    for p in DATA_ASSETS:
        if os.path.exists(os.path.join(ROOT, p)) and p not in files:
            files.append(p)
    return sorted(files)


def normalised_bytes(rel):
    path = os.path.join(ROOT, rel)
    with open(path, "rb") as fh:
        data = fh.read().replace(b"\r\n", b"\n")
    if rel == APP_JS:
        data = VERSION_LINE.sub('var ASSET_V = "X";', data.decode("utf-8")).encode("utf-8")
    return data


def compute_hash():
    h = hashlib.sha1()
    for rel in tracked_assets():
        h.update(rel.encode("utf-8"))
        h.update(normalised_bytes(rel))
    return h.hexdigest()[:8]


def html_files():
    yield os.path.join(SITE, "index.html")
    yield os.path.join(SITE, "404.html")
    for name in sorted(os.listdir(SITE)):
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
        html_vs.update(re.findall(r"\.js\?v=([0-9a-f]+)", read(path)))
        html_vs.update(re.findall(r"/assets/[^\"?\s]+\?v=([0-9a-f]+)", read(path)))
    return app_v, html_vs


def main(argv):
    check_only = "--check" in argv
    files = tracked_assets()
    want = compute_hash()
    app_v, html_vs = current_versions()

    print("files: {} tracked asset(s)".format(len(files)))
    print("version: app.js={} html={} computed={}".format(app_v, sorted(html_vs) or "none", want))

    stale = app_v != want or html_vs != {want}
    if not stale:
        print("up to date")
        return 0

    if check_only:
        print("VERSION OUT OF DATE — run: python tools/stamp_version.py")
        if app_v and app_v != want:
            print("  hint: the difference is usually an untracked file or CRLF;")
            print("        git add the file, or run without --check to restamp.")
        return 1

    app_path = os.path.join(JS, "app.js")
    app = read(app_path)
    app = VERSION_LINE.sub('var ASSET_V = "{}";'.format(want), app, count=1)
    write(app_path, app)

    changed = 0
    for path in html_files():
        text = read(path)
        new = re.sub(r"(/assets/[^\"?\s]+\?v=)[0-9a-f]+", r"\g<1>" + want, text)
        new = re.sub(r"(\.js\?v=)[0-9a-f]+", r"\g<1>" + want, new)
        if new != text:
            write(path, new)
            changed += 1
    print("updated app.js and {} html file(s) to {}".format(changed, want))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
