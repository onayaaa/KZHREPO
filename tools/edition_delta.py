"""Apply approved public video revisions over a checksum-pinned archive."""
from collections import defaultdict
from datetime import date
import json
import os
import re
import subprocess
import time
import urllib.request
from urllib.parse import urlencode

from approved_release import ROOT, DATA, VERSION, StrictRedirect, digest, require
from catalog_revision import apply_items
from video_revision import adjust, external_row, project
from game_stats import read_value, dump

SITE = 'https://kzhrepo.vercel.app/'
MARKER = ROOT / 'site/release.json'
VIEWS = ROOT / 'site/views.json'
ID = re.compile('[A-Za-z0-9_-]{11}')
OPENER = urllib.request.build_opener(StrictRedirect())


def public(path):
    request = urllib.request.Request(SITE + path, headers={'User-Agent': 'KZHREPO-verification/1.0',
                                                          'Cache-Control': 'no-cache'})
    with OPENER.open(request, timeout=20) as response:
        require(response.status == 200)
        return response.read(3000000)


def load(name, prop=None):
    text = (DATA / (name + '.js')).read_text(encoding='utf8')
    return read_value(text, prop or name)[0]


def shard(year):
    path = DATA / f'streams-{year}.js'
    _, data = path.read_text(encoding='utf8').split(f'["{year}"] = ', 1)
    return json.loads(data.strip()[:-1])


def valid_text(value, limit):
    require(isinstance(value, str) and 0 < len(value) <= limit and value == value.strip()
            and not re.search(r'[\x00-\x1f\x7f-\x9f<>]', value))


def merge(rows, changes):
    import build_site as builder
    known = defaultdict(list)
    for row in rows:
        if row.get('p') == 'youtube':
            known[row['v']].append(row)
    records = {r['i']: r for r in rows}
    seen = set()
    additions = []
    removed = set()
    for item in changes:
        vid = item['id']
        if 'record' in item:
            record = item['record']
            key = record or vid
            require(key not in seen)
            seen.add(key)
            if 'deleted' in item:
                require(item['deleted'] is True and set(item) == {'id', 'record', 'deleted', 'previous'})
                prior = item['previous']
                if record:
                    require(record in records)
                    old = records[record]
                    require(vid == (old['v'] if old['p'] == 'youtube' else record))
                    removed.add(record)
                    additions.append((old, None))
                else:
                    require(prior and not known[vid])
                    if 'sourceUrl' in prior:
                        external_row(prior)
                    else:
                        require(ID.fullmatch(vid))
                if prior is not None:
                    require(prior['id'] == vid and prior.get('record', '') == record and 'deleted' not in prior)
                continue
            if record:
                original = records[record]
                revised = project(item, original)
                if revised != original:
                    additions.append((dict(original), revised))
                    original.update(revised)
                    for field in set(original) - set(revised):
                        original.pop(field)
            else:
                require(not known[vid])
                revised = project(item, None)
                if 'sourceUrl' in item:
                    require(not any(r.get('u') == revised['u'] for r in rows))
                rows.append(revised)
                additions.append((None, revised))
            continue
        require(ID.fullmatch(vid) and vid not in seen)
        seen.add(vid)
        valid_text(item['title'], 500)
        if known[vid]:
            require(len(known[vid]) == 1 and set(item) == {'id', 'title'})
            known[vid][0]['t'] = item['title']
            continue
        require(set(item) == {'id', 'title', 'seconds', 'date', 'kind', 'people', 'content'})
        d, k, people, c, sec = (item[key] for key in ('date', 'kind', 'people', 'content', 'seconds'))
        require(date.fromisoformat(d).isoformat() == d and date(2018, 1, 1) <= date.fromisoformat(d) <= date.today())
        require(k in ('live', 'clip', 'short') and type(sec) is int and 1 <= sec <= 604800)
        valid_text(c, 120)
        require(type(people) is list and len(set(people)) == len(people) <= 40)
        for name in people:
            valid_text(name, 80)
        row = dict(i='yt-' + vid, d=d, t=item['title'], p='youtube', v=vid,
                   u='https://www.youtube.com/watch?v=' + vid, m=round(sec / 60, 6),
                   k=k, r=people, c=c, e='', fr='', n='', w='self', g=[], ps=[[c, sec, people, 0]])
        row['live'] = builder.ordinary_live(row)
        if k == 'live':
            if c in builder.SONG_CONTENTS:
                row['q'] = 'song'
            elif c == 'ライブ':
                row['q'] = 'liveshow'
            elif row['live']:
                row['q'] = row['w']
            if c == '案件':
                row['a'] = 1
        rows.append(row)
        additions.append((None, row))
    if removed:
        rows[:] = [r for r in rows if r['i'] not in removed]
    require(rows)
    rows.sort(key=lambda r: (r['d'], r['i']))
    require(len({r['i'] for r in rows}) == len(rows))
    return additions


def partners(additions, rows):
    result = {r['n']: r for r in load('partners')}
    adjust(result, additions, rows, load('songs'), load('meta')['range'][1])
    return sorted(result.values(), key=lambda p: (-p['h'], -p['s'], p['n']))


def aggregates(rows, additions, edits):
    import build_site as b
    meta, stats = load('meta'), load('stats')
    years, months, days, ordinary = (defaultdict(list) for _ in range(4))
    for r in rows:
        years[r['d'][:4]].append(r)
        months[r['d'][:7]].append(r)
        if r['k'] == 'live':
            if r['m']:
                days[r['d']].append(r)
            if r['c'] not in b.BANGUMI_CONTENTS + b.SONG_CONTENTS:
                ordinary[r['d'][:4]].append(r)

    def hours(group, places=1):
        return round(sum(r['m'] for r in group) / 60, places)

    def cell(key, group, monthly):
        live = [r for r in group if r['k'] == 'live']
        n = 2 if monthly else 1
        out = dict(y=int(key[:4]), n=len(group), h=hours(group, n), lh=hours(live, n))
        if monthly:
            out.update(m=int(key[5:]), cn=sum(r['k'] == 'clip' for r in group),
                       sn=sum(r['k'] == 'short' for r in group))
        else:
            out['live'] = len(live)
        return out

    people = partners(additions, rows)
    data = {k: load(k) for k in ('events', 'goods', 'songs')}
    data.update({k: meta[k] for k in ('collections', 'links', 'subscribers', 'milestones')})
    apply_items(edits, data, people, rows)
    for key in ('songs', 'events', 'goods', 'collections'):
        meta['counts'][key] = len(data[key])
    meta['counts']['songTitles'] = len({' '.join(r['t'].split()) or '(無題)' for r in data['songs']})
    for key in ('songs', 'goods'):
        if any(e['catalog'] == key for e in edits):
            b.write_js(key + '.js', key, data[key])
    live = [r for group in ordinary.values() for r in group]
    clips = [r for r in rows if r['k'] == 'clip']
    shorts = [r for r in rows if r['k'] == 'short']
    meta.update(years=list(map(int, years)), range=[rows[0]['d'], rows[-1]['d']], generated=date.today().isoformat())
    meta['counts'].update(streams=len(rows), live=len(live), clips=len(clips), shorts=len(shorts),
                          hours=round(sum(r['m'] for r in live) / 60), partners=len(people))
    meta['counts'].update(solo=sum(bool(r.get('solo')) for r in rows),
                          mixedSolo=sum(bool(r.get('solo') and r['r']) for r in rows))
    stats.update(yearly=[cell(y, g, False) for y, g in years.items()],
                 monthly=[cell(m, g, True) for m, g in months.items()],
                 calendar={d: [hours(g, 2), len(g)] for d, g in days.items()},
                 durations=b.duration_bins_for(live), records=b.records_for(live),
                 durationsByYear={y: b.duration_bins_for(g) for y, g in ordinary.items()},
                 recordsByYear={y: b.records_for(g) for y, g in ordinary.items()},
                 recent=[dict(i=r['i'], d=r['d'], t=r['t'], m=round(r['m'], 2), u=r['u']) for r in live[-6:][::-1]])
    groups = dict(live=live, clip=clips, short=shorts, anken=[r for r in rows if r.get('a')])
    for key, labels in [('song', b.SONG_CONTENTS), ('bangumi', b.BANGUMI_CONTENTS), ('liveshow', ('ライブ',))]:
        groups[key] = [r for r in rows if r['k'] == 'live' and r['c'] in labels]
    for item in stats['types']:
        group = groups[item['k']]
        item.update(n=len(group), h=hours(group))
    availability = defaultdict(int)
    for row in rows:
        if row['p'] == 'youtube':
            availability[row.get('av', 'unknown')] += 1
    stats['avail'] = {k: availability[k] for k in ('ok', 'private', 'deleted', 'unknown')}
    events, playlists = data['events'], load('playlists')
    ids = {r['v'] for r in rows if r.get('p') == 'youtube'}
    for event in events:
        if event['i'] in playlists:
            event['plm'] = sum(bool(x) and x[0] in ids for x in playlists[event['i']])
    for key, data in [('partners', people), ('stats', stats), ('meta', meta), ('events', events)]:
        b.write_js(key + '.js', key, data)
    old = load('streams', 'streamsMeta')
    require(set(old['years']) <= set(years))
    b.write_streams(rows)
    index = load('streams', 'streamsMeta')
    b.write_js('streams.js', 'streamsMeta', {**old, **index})
    # A last appearance can move or disappear. Keep the source alias file intact.
    import build_search_index as search
    import tempfile
    from game_stats import rebuild
    rebuild()
    aliases = search.ALIASES_FILE
    from pathlib import Path
    specs = json.loads(Path(aliases).read_text(encoding='utf8'))
    names = {p['n'] for p in people}
    games = {g['n'] for g in load('games')}
    specs['partners'] = {n: v for n, v in specs['partners'].items()
                         if n in names or v.get('legacyCanonical') in names}
    specs['games'] = {n: v for n, v in specs['games'].items() if n in games}
    with tempfile.TemporaryDirectory() as folder:
        search.ALIASES_FILE = Path(folder) / 'active.json'
        try:
            search.ALIASES_FILE.write_text(dump(specs), encoding='utf8')
            text, _ = search.build()
            (DATA / 'search-aliases.js').write_bytes(text.encode())
        finally:
            search.ALIASES_FILE = aliases
    subprocess.run(['node', ROOT / 'tools/live_archive.mjs'], check=True)


def fetch_counts(ids, key):
    query = urlencode(dict(part='statistics', fields='items(id,statistics/viewCount)', id=','.join(ids)))
    req = urllib.request.Request('https://www.googleapis.com/youtube/v3/videos?' + query,
                                 headers={'X-Goog-Api-Key': key})
    with OPENER.open(req, timeout=12) as r:
        for item in json.load(r)['items']:
            value = item.get('statistics', {}).get('viewCount')
            if item['id'] in ids and isinstance(value, str) and re.fullmatch('[0-9]{1,15}', value):
                yield item['id'], int(value)


def refresh(rows, previous, key, slot):
    ids = list(dict.fromkeys(r['v'] for r in reversed(rows) if r.get('p') == 'youtube' and ID.fullmatch(r['v'])))
    counts = {vid: previous[vid] for vid in ids if type(previous.get(vid)) is int and 0 <= previous[vid] < 10**15}
    # Refresh recent videos every build and rotate through older records.
    older = ids[50:]
    start = slot * 450 % max(1, len(older))
    batch = ids[:50] + (older[start:] + older[:start])[:450]
    updated = 0
    if key:
        for i in range(0, len(batch), 50):
            try:
                fresh = dict(fetch_counts(batch[i:i+50], key))
                counts.update(fresh)
                updated += len(fresh)
            except (OSError, ValueError, KeyError, TypeError, AttributeError):
                break
    for r in rows:
        if r.get('p') == 'youtube' and r['v'] in counts:
            r['vw'] = counts[r['v']]
    print('Updated view counts', updated, 'cached', len(counts))
    return counts


def signature(files):
    return digest(dump(files).encode())


def manifest():
    return {p.name: digest(p.read_bytes()) for p in sorted(DATA.glob('*.js'))}


def build(delta):
    require(set(delta) == {'revision', 'changes'} and type(delta['revision']) is int and delta['revision'] >= 0)
    previous = json.loads(public('release.json'))
    require(previous['version'] == VERSION)
    cache = {}
    if 'views' in previous:
        raw = public('views.json')
        require(digest(raw) == previous['views'])
        cache = json.loads(raw)
    rows = [row for y in load('streams', 'streamsMeta')['years'] for row in shard(y)]
    os.environ.pop("RELEASE_READER", None)
    key = os.environ.pop("KZ_YT_API_KEY", "")
    edits = [item for item in delta['changes'] if 'catalog' in item]
    additions = merge(rows, [item for item in delta['changes'] if 'catalog' not in item])
    counts = refresh(rows, cache, key, int(time.time() // 43200))
    VIEWS.write_bytes(dump(counts).encode())
    if delta['changes']:
        aggregates(rows, additions, edits)
    else:
        for year in load('streams', 'streamsMeta')['years']:
            path = DATA / f'streams-{year}.js'
            marker = f'["{year}"] = '
            prefix = path.read_text(encoding='utf8').split(marker, 1)[0]
            path.write_bytes((prefix + marker + dump([r for r in rows if r['d'].startswith(year)]) + ';\n').encode())
    files = manifest()
    release = dict(version=VERSION, revision=delta['revision'], digest=signature(files),
                   changes=digest(dump(delta['changes']).encode()), views=digest(VIEWS.read_bytes()))
    MARKER.write_bytes(dump(release).encode())
    (ROOT / '.release-check').write_text(digest(MARKER.read_bytes()), encoding='ascii')


def check(online=False):
    raw = MARKER.read_bytes()
    require(digest(raw) == (ROOT / '.release-check').read_text(encoding='ascii'))
    marker = json.loads(raw)
    files = manifest()
    require(marker['version'] == VERSION and signature(files) == marker['digest'])
    require(digest(VIEWS.read_bytes()) == marker['views'])
    if online:
        require(public('release.json') == raw and digest(public('views.json')) == marker['views'])
        for name, expected in files.items():
            require(digest(public('assets/data/' + name)) == expected)
        for page in ('', 'annual/', 'streams/', 'events/', 'games/', 'songs/', 'collabs/'):
            require(b'<title>' in public(page))
        require(public('release.json') == raw)
    print('Verified revision', marker['revision'], len(files), 'files', marker['digest'])
