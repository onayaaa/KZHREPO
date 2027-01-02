"""Apply field-level edits by stable position in the checksum-pinned baseline."""
from collections import Counter, defaultdict
from datetime import date
import re
from urllib.parse import urlsplit
from approved_release import require

FIELDS = {
    'songs': 'd t u k e r n',
    'events': 'date dateText name content team result members note announce',
    'goods': 'd t k n u',
    'collections': 'g c l u t',
    'links': 'label text url',
    'milestones': 'd label src',
    'subscribers': 'd n',
}


def valid_text(s, length=500):
    require(type(s) is str and s == s.strip() and len(s) <= length
            and not re.search(r'[<>\x00-\x1f\x7f-\x9f]', s))


def validate(kind, field, value):
    if field in ('members', 'r'):
        require(type(value) is list and len(value) == len(set(value)) <= 120)
        for name in value:
            valid_text(name, 80)
            require(name)
        return
    if kind == 'subscribers' and field == 'n':
        require(type(value) is int and 0 <= value <= 10**10)
        return
    valid_text(value, 1500 if field in ('url', 'u', 'announce') else 500)
    if field in ('name', 'label', 'dateText', 'k', 't'):
        require(value)
    if field in ('url', 'u', 'announce') and value:
        url = urlsplit(value)
        require(value.startswith('https://') and url.hostname and not url.username and not url.password
                and '\\' not in value and not re.search(r'\s', value))
    if field in ('date', 'd') and kind != 'goods':
        require(date.fromisoformat(value).isoformat() == value)
    if kind == 'collections' and field == 't':
        require(value in ('game', 'list'))
    if kind == 'songs' and field == 'k':
        require(value in ('カバー', 'オリジナル'))


def apply_items(edits, data, partners, rows):
    seen = set()
    affected = set()
    for edit in edits:
        require(set(edit) == {'id', 'catalog', 'index', 'patch'})
        kind, i, patch = edit['catalog'], edit['index'], edit['patch']
        require(kind in FIELDS and type(i) is int and 0 <= i < len(data[kind]))
        require(edit['id'] == f'{kind}/{i}' and edit['id'] not in seen)
        seen.add(edit['id'])
        require(type(patch) is dict and patch and set(patch) <= set(FIELDS[kind].split()))
        record = data[kind][i]
        for field, value in patch.items():
            validate(kind, field, value)
        if kind == 'songs' and ('r' in patch or 'd' in patch):
            affected.update(record['r'])
            affected.update(patch.get('r', []))
        if kind == 'events' and 'members' in patch:
            affected.update(record['members'])
            affected.update(patch['members'])
        record.update(patch)
    for kind in ('songs', 'events', 'subscribers', 'milestones'):
        if any(e['catalog'] == kind for e in edits):
            data[kind].sort(key=lambda r: r['date' if kind == 'events' else 'd'])
    if not affected:
        return
    people = {p['n']: p for p in partners}
    songs, events = Counter(), Counter()
    days = defaultdict(list)
    for row in rows:
        if not row.get('px'):
            for name in row['r']:
                days[name].append(row['d'])
    for row in data['songs']:
        songs.update(row['r'])
        for name in row['r']:
            days[name].append(row['d'])
    for row in data['events']:
        events.update(row['members'])
    for name in affected:
        p = people.setdefault(name, dict(n=name, s=0, h=0, ps=0, ph=0, f='', y={}, yp={}, yc={}))
        p.update(so=songs[name], ev=events[name], l=min(days[name], default=''))
        if not (p['s'] or p['ps'] or p['so'] or p['ev']):
            del people[name]
    partners[:] = sorted(people.values(), key=lambda p: (-p['h'], -p['s'], p['n']))
