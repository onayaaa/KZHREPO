"""Install an approved, immutable public dataset. Never execute downloaded code here."""
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import urllib.request
import urllib.error
import time

ROOT = Path(__file__).resolve().parents[1]
VERSION = (ROOT / 'tools/release.sha256').read_text(encoding='ascii').strip()
DATA = ROOT / 'site/assets/data'
FILES = {n + '.js' for n in 'events firsts games goods meta partners playlists search-aliases songs stats streams'.split()}
FILES.update(f'streams-{year}.js' for year in range(2018, 2027))


class StrictRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def require(ok):
    if not ok:
        raise ValueError('Release integrity check failed')


def install(get, target):
    require(re.fullmatch('[a-f0-9]{64}', VERSION))
    manifest = get('manifest.json')
    require(digest(manifest) == VERSION)
    files = json.loads(manifest)
    require(set(files) == FILES)
    verified = {}
    for name in sorted(FILES):
        raw = get(name)
        require(digest(raw) == files[name])
        verified[name] = raw
    require(not target.is_symlink())
    target.mkdir(parents=True, exist_ok=True)
    require(not (set(p.name for p in target.glob('*.js')) - FILES))
    for name, raw in verified.items():
        path = target / name
        require(not path.is_symlink())
        path.write_bytes(raw)
    verify(target)


def verify(target):
    actual = {p.name: digest(p.read_bytes()) for p in sorted(target.glob('*.js'), key=lambda p: p.stem)}
    require(set(actual) == FILES)
    require(digest(json.dumps(actual, separators=(',', ':')).encode()) == VERSION)


def download():
    origin, token = os.environ['RELEASE_READER'].split('|')
    require(re.fullmatch(r'https://[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev', origin))
    require(re.fullmatch('[a-f0-9]{64}', token))
    opener = urllib.request.build_opener(StrictRedirect())

    def get(name):
        req = urllib.request.Request(f'{origin}/api/edition/{VERSION}/{name}',
                                     headers={'Authorization': 'Bearer ' + token,
                                              'User-Agent': 'KZHREPO-release/1.0'})
        for attempt in range(3):
            try:
                with opener.open(req, timeout=35) as response:
                    require(response.status == 200)
                    return base64.b64decode(response.read(2000000), validate=True)
            except (urllib.error.URLError, TimeoutError) as error:
                if getattr(error, 'code', 503) < 500 or attempt == 2:
                    raise
                time.sleep(2 ** attempt)

    install(get, DATA)
    (ROOT / 'site/release.json').write_text(json.dumps({'version': VERSION}), encoding='ascii')


if __name__ == '__main__':
    try:
        if sys.argv[1:] == ['--check']:
            verify(DATA)
            require(json.loads((ROOT / 'site/release.json').read_text()) == {'version': VERSION})
        elif not sys.argv[1:]:
            download()
        else:
            raise ValueError()
    except Exception:
        sys.exit('Approved release unavailable or inconsistent. Deployment stopped.')
    print('Verified release', VERSION, len(FILES), 'files')
