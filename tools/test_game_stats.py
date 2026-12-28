"""Offline regression tests for duration splitting and the generated game statistics."""
import json
import re
import unittest
from pathlib import Path
from game_stats import aggregate, content_seconds, game_participant_seconds, read_value, seconds, rebuild

DATA = Path(__file__).resolve().parents[1] / "site" / "assets" / "data"


def load_rows():
    index, _ = read_value((DATA / "streams.js").read_text(), "streamsMeta")
    rows = []
    for year in index["years"]:
        text = (DATA / f"streams-{year}.js").read_text()
        rows.extend(json.loads(re.search(r'\)\["' + str(year) + r'"\] = (\[.*\]);', text).group(1)))
    return rows, index["years"]


class GameStatsTest(unittest.TestCase):
    def test_recorded_example(self):
        row = next(s for s in load_rows()[0] if s["i"] == "2026-01-01-01")
        self.assertEqual(content_seconds(row), {"League of Legends":11265,"Codenames":2293})

    def test_repeated_and_unlabelled_segments(self):
        row = {"c":"A","m":100,"g":[{"c":"B","m":20},{"c":"A","m":10},{"m":5},{"c":"B","m":15},{"c":"C"}]}
        self.assertEqual(content_seconds(row), {"A":3900,"B":2100,"C":0})

    def test_bad_data_stops_build(self):
        with self.assertRaises(ValueError):
            content_seconds({"i":"bad","c":"A","m":1,"g":[{"c":"B","m":2}]})

    def test_counts_and_monthly_are_by_game_not_segment(self):
        rows = [
            {"d":"2026-01-01","c":"A","m":180,"k":"live","r":["P","Q"],"g":[{"c":"B","m":60},{"c":"A","m":30},{"c":"B","m":30}],"ps":[["A",3600,["P"]],["B",3600,["Q"]],["A",1800,["P"]],["B",1800,["P","Q"]]]},
            {"d":"2026-02-01","c":"雑談","m":90,"k":"live","r":[],"g":[{"c":"B","m":60}],"ps":[["雑談",1800,[]],["B",3600,[]]]},
            {"d":"2026-02-03","c":"A","m":300,"k":"clip","r":[],"g":[]},
        ]
        _, details, monthly = aggregate(rows, ["2026"])
        by_name = {g["n"]:g for g in details}
        self.assertEqual(by_name["A"]["y"]["2026"], [1,1.5])
        self.assertEqual(by_name["B"]["y"]["2026"], [2,2.5])
        self.assertEqual(by_name["B"]["p"], [{"n":"Q","s":1,"h":1.5},{"n":"P","s":1,"h":0.5}])
        self.assertEqual(monthly["2026"]["a"][0], ["A",1.5])
        self.assertEqual(monthly["2026"]["a"][1], ["B",1.0])

    def test_actual_source_participants_are_not_assigned_to_other_games(self):
        row = next(s for s in load_rows()[0] if s["i"] == "2025-06-12-02")
        times = game_participant_seconds(row, content_seconds(row))
        self.assertEqual(times["Civilization VII"]["らいじん"], 9283)
        self.assertEqual(times["Grand Theft Auto V"]["らいじん"], 5719)
        self.assertNotIn("ふらんしすこ", times["Civilization VII"])
        self.assertEqual(times["Grand Theft Auto V"]["ふらんしすこ"], 0)

    def test_merged_participant_cells_and_empty_row(self):
        from openpyxl import Workbook
        from segment_participants import source_segments
        wb = Workbook()
        ws = wb.active
        ws.cell(2,3,"A"); ws.cell(2,4,10); ws.cell(2,6,"P")
        ws.cell(3,3,"B"); ws.cell(3,4,20)
        ws.merge_cells("F2:F3")
        ws.cell(4,3,"B"); ws.cell(4,4,5)
        out = source_segments(ws,{"_rows":[2,3,4]},
                              {"i":"merged","v":"","c":"A","m":35,"r":["P"]},seconds)
        self.assertEqual(out,[["A",600,["P"]],["B",1200,["P"]],["B",300,[]]])
        wb.close()

    def test_all_source_durations_conserved_and_outputs_current(self):
        rows, _ = load_rows()
        for row in rows:
            self.assertEqual(sum(content_seconds(row).values()), seconds(row.get("m")), row["i"])
        rebuild(check=True)


if __name__ == "__main__":
    unittest.main()
