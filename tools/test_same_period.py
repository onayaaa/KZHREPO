# -*- coding: utf-8 -*-
"""Targeted offline checks for 2023+ same-period linkage truncation."""
import datetime
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import build_site as b  # noqa: E402


def test_pure_helpers():
    assert b._eval_arith_expr("(SUMIFS)") is None
    assert b._eval_arith_expr("(=0.4)") is None
    assert abs(b._eval_arith_expr("=(10-8)/60") - (2.0 / 60.0)) < 1e-12
    # Excel wildcard: ~ escapes the next wildcard character
    assert not b._crit_match("*ふ~ど*", "ふ~ど", excel_wildcards=True)
    assert b._crit_match("*ふ~ど*", "ふ~ど")
    assert b._crit_match("<>*公式切り抜き*", "案件", excel_wildcards=True)
    cuts = b.same_period_cutoff_dates([2023, 2024], "2024-02-29")
    assert cuts[2023] == datetime.date(2023, 2, 28)
    assert cuts[2024] == datetime.date(2024, 2, 29)
    print("pure helpers ok")


def test_local_workbooks():
    for year in range(2023, 2027):
        path = os.path.join(ROOT, "kzhdata", "葛葉仓库{}.xlsx".format(year))
        wb = b.load_workbook(path)
        wbf = b.load_workbook_formulas(path)
        try:
            sname = next(n for n in wb.sheetnames if n.startswith("联动"))
            ws, wsf = wb[sname], wbf[sname]
            month_rows = {
                "{}{:02d}".format(year, m): b.collect_month_rows(
                    wb["{}{:02d}".format(year, m)], year, m)
                for m in range(1, 13)
                if "{}{:02d}".format(year, m) in wb.sheetnames
            }
            by_row = {
                sh: {row["r"]: row for row in rows}
                for sh, rows in month_rows.items()
            }
            checked = 0
            cutoff = datetime.date(year, 12, 24)
            has_after_cutoff = False
            for r in range(2, ws.max_row + 1):
                name = b.norm_name(ws.cell(r, 1).value)
                if not name or name in ("ソロ", "コラボ"):
                    continue
                for m in range(1, 13):
                    col = m + 1
                    cached = b.num(ws.cell(r, col).value)
                    fv = wsf.cell(r, col).value
                    if not isinstance(fv, str) and hasattr(fv, "text"):
                        fv = fv.text
                    if not (isinstance(fv, str) and fv.startswith("=")
                            and "sumifs" in fv.lower()):
                        continue
                    plan = b._compile_sumifs_plan(fv, ws, r, wb)
                    assert plan is not None, (year, name, m, fv[:120])
                    val, _ = b._eval_sumifs_plan(plan, month_rows, by_row)
                    assert val is not None and cached is not None, (year, name, m)
                    assert abs(val - cached) <= 1e-5, (year, name, m, val, cached)
                    checked += 1
                    if m == 12:
                        cut_val, after = b._eval_sumifs_plan(
                            plan, month_rows, by_row, cutoff_date=cutoff)
                        if after:
                            has_after_cutoff = True
                            # 当前口径下截止月不存在“常数校正 + 跨截止日命中行”歧义
                            assert abs(float(plan.get("adjustment") or 0.0)) < 1e-9, (
                                year, name, m, fv[:120])
                        assert cut_val is not None
            assert checked > 0
            if year in (2024, 2025, 2026):
                assert has_after_cutoff
            print("workbook {} formula plans ok ({})".format(year, checked))
        finally:
            try:
                wbf.close()
            except Exception:
                pass
            wb.close()


def test_segment_date_inheritance():
    path = os.path.join(ROOT, "kzhdata", "葛葉仓库2026.xlsx")
    wb = b.load_workbook(path)
    try:
        ws = wb["202612"]
        rows = {row["r"]: row for row in b.collect_month_rows(ws, 2026, 12)}
        seg_r = next(
            r for r in range(2, ws.max_row + 1)
            if ws.cell(r, 1).value is None and b.num(ws.cell(r, 4).value) is not None
        )
        prev_day = next(
            int(ws.cell(rr, 1).value)
            for rr in range(seg_r - 1, 1, -1)
            if b.num(ws.cell(rr, 1).value) is not None
        )
        assert rows[seg_r]["d"] == datetime.date(2026, 12, prev_day)
        # 截止日由实际直播记录决定，月底的空日期占位行不能延后截止日。
        streams, _, _ = b.parse_month_sheet(ws, 2026, 12, {"anomalies": []})
        last_content = datetime.date.fromisoformat(max(s["d"] for s in streams))
        assert not any(
            row["d"] > last_content
            and any(b.norm(row["v"].get(c)) != "" for c in (2, 3, 4, 5, 6, 7))
            for row in rows.values()
        )
        print("segment date inheritance ok")
    finally:
        wb.close()


if __name__ == "__main__":
    test_pure_helpers()
    test_segment_date_inheritance()
    test_local_workbooks()
    print("all same-period checks ok")
