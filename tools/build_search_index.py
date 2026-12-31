# -*- coding: utf-8 -*-
"""Build the offline search alias index from tools/search_aliases.json.

Refreshes segmented game aggregates from stream shards, then reads
  site/assets/data/partners.js, games.js, events.js.

Outputs:
  site/assets/data/search-aliases.js   (window.KZ.searchAliases)

Usage:
  python tools/build_search_index.py
  python tools/build_search_index.py --check
"""
import json
import os
import re
import sys
import unicodedata
from game_stats import rebuild as rebuild_game_stats

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT, "site", "assets", "data")
ALIASES_FILE = os.path.join(ROOT, "tools", "search_aliases.json")
OUT_FILE = os.path.join(DATA_DIR, "search-aliases.js")

# ---------------------------------------------------------------------------
# Normalization kept in sync with site/assets/js/app.js
# ---------------------------------------------------------------------------

HIRA_A, HIRA_U = 0x3041, 0x3096
KATA_A, KATA_U = 0x30A1, 0x30F6
MARC = str.maketrans({
    "ā": "a", "ī": "i", "ū": "u", "ē": "e", "ō": "o",
    "â": "a", "î": "i", "û": "u", "ê": "e", "ô": "o",
})


def normalize_text(value):
    s = unicodedata.normalize("NFKC", "" if value is None else str(value)).lower()
    s = "".join(chr(ord(c) - 0x60) if KATA_A <= ord(c) <= KATA_U else c for c in s)
    return re.sub(r"\s+", " ", s).strip()


def normalize_key(value):
    s = normalize_text(value).translate(MARC)
    return re.sub(r"[\s\u3000・･·\-_/\\:：!！?？'’\"“”.,，。、]", "", s)


# ---------------------------------------------------------------------------
# Kana -> romaji (deterministic practical variants)
# ---------------------------------------------------------------------------

BASE = {
    "あ": "a", "い": "i", "う": "u", "え": "e", "お": "o",
    "か": "ka", "き": "ki", "く": "ku", "け": "ke", "こ": "ko",
    "さ": "sa", "し": "shi", "す": "su", "せ": "se", "そ": "so",
    "た": "ta", "ち": "chi", "つ": "tsu", "て": "te", "と": "to",
    "な": "na", "に": "ni", "ぬ": "nu", "ね": "ne", "の": "no",
    "は": "ha", "ひ": "hi", "ふ": "fu", "へ": "he", "ほ": "ho",
    "ま": "ma", "み": "mi", "む": "mu", "め": "me", "も": "mo",
    "や": "ya", "ゆ": "yu", "よ": "yo",
    "ら": "ra", "り": "ri", "る": "ru", "れ": "re", "ろ": "ro",
    "わ": "wa", "ゐ": "i", "ゑ": "e", "を": "o", "ん": "n",
    "が": "ga", "ぎ": "gi", "ぐ": "gu", "げ": "ge", "ご": "go",
    "ざ": "za", "じ": "ji", "ず": "zu", "ぜ": "ze", "ぞ": "zo",
    "だ": "da", "ぢ": "ji", "づ": "zu", "で": "de", "ど": "do",
    "ば": "ba", "び": "bi", "ぶ": "bu", "べ": "be", "ぼ": "bo",
    "ぱ": "pa", "ぴ": "pi", "ぷ": "pu", "ぺ": "pe", "ぽ": "po",
    "ゔ": "vu", "ぁ": "a", "ぃ": "i", "ぅ": "u", "ぇ": "e", "ぉ": "o",
    "ゃ": "ya", "ゅ": "yu", "ょ": "yo", "ゎ": "wa",
}
DIGRAPH = {
    "きゃ": "kya", "きゅ": "kyu", "きょ": "kyo",
    "しゃ": "sha", "しゅ": "shu", "しょ": "sho",
    "ちゃ": "cha", "ちゅ": "chu", "ちょ": "cho",
    "にゃ": "nya", "にゅ": "nyu", "にょ": "nyo",
    "ひゃ": "hya", "ひゅ": "hyu", "ひょ": "hyo",
    "みゃ": "mya", "みゅ": "myu", "みょ": "myo",
    "りゃ": "rya", "りゅ": "ryu", "りょ": "ryo",
    "ぎゃ": "gya", "ぎゅ": "gyu", "ぎょ": "gyo",
    "じゃ": "ja", "じゅ": "ju", "じょ": "jo",
    "びゃ": "bya", "びゅ": "byu", "びょ": "byo",
    "ぴゃ": "pya", "ぴゅ": "pyu", "ぴょ": "pyo",
    "ふぁ": "fa", "ふぃ": "fi", "ふぇ": "fe", "ふぉ": "fo",
    "てぃ": "ti", "でぃ": "di", "とぅ": "tu", "どぅ": "du",
    "うぃ": "wi", "うぇ": "we", "うぉ": "wo",
    "ゔぁ": "va", "ゔぃ": "vi", "ゔぇ": "ve", "ゔぉ": "vo",
    "しぇ": "she", "じぇ": "je", "ちぇ": "che",
    "つぁ": "tsa", "つぃ": "tsi", "つぇ": "tse", "つぉ": "tso",
}
VOWELS = set("aeiou")


def to_hiragana(value):
    s = unicodedata.normalize("NFKC", "" if value is None else str(value)).lower()
    return "".join(chr(ord(c) - 0x60) if KATA_A <= ord(c) <= KATA_U else c for c in s)


def _tokens(reading):
    s = to_hiragana(reading)
    out = []
    i = 0
    while i < len(s):
        c = s[i]
        if c in " \u3000・･·":
            i += 1
            continue
        if c == "ー":
            out.append(("long", ""))
            i += 1
            continue
        if c == "っ":
            out.append(("small", ""))
            i += 1
            continue
        if i + 1 < len(s) and s[i:i + 2] in DIGRAPH:
            out.append(("mora", DIGRAPH[s[i:i + 2]]))
            i += 2
            continue
        if c in BASE:
            out.append(("mora", BASE[c]))
            i += 1
            continue
        # Unknown char: keep it so we do not silently drop names.
        out.append(("mora", c))
        i += 1
    return out


def romaji_literal(reading):
    out = []
    gem = False
    for kind, val in _tokens(reading):
        if kind == "small":
            gem = True
            continue
        if kind == "long":
            if out and out[-1][-1] in VOWELS:
                out.append(out[-1][-1])
            continue
        if gem:
            if val and val[0] not in VOWELS:
                out.append(val[0])
            gem = False
        out.append(val)
    return "".join(out)


def _collapse_long(s):
    # Long vowel spellings: ou/oo -> o, uu -> u, aa -> a, ii -> i, ee -> e.
    prev = None
    cur = s
    while cur != prev:
        prev = cur
        cur = re.sub(r"([aeiou])\1+", r"\1", cur)
        cur = cur.replace("ou", "o")
    return cur


def _macron_long(s):
    cur = s
    for a, b in (("ou", "ō"), ("oo", "ō"), ("uu", "ū"), ("aa", "ā"), ("ii", "ī"), ("ee", "ē")):
        cur = cur.replace(a, b)
    return cur


def romaji_variants(reading):
    lit = romaji_literal(reading)
    if not lit:
        return []
    vals = [lit, _collapse_long(lit), _macron_long(lit)]
    return [v for v in dict.fromkeys(vals) if v]


def _segments(full_reading, parts):
    """Return lists of reading tokens if full_reading can be segmented by parts."""
    if not parts:
        return []
    results = []

    def dfs(index, pos, acc):
        if index == len(parts):
            if pos == len(full_reading):
                results.append(list(acc))
            return
        text = parts[index].get("text", "")
        # Parts are listed in name order; try each reading.
        for r in parts[index].get("readings", []):
            if r and full_reading.startswith(r, pos):
                acc.append((text, r))
                dfs(index + 1, pos + len(r), acc)
                acc.pop()

    dfs(0, 0, [])
    return results


def is_short_alias(key):
    """Ambiguous tiny aliases only match in full (not as a partial substring)."""
    if len(key) <= 2:
        return True
    return bool(re.fullmatch(r"[a-z0-9]+", key) and len(key) <= 3)


# A search for part of one member’s name must not return the other member.
COMBINED_KEYS = {normalize_key(label) for label in (
    "MATE(アンジョー/コーサカ)", "アンジョーコーサカ", "めぐみちゃんだよ！VaVa",
)}


def is_exact_alias(key):
    return key in COMBINED_KEYS


def entity_variants(canonical, spec):
    """Return all raw aliases generated from one JSON entry + canonical."""
    raw = [canonical]
    spec = spec or {}
    readings = [to_hiragana(r) for r in spec.get("readings", []) if r]
    parts = []
    for p in spec.get("parts", []) or []:
        text = str(p.get("text") or "")
        prs = [to_hiragana(r) for r in p.get("readings", []) if r]
        if text and prs:
            parts.append({"text": text, "readings": list(dict.fromkeys(prs))})
            raw.append(text)
            for r in prs:
                raw.append(r)
                raw.extend(romaji_variants(r))
    for r in readings:
        raw.append(r)
        raw.extend(romaji_variants(r))
        for segs in _segments(r, parts):
            raw.append(" ".join(x[1] for x in segs))
            for fn_name, fn in (("lit", romaji_literal), ("col", lambda x: _collapse_long(romaji_literal(x))),
                                ("mac", lambda x: _macron_long(romaji_literal(x)))):
                tokens = [fn(x[1]) for x in segs]
                if all(tokens):
                    raw.append(" ".join(tokens))
                    raw.append("".join(tokens))
    for alias in spec.get("aliases", []) or []:
        alias = str(alias)
        if not alias:
            continue
        raw.append(alias)
        if " " in alias or "\u3000" in alias:
            raw.append(re.sub(r"\s+", "", alias))
            raw.append(" ".join(alias.split()))
        # Latin game titles and English names are not kana transliterations.
        # A pure-kana manual alias also gets its practical romaji.
        if re.fullmatch(r"[\u3041-\u3096\u30a1-\u30f6ー・]+", alias):
            r = to_hiragana(alias).replace("・", "")
            raw.extend(romaji_variants(r))
    return list(dict.fromkeys(a for a in raw if a))


# ---------------------------------------------------------------------------
# Data loading / index generation
# ---------------------------------------------------------------------------

def load_js_value(filename, key):
    path = os.path.join(DATA_DIR, filename)
    with open(path, encoding="utf-8") as fh:
        text = fh.read()
    m = re.search(r"window\.KZ\." + re.escape(key) + r"\s*=\s*([\s\S]*);\s*$", text)
    if not m:
        raise SystemExit("cannot parse " + filename)
    return json.loads(m.group(1))


def resolve_partner_specs(specs, partner_set):
    """Resolve explicit source spelling migrations without loosening validation.

    A checked-in historical workbook can still contain the old spelling while
    the online sheet has the renamed one. Exactly one spelling must exist;
    never invent an entity or silently merge two separately counted people.
    """
    resolved = {}
    unknown = []
    for canonical, spec in specs.items():
        legacy = spec.get("legacyCanonical")
        matches = [name for name in (canonical, legacy) if name and name in partner_set]
        if not matches:
            unknown.append(canonical)
            continue
        if len(matches) != 1 or matches[0] in resolved:
            raise SystemExit("search_aliases.json contains ambiguous canonical name(s): " + canonical)
        name = matches[0]
        if name != canonical:
            spec = dict(spec, aliases=[*(spec.get("aliases") or []), canonical])
        resolved[name] = spec
    return resolved, unknown


def build():
    aliases_doc = json.load(open(ALIASES_FILE, encoding="utf-8"))
    partner_specs = aliases_doc.get("partners", {})
    game_specs = aliases_doc.get("games", {})

    partners = load_js_value("partners.js", "partners")
    games = load_js_value("games.js", "games")
    events = load_js_value("events.js", "events")
    partner_names = [p["n"] for p in partners]
    game_names = [g["n"] for g in games]
    partner_set = set(partner_names)
    game_set = set(game_names)

    partner_specs, unknown = resolve_partner_specs(partner_specs, partner_set)
    unknown += [k for k in game_specs if k not in game_set]
    if unknown:
        raise SystemExit("search_aliases.json contains unknown canonical name(s): " + ", ".join(unknown[:10]))

    entities = []
    aliases = []
    exact_only = []

    def add_entity(kind, name, spec):
        entities.append([kind, name])
        exact_only.append(bool(spec and spec.get("exactOnly")))
        keys = []
        for raw in entity_variants(name, spec):
            key = normalize_key(raw)
            if key and key not in keys:
                keys.append(key)
        keys.sort(key=lambda k: (len(k), k))
        aliases.append(keys)

    for name in partner_names:
        add_entity("p", name, partner_specs.get(name))
    for name in game_names:
        add_entity("g", name, game_specs.get(name))

    exact = {}
    for eid, keys in enumerate(aliases):
        for key in keys:
            exact.setdefault(key, [])
            if eid not in exact[key]:
                exact[key].append(eid)

    # Bigram inverted index for partial alias matching; short aliases (<=2 chars)
    # and combined names stay exact-only so ambiguous nicknames and
    # malformed split residues do not over-match.
    grams = {}
    for eid, keys in enumerate(aliases):
        if exact_only[eid]:
            continue
        for key in keys:
            if is_short_alias(key) or is_exact_alias(key):
                continue
            seen = set()
            for i in range(len(key) - 1):
                gram = key[i:i + 2]
                if gram in seen:
                    continue
                seen.add(gram)
                grams.setdefault(gram, [])
                if eid not in grams[gram]:
                    grams[gram].append(eid)

    # Event content abbreviations (LoL, VALO, SF6, TFT, ...) are mapped to the
    # canonical game only through structured event.content, never title rewrites.

    def exact_games_for(text):
        key = normalize_key(text)
        if not key:
            return []
        out = []
        for eid in exact.get(key, []):
            kind, name = entities[eid]
            if kind == "g" and name not in out:
                out.append(name)
        return out

    content_games = {}
    event_contents = []
    for e in events:
        c = e.get("content") or ""
        if c and c not in event_contents:
            event_contents.append(c)
    content_report = []
    for content in event_contents:
        found = exact_games_for(content)
        if not found:
            for part in re.split(r"[、,，/／;；]", content):
                for name in exact_games_for(part):
                    if name not in found:
                        found.append(name)
        key = normalize_key(content)
        if key and found:
            content_games[key] = found
        content_report.append((content, found))

    payload = {
        "v": 1,
        "entities": entities,
        "aliases": aliases,
        "exact": exact,
        "grams": grams,
        "contentGames": content_games,
    }
    body = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    text = (
        "/* generated by tools/build_search_index.py - do not edit */\n"
        "window.KZ = window.KZ || {};\n"
        "window.KZ.searchAliases = " + body + ";\n"
    )
    return text, {
        "partners_site": len(partner_names),
        "partners_curated": len(partner_specs),
        "partners_readings": sum(1 for s in partner_specs.values() if s.get("readings")),
        "partners_parts": sum(1 for s in partner_specs.values() if s.get("parts")),
        "games_site": len(game_names),
        "games_curated": len(game_specs),
        "entities": len(entities),
        "alias_keys": sum(len(a) for a in aliases),
        "exact_keys": len(exact),
        "grams": len(grams),
        "event_contents_total": len(event_contents),
        "event_contents_mapped": sum(bool(names) for _, names in content_report),
        "event_contents_unmapped": [c for c, f in content_report if not f],
        "bytes": len(text.encode("utf-8")),
    }


def main(argv):
    check = "--check" in argv
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    rebuild_game_stats(check=check)
    text, report = build()
    current = None
    if os.path.exists(OUT_FILE):
        with open(OUT_FILE, encoding="utf-8") as fh:
            current = fh.read()
    if check:
        if current == text:
            print("search index up to date: {} bytes".format(report["bytes"]))
            return 0
        print("SEARCH INDEX OUT OF DATE — run: python tools/build_search_index.py")
        return 1
    os.makedirs(DATA_DIR, exist_ok=True)
    with open(OUT_FILE, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(text)
    print("search index: {} partners ({}/{} curated, {} readings, {} parts), {} games ({}/{} curated)".format(
        report["partners_site"], report["partners_curated"], report["partners_site"],
        report["partners_readings"], report["partners_parts"],
        report["games_site"], report["games_curated"], report["games_site"]))
    print("  entities={entities} aliases={alias_keys} exact={exact_keys} grams={grams} bytes={bytes}".format(**report))
    print("  event contents mapped: {}/{}".format(report["event_contents_mapped"], report["event_contents_total"]))
    if report["event_contents_unmapped"]:
        print("  event contents without game mapping: " + ", ".join(report["event_contents_unmapped"]))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
