"""Offline regression tests for segment workbook source selection."""
import json
import io
import os
import shutil
import sys
import tempfile
import unittest
import uuid
import warnings
from contextlib import contextmanager
from contextlib import redirect_stdout
from pathlib import Path
from unittest import mock

TOOLS = Path(__file__).resolve().parent
if str(TOOLS) not in sys.path:
    sys.path.insert(0, str(TOOLS))

import build_site as B
import game_stats
import segment_participants as seg


def write_source(path, year, entries):
    from openpyxl import Workbook
    wb = Workbook()
    ws = wb.active
    ws.title = f"{year}01"
    headers = ["月", "标题", "内容", "时长", "组合", "联动对象", "备注"]
    for col, value in enumerate(headers, 1):
        ws.cell(1, col, value)
    ws.cell(2, 1, 1)
    ws.cell(2, 2, "Test Stream")
    for idx, (content, minutes, combo, partners) in enumerate(entries):
        row = 2 + idx
        if idx:
            ws.cell(row, 1, None)
            ws.cell(row, 2, None)
        ws.cell(row, 3, content)
        ws.cell(row, 4, minutes)
        if combo:
            ws.cell(row, 5, combo)
        if partners:
            ws.cell(row, 6, partners)
    path.parent.mkdir(parents=True, exist_ok=True)
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", EncodingWarning)
        wb.save(path)
    wb.close()


def parse_rows(path, year):
    wb = B.load_workbook(str(path))
    try:
        ws = wb[f"{year}01"]
        rows, _, _ = B.parse_month_sheet(ws, int(year), 1, {"anomalies": []}, ws.title)
        B.apply_stream_corrections(rows, [])
        B.apply_whole_stream_solo(rows)
        return rows
    finally:
        wb.close()


@contextmanager
def segment_env(root, **env):
    keys = {"KZ_GAME_SEGMENT_SHEET", "KZ_GAME_SEGMENT_SOURCES"}
    saved = {key: os.environ.get(key) for key in keys | set(env)}
    for key in keys:
        os.environ.pop(key, None)
    for key, value in env.items():
        if value is None:
            os.environ.pop(key, None)
        else:
            os.environ[key] = str(value)
    old_data = seg.DATA_DIR
    seg.DATA_DIR = str(root / "kzhdata")
    try:
        cache_path = str(root / ".cache" / "sheet.xlsx")
        with mock.patch.object(seg, "SHEET_CACHE", cache_path, create=True), \
                mock.patch.object(B, "SHEET_CACHE", cache_path, create=True):
            with redirect_stdout(io.StringIO()):
                yield
    finally:
        seg.DATA_DIR = old_data
        for key, value in saved.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value


class SegmentSourceSelectionTest(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.gettempdir()) / f"kzh-seg-{uuid.uuid4().hex}"
        self.root.mkdir()
        self.addCleanup(shutil.rmtree, self.root, True)
        data_dir = self.root / "kzhdata"
        cache_dir = self.root / ".cache"
        data_dir.mkdir()
        cache_dir.mkdir()
        self.year = "2099"
        self.local = data_dir / f"葛葉仓库{self.year}.xlsx"
        write_source(self.local, self.year, [
            ("Game A", 10, "ソロ", ""),
            ("Game B", 5, "", "P、Q"),
        ])
        self.local_ps = [["Game A", 600, [], 1], ["Game B", 300, ["P", "Q"], 0]]
        self.cache = cache_dir / "sheet.xlsx"
        self.conflict_ps = [["Game A", 600, ["P"], 1], ["Game B", 300, ["Q"], 0]]

    def write_conflict(self):
        write_source(self.cache, self.year, [
            ("Game A", 10, "ソロ", "P"),
            ("Game B", 5, "", "Q"),
        ])
        return parse_rows(self.local, self.year)

    def test_bad_cache_does_not_affect_local_build(self):
        self.cache.write_bytes(b"not an xlsx")
        for sources in ({"2099": str(self.local)}, None):
            rows = parse_rows(self.local, self.year)
            with segment_env(self.root):
                self.assertEqual(Path(seg.SHEET_CACHE), self.cache)
                seg.enrich_shards({}, {self.year: rows}, game_stats.seconds, sources=sources)
            self.assertEqual(rows[0]["ps"], self.local_ps)

    def test_conflicting_cache_does_not_affect_local_build(self):
        self.write_conflict()
        for sources in ({"2099": str(self.local)}, None):
            rows = parse_rows(self.local, self.year)
            with segment_env(self.root):
                self.assertEqual(Path(seg.SHEET_CACHE), self.cache)
                seg.enrich_shards({}, {self.year: rows}, game_stats.seconds, sources=sources)
            self.assertEqual(rows[0]["ps"], self.local_ps)

    def test_explicit_source_selection_wins(self):
        rows = self.write_conflict()
        with segment_env(self.root, KZ_GAME_SEGMENT_SHEET=str(self.cache),
                         KZ_GAME_SEGMENT_SOURCES=json.dumps({self.year: str(self.local)})):
            seg.enrich_shards({}, {self.year: rows}, game_stats.seconds)
        self.assertEqual(rows[0]["ps"], self.conflict_ps)
        with segment_env(self.root, KZ_GAME_SEGMENT_SHEET=str(self.cache)):
            with self.assertRaises(ValueError):
                seg.enrich_shards({}, {"2098": parse_rows(self.local, self.year)},
                                  game_stats.seconds, sources={"2098": str(self.local)})

    def test_google_sheet_map_uses_download_for_selected_year_only(self):
        rows_2099 = self.write_conflict()
        local_2098 = self.root / "kzhdata" / "葛葉仓库2098.xlsx"
        write_source(local_2098, "2098", [
            ("Game C", 10, "", "P"),
            ("Game D", 5, "", "Q"),
        ])
        rows_2098 = parse_rows(local_2098, "2098")
        build_env = B.segment_source_env(
            {"2099": self.cache, "2098": local_2098},
            base_env={"KEEP": "1"},
        )
        self.assertEqual(build_env["KEEP"], "1")
        payload = json.loads(build_env[B.SEGMENT_SOURCES_ENV])
        self.assertEqual(Path(payload["2099"]), self.cache.resolve())
        self.assertEqual(Path(payload["2098"]), local_2098.resolve())
        with segment_env(self.root,
                         KZ_GAME_SEGMENT_SOURCES=build_env[B.SEGMENT_SOURCES_ENV]):
            seg.enrich_shards({}, {"2099": rows_2099, "2098": rows_2098},
                              game_stats.seconds)
        self.assertEqual(rows_2099[0]["ps"], self.conflict_ps)
        self.assertEqual(rows_2098[0]["ps"], [
            ["Game C", 600, ["P"], 0],
            ["Game D", 300, ["Q"], 0],
        ])

    def test_mismatched_source_stops_build(self):
        other = self.root / "kzhdata" / "other.xlsx"
        write_source(other, self.year, [
            ("Wrong Game", 10, "", "P"),
            ("Game B", 5, "", "Q"),
        ])
        rows = parse_rows(self.local, self.year)
        with segment_env(self.root):
            with self.assertRaisesRegex(ValueError, "No source workbook exactly matches"):
                seg.enrich_shards({}, {self.year: rows}, game_stats.seconds,
                                  sources={self.year: str(other)})

    def test_whole_solo_mismatch_rejected_both_directions(self):
        year = "2097"
        blank = self.root / "kzhdata" / "blank.xlsx"
        solo = self.root / "kzhdata" / "solo.xlsx"
        write_source(blank, year, [
            ("Game A", 10, "", ""),
            ("Game B", 5, "", "P"),
        ])
        write_source(solo, year, [
            ("Game A", 10, "ソロ", ""),
            ("Game B", 5, "", "P"),
        ])
        sid = f"{year}-01-01-01"
        cases = [(blank, solo, None, 0, 1), (solo, blank, 1, 1, 0)]
        for canonical_source, override, expected_solo, canonical_solo, source_solo in cases:
            rows = parse_rows(canonical_source, year)
            self.assertEqual(rows[0].get("solo"), expected_solo)
            self.assertEqual(rows[0]["r"], ["P"])
            self.assertEqual(rows[0]["m"], 15.0)
            self.assertEqual(rows[0]["c"], "Game A")
            with segment_env(self.root, KZ_GAME_SEGMENT_SHEET=str(override)):
                with self.assertRaises(ValueError) as caught:
                    seg.enrich_shards({}, {year: rows}, game_stats.seconds)
            msg = str(caught.exception)
            self.assertIn(f"Whole-stream solo mismatch for {sid}", msg)
            self.assertIn(str(override), msg)
            self.assertIn(f"generated shard solo={canonical_solo}", msg)
            self.assertIn(f"source {override} solo={source_solo}", msg)
            self.assertFalse(any("ps" in row for row in rows))

    def test_shared_whole_solo_rule_covers_build_flags(self):
        rows = [
            {"k": "live", "r": [], "e": "", "_has_e": 0, "_solo": 0},
            {"k": "live", "r": ["P"], "e": "", "_has_e": 0, "_solo": 0},
            {"k": "live", "r": ["P"], "e": "ソロ", "_has_e": 0, "_solo": 1},
            {"k": "live", "r": [], "e": "", "_has_e": 1, "_solo": 0},
            {"k": "live", "r": [], "e": "", "_has_e": 0, "_solo": 0, "_non_solo": 1},
            {"k": "clip", "r": ["P"], "e": "ソロ", "_has_e": 1, "_solo": 1, "solo": 1},
        ]
        B.apply_whole_stream_solo(rows)
        self.assertEqual([bool(r.get("solo")) for r in rows],
                         [True, False, True, False, False, False])
        self.assertEqual(rows[-1]["r"], [])

    def test_missing_source_stops_build(self):
        rows = parse_rows(self.local, self.year)
        missing = self.root / "missing.xlsx"
        build_env = B.segment_source_env({self.year: missing})
        with segment_env(self.root,
                         KZ_GAME_SEGMENT_SOURCES=build_env[B.SEGMENT_SOURCES_ENV]):
            with self.assertRaisesRegex(ValueError, "Configured segment source workbook is missing"):
                seg.enrich_shards({}, {self.year: rows}, game_stats.seconds)
        with segment_env(self.root):
            with self.assertRaisesRegex(ValueError, "Local segment source workbook is missing"):
                seg.enrich_shards({}, {"2098": rows}, game_stats.seconds)

    def test_build_helpers_passes_actual_source_map(self):
        env = B.segment_source_env(
            {"2099": self.cache, "2098": self.local},
            base_env={"KEEP": "1"},
        )
        self.assertEqual(env["KEEP"], "1")
        payload = json.loads(env[B.SEGMENT_SOURCES_ENV])
        self.assertEqual(Path(payload["2099"]), self.cache.resolve())
        self.assertEqual(Path(payload["2098"]), self.local.resolve())


if __name__ == "__main__":
    unittest.main()
