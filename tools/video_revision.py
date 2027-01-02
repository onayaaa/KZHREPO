"""Project reviewed video edits onto the pinned public archive."""
from datetime import date
from hashlib import sha256
from urllib.parse import urlsplit
import re
from approved_release import require


FIELDS = set('id record title date kind seconds content people segments unit note frame window'.split())


def text(value, limit, optional=False):
    require(isinstance(value, str) and (optional or value) and len(value) <= limit
            and value == value.strip() and not re.search(r'[\x00-\x1f\x7f-\x9f<>]', value))


def parts(row):
    return row.get('ps') or [[row['c'], round(row['m'] * 60), row['r'], int(bool(row.get('solo')))]]


def external_row(item):
    """Validate the public link without requesting it or treating it as a YouTube ID."""
    url = item['sourceUrl']
    text(url, 2048)
    parts = urlsplit(url)
    host = parts.hostname or ''
    require(url.isascii() and url.startswith('https://') and parts.netloc == host
            and not re.search(r'[\s"\\]', url)
            and re.fullmatch(r'([a-z0-9-]+\.)+[a-z][a-z0-9-]+', host))

    def matches(domain):
        return host == domain or host.endswith('.' + domain)

    require(not any(matches(h) for h in ('youtube.com', 'youtube-nocookie.com', 'youtu.be',
                                         'localhost', 'local', 'internal')))
    domains = {'twitch.tv': 'twitch', 'x.com': 'x', 'twitter.com': 'x', 'nicovideo.jp': 'niconico',
               'nico.ms': 'niconico', 'abema.tv': 'abema', 'twitcasting.tv': 'twitcasting',
               'radiko.jp': 'radiko', 'instagram.com': 'instagram', 'tiktok.com': 'tiktok',
               'bilibili.com': 'bilibili', 'b23.tv': 'bilibili'}
    platform = next((p for domain, p in domains.items() if matches(domain)), 'web')
    key = 'ext-' + sha256(url.encode()).hexdigest()
    require(item['platform'] == platform and item['id'] == key and item['record'] == '')
    return dict(i=key, p=platform, v='', u=url)


def project(item, base):
    import build_site as builder
    external = not base and 'sourceUrl' in item
    require(set(item) == (FIELDS | {'sourceUrl', 'platform'} if external else FIELDS))
    if base:
        require(item['record'] == base['i'])
        require(item['id'] == (base['v'] if base['p'] == 'youtube' else base['i']))
    elif not external:
        require(item['record'] == '' and re.fullmatch('[A-Za-z0-9_-]{11}', item['id']))
    d, k, sec = item['date'], item['kind'], item['seconds']
    require(date.fromisoformat(d).isoformat() == d and date(2018, 1, 1) <= date.fromisoformat(d) <= date.today())
    require(k in ('live', 'clip', 'short') and item['window'] in ('self', 'other'))
    for key, limit in [('title', 500), ('unit', 200), ('frame', 200), ('note', 1000)]:
        text(item[key], limit, key != 'title')
    segments = item['segments']
    require(type(segments) is list and 1 <= len(segments) <= 40)
    require(type(sec) is int and 0 <= sec <= 604800)
    original = parts(base) if base else []
    names = []
    for i, part in enumerate(segments):
        require(type(part) is list and len(part) == 4)
        label, duration, people, solo = part
        text(label, 120, i < len(original) and original[i][0] == '')
        require(type(duration) is int and (duration > 0 or
                (duration == 0 and i < len(original) and original[i][1] == 0)))
        require(type(solo) is int and solo in (0, 1))
        require(type(people) is list and len(set(people)) == len(people) <= 120)
        for person in people:
            text(person, 80)
            if person not in names:
                names.append(person)
    require(sum(p[1] for p in segments) == sec and item['content'] == segments[0][0])
    if base and segments == original:
        names = base['r']
    require(item['people'] == names)
    vid = item['id']
    if base:
        row = dict(base)
    elif external:
        row = external_row(item)
    else:
        row = dict(i='yt-' + vid, p='youtube', v=vid, u='https://www.youtube.com/watch?v=' + vid)
    row.update(t=item['title'], d=d, k=k, e=item['unit'], n=item['note'], fr=item['frame'], w=item['window'])
    if segments != original:
        row.update(c=item['content'], m=round(sec / 60, 6), r=names, ps=segments,
                   g=[dict(c=p[0], m=round(p[1] / 60, 6)) for p in segments[1:]])
        row.pop('solo', None)
        if any(p[3] for p in segments):
            row['solo'] = 1
    if not base or any(base[key] != row[key] for key in ('c', 'k', 'n', 'e', 't', 'w')):
        for key in ('pg', 'px', 'pk', 'a', 'q'):
            row.pop(key, None)
        builder.annotate_program_flags([row])
        row['live'] = builder.ordinary_live(row)
        if k == 'live':
            if row['c'] in builder.SONG_CONTENTS:
                row['q'] = 'song'
            elif row['c'] == 'ライブ':
                row['q'] = 'liveshow'
            elif row.get('pg'):
                row['q'] = 'kuronan' if row['pg'] == 'k' else 'cellmates'
            elif row['live']:
                row['q'] = row['w']
            if row['c'] not in builder.SONG_CONTENTS + builder.BANGUMI_CONTENTS and (
                    row['c'] == '案件' or '案件' in row['n']):
                row['a'] = 1
    return row


def contribution(row):
    if not row or row.get('px'):
        return {}
    program = bool(row.get('pg'))
    live = row['k'] == 'live' and row['c'] not in ('番組', '公式番組')
    result = {}
    for person in row['r']:
        seconds = sum(part[1] for part in parts(row) if person in part[2] or (program and not part[2]))
        if not row.get('ps'):
            seconds = round(row['m'] * 60)
        result[person, row['d'][:4], program] = (1, seconds / 3600 if live or program else 0,
                                                  int(live or row['k'] == 'short'))
    return result


def adjust(people, revisions, rows, songs, previous_end=None):
    # Apply differences only. Historical workbook totals include manual corrections.
    from collections import defaultdict
    changes = defaultdict(lambda: [0, 0, 0])
    touched = set()
    for old, new in revisions:
        if old and new and old['d'] == new['d'] and contribution(old) == contribution(new):
            continue
        for sign, row in [(-1, old), (1, new)]:
            for key, values in contribution(row).items():
                touched.add(key[0])
                for n, value in enumerate(values):
                    changes[key][n] += sign * value
    for (name, year, pg), (count, hours, collaborations) in changes.items():
        if not (count or hours or collaborations):
            continue
        p = people.setdefault(name, dict(n=name, s=0, h=0, ps=0, ph=0, so=0, ev=0,
                                         l='', f='', y={}, yp={}, yc={}))
        bucket = p['yp' if pg else 'y']
        cell = bucket.setdefault(year, [0, 0])
        cell[0] = max(0, cell[0] + count)
        cell[1] = max(0, round(cell[1] + hours, 8)) if cell[0] else 0
        if not pg:
            p['yc'][year] = max(0, p['yc'].get(year, 0) + collaborations)
        if not cell[0]:
            bucket.pop(year)
            if not pg:
                p['yc'].pop(year, None)
        p['ps' if pg else 's'] = sum(v[0] for v in bucket.values())
        p['ph' if pg else 'h'] = round(sum(v[1] for v in bucket.values()), 8)
    # Retain workbook adjustments, moving only the changed contributions across the cutoff.
    if previous_end:
        before, after = previous_end[5:], rows[-1]['d'][5:]
        period = defaultdict(float)

        def accumulate(row, sign):
            for (name, year, program), (_, hours, _) in contribution(row).items():
                if year >= '2023':
                    period[name, year, program] += sign * hours

        for old, new in revisions:
            if old and old['d'][5:] <= before:
                accumulate(old, -1)
            if new and new['d'][5:] <= before:
                accumulate(new, 1)
        if before != after:
            for row in rows:
                if min(before, after) < row['d'][5:] <= max(before, after):
                    accumulate(row, 1 if after > before else -1)
        for (name, year, program), delta in period.items():
            if name in people and delta:
                p = people[name]
                series = p.setdefault('yps' if program else 'ys', {})
                cap = p['yp' if program else 'y'].get(year, [0, 0])[1]
                series[year] = max(0, min(cap, round(series.get(year, 0) + delta, 8)))
    dates = defaultdict(list)
    for r in rows:
        if not r.get('px'):
            for name in r['r']:
                if name in touched:
                    dates[name].append(r['d'])
    for name in touched & people.keys():
        p = people[name]
        if not (p['s'] or p['ps'] or p['so'] or p['ev']):
            del people[name]
            continue
        p['f'] = max(dates[name], default='')
        p['l'] = min(dates[name] + [s['d'] for s in songs if name in s['r']], default='')
