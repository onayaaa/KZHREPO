# -*- coding: utf-8 -*-
"""Static/unit regression tests for partner name corrections and search aliases.

Run: python tools/test_partner_names.py
Reads only tools/* and partner names from site/assets/data/partners.js.
Does not open workbooks, does not write site files, and does not access network.
"""
import json
import os
import re
import sys
import types
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOOLS = os.path.join(ROOT, "tools")
if TOOLS not in sys.path:
    sys.path.insert(0, TOOLS)

try:
    import openpyxl  # noqa: F401
except ImportError:
    sys.modules['openpyxl'] = types.ModuleType('openpyxl')

import build_site  # noqa: E402
import build_search_index as bsi  # noqa: E402

ALIASES_PATH = os.path.join(TOOLS, "search_aliases.json")
PARTNERS_PATH = os.path.join(ROOT, "site", "assets", "data", "partners.js")

REMOVED_NAMES = [
    "Alelu", "dexyuku", "カワクラ", "アム郎レイ", "ハンティング馬", "虹深ぬふ",
    "マリートリコロール", "ゆうなぎうしお", "はやまみどり", "ちぐさ", "変な獣",
    "ぱる", "でっぷ", "DJ", "MonsterZ", "めぐみちゃんだよ！VaVa",
]

FORMAL_NAMES = [
    "あれる", "デューク", "KAWAII CLUB", "那和ツムグ", "神成きゅぴ", "虹深°ぬふ",
    "マリー・トリコロール", "夕凪潮", "葉山翠", "ちぐさくん", "クロノア", "宙星ぱる",
    "Dep", "DJFoy", "アンジョー", "コーサカ", "めぐみちゃんだよ！", "VaVa",
    "カイト", "DJ Genki", "西園チグサ",
]


def load_aliases():
    with open(ALIASES_PATH, encoding="utf-8") as fh:
        return json.load(fh)


def normalized_keys_for(doc, name):
    spec = doc["partners"].get(name)
    return {
        bsi.normalize_key(raw)
        for raw in bsi.entity_variants(name, spec)
        if bsi.normalize_key(raw)
    }


def load_site_partner_names():
    with open(PARTNERS_PATH, encoding="utf-8") as fh:
        text = fh.read()
    m = re.search(r"window\.KZ\.partners\s*=\s*([\s\S]*);\s*$", text)
    if not m:
        raise AssertionError("cannot parse site partners.js names")
    return [p["n"] for p in json.loads(m.group(1))]


class PartnerNameMappingTests(unittest.TestCase):
    def test_formal_name_mapping(self):
        cases = {
            "Alelu": "あれる",
            "alelu": "あれる",
            "dexyuku": "デューク",
            "カワクラ": "KAWAII CLUB",
            "アム郎レイ": "那和ツムグ",
            "ハンティング馬": "神成きゅぴ",
            "虹深ぬふ": "虹深°ぬふ",
            "マリートリコロール": "マリー・トリコロール",
            "ゆうなぎうしお": "夕凪潮",
            "はやまみどり": "葉山翠",
            "ちぐさ": "ちぐさくん",
            "変な獣": "クロノア",
            "ぱる": "宙星ぱる",
            "でっぷ": "Dep",
            "DJ": "DJFoy",
            "Foy": "DJFoy",
            "DJFoy": "DJFoy",
            "DJ Genki": "DJ Genki",
            "カイト": "カイト",
            "西園チグサ": "西園チグサ",
            "西園ちぐさ": "西園チグサ",
        }
        for raw, expected in cases.items():
            self.assertEqual(build_site.norm_name(raw), expected, raw)

    def test_split_combos_and_dedupe(self):
        self.assertEqual(build_site.split_names("DJ、Foy"), ["DJFoy"])
        self.assertEqual(build_site.split_names("DJ、DJFoy、Foy"), ["DJFoy"])
        self.assertEqual(build_site.split_names("DJ、DJ Genki"), ["DJFoy", "DJ Genki"])
        self.assertEqual(build_site.split_names("MonsterZ、アンジョー、コーサカ"), ["アンジョー", "コーサカ"])
        self.assertEqual(build_site.split_names("MonsterZ"), ["アンジョー", "コーサカ"])
        self.assertEqual(build_site.split_names("MATE(アンジョー/コーサカ)"), ["アンジョー", "コーサカ"])
        self.assertEqual(build_site.split_names("MonsterZ、MATE(アンジョー/コーサカ)"), ["アンジョー", "コーサカ"])
        self.assertEqual(build_site.split_names("めぐみちゃんだよ！VaVa"), ["めぐみちゃんだよ！", "VaVa"])
        self.assertEqual(
            build_site.split_names("めぐみちゃんだよ！VaVa、VaVa、めぐみちゃんだよ！"),
            ["めぐみちゃんだよ！", "VaVa"],
        )
        self.assertEqual(build_site.split_names("西園チグサ、ちぐさ"), ["西園チグサ", "ちぐさくん"])
        self.assertEqual(build_site.split_names("カイト"), ["カイト"])

    def test_no_combo_label_becomes_a_formal_person(self):
        removed = set(REMOVED_NAMES)
        for value in build_site.NAME_ALIASES.values():
            self.assertNotIn(value, removed)
        for names in build_site.NAME_SPLITS.values():
            for name in names:
                self.assertNotIn(name, removed)


class SearchAliasTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.doc = load_aliases()
        cls.partners = cls.doc["partners"]
        # Mirror the post-correction partner name set from current site names.
        cls.expected_names = set()
        for name in load_site_partner_names():
            cls.expected_names.update(build_site.split_names(name))

    def test_removed_keys_are_gone_and_formal_keys_exist(self):
        for old in REMOVED_NAMES:
            self.assertNotIn(old, self.partners, "legacy key must be removed: " + old)
        for formal in FORMAL_NAMES:
            self.assertIn(formal, self.partners, "missing formal key: " + formal)

    def test_all_dictionary_keys_exist_after_name_correction(self):
        resolved, unknown = bsi.resolve_partner_specs(self.partners, self.expected_names)
        self.assertEqual(unknown, [])
        self.assertEqual(len(resolved), len(self.partners))
        self.assertGreaterEqual(len(self.partners), 500)

    def test_amane_source_spelling_migration(self):
        spec = {"天音あむ": self.partners["天音あむ"]}
        self.assertNotIn("あまねあむ", self.partners)
        for name in ("天音あむ", "あまねあむ"):
            resolved, unknown = bsi.resolve_partner_specs(spec, {name})
            self.assertEqual(unknown, [])
            self.assertEqual(list(resolved), [name])
            keys = {bsi.normalize_key(raw) for raw in bsi.entity_variants(name, resolved[name])}
            for query in ("天音あむ", "あまねあむ", "amaneamu"):
                self.assertIn(bsi.normalize_key(query), keys)
        _, unknown = bsi.resolve_partner_specs(spec, {"unrelated"})
        self.assertEqual(unknown, ["天音あむ"])
        with self.assertRaisesRegex(SystemExit, "ambiguous canonical"):
            bsi.resolve_partner_specs(spec, {"天音あむ", "あまねあむ"})

    def test_merged_readings_and_aliases_are_searchable(self):
        expectations = {
            "あれる": ["あれる", "Alelu", "alelu"],
            "デューク": ["デューク", "でゅーく", "dexyuku", "dyuuku", "duke"],
            "KAWAII CLUB": ["KAWAII CLUB", "カワクラ", "かわいいくらぶ", "かわくら"],
            "那和ツムグ": ["那和ツムグ", "アム郎レイ", "なわつむぐ", "あむろうれい"],
            "神成きゅぴ": ["神成きゅぴ", "ハンティング馬", "かみなりきゅぴ", "はんてぃんぐうま", "kaminari qpi", "hunting uma"],
            "虹深°ぬふ": ["虹深°ぬふ", "虹深ぬふ", "にじぷかぬふ", "nijipuka nuhu"],
            "マリー・トリコロール": ["マリー・トリコロール", "マリートリコロール", "まりーとりころーる"],
            "夕凪潮": ["夕凪潮", "ゆうなぎうしお"],
            "葉山翠": ["葉山翠", "はやまみどり"],
            "ちぐさくん": ["ちぐさくん", "ちぐさ"],
            "クロノア": ["クロノア", "変な獣", "くろのあ", "kuronoa"],
            "宙星ぱる": ["宙星ぱる", "ぱる", "そらほしぱる"],
            "Dep": ["Dep", "でっぷ"],
            "DJFoy": ["DJFoy", "DJ", "Foy", "でぃーじぇい"],
            "めぐみちゃんだよ！": ["めぐみちゃんだよ！", "めぐみちゃんだよ", "めぐみちゃんだよ！VaVa"],
            "VaVa": ["VaVa", "vava", "めぐみちゃんだよ！VaVa"],
            "カイト": ["カイト", "かいと"],
            "DJ Genki": ["DJ Genki", "でぃーじぇいげんき"],
            "西園チグサ": ["西園チグサ", "にしぞのちぐさ"],
        }
        for name, queries in expectations.items():
            keys = normalized_keys_for(self.doc, name)
            for query in queries:
                self.assertIn(bsi.normalize_key(query), keys, "{} should match {}".format(query, name))

    def test_split_combo_terms_match_both_people(self):
        for combo in ["MonsterZ", "MATE(アンジョー/コーサカ)", "MonsterZ MATE", "アンジョーコーサカ", "もんすたーず"]:
            key = bsi.normalize_key(combo)
            self.assertIn(key, normalized_keys_for(self.doc, "アンジョー"), combo)
            self.assertIn(key, normalized_keys_for(self.doc, "コーサカ"), combo)
        combined = bsi.normalize_key("めぐみちゃんだよ！VaVa")
        self.assertIn(combined, normalized_keys_for(self.doc, "めぐみちゃんだよ！"))
        self.assertIn(combined, normalized_keys_for(self.doc, "VaVa"))
        self.assertIn(bsi.normalize_key("めぐみちゃんだよ"), normalized_keys_for(self.doc, "めぐみちゃんだよ！"))
        self.assertIn(bsi.normalize_key("VaVa"), normalized_keys_for(self.doc, "VaVa"))

    def test_parenthetical_combo_alias_stays_exact_only(self):
        self.assertTrue(bsi.is_exact_alias(bsi.normalize_key("MATE(アンジョー/コーサカ)")))
        self.assertTrue(bsi.is_exact_alias(bsi.normalize_key("アンジョーコーサカ")))
        self.assertTrue(bsi.is_short_alias(bsi.normalize_key("DJ")))


if __name__ == "__main__":
    unittest.main(verbosity=2)
