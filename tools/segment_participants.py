"""Preserve the per-row game/participant information in the exported stream data.

The source parser intentionally emits stream-level r and segment content/time g.
Re-read only the selected source workbook's month rows, using the same parser
and name corrections, and check every record against the generated shard before
adding ps: [content, seconds, participants] for multi-row streams.
"""
import json
import os
import re
from pathlib import Path

from build_site import (
    DATA_DIR, SHEET_CACHE, apply_stream_corrections, corrected_game, game_name,
    infer_sheet_year, load_stream_corrections, load_workbook, norm, num,
    parse_month_sheet, split_names,
)

MONTH = re.compile(r"^\d{6}(?:~\d{2})?$")


def source_segments(ws, record, canonical, seconds):
    merged = {}
    for rng in ws.merged_cells.ranges:
        if rng.min_row == rng.max_row:
            continue
        for col in (3, 6):
            if rng.min_col <= col <= rng.max_col:
                for r in range(rng.min_row, rng.max_row + 1):
                    merged[(r, col)] = (rng.min_row, rng.min_col)

    def value(r, c):
        cell = ws.cell(r, c)
        if cell.value is not None:
            return cell.value
        if (r, c) in merged:
            return ws.cell(*merged[(r, c)]).value
        return None

    # The first row's primary content may have a whole-record correction.
    current = canonical.get("c") or "未分類"
    parts = []
    for i, r in enumerate(record["_rows"]):
        c = norm(value(r, 3))
        if i and c:
            current = corrected_game(canonical.get("v"), game_name(c))
        duration = num(ws.cell(r, 4).value)
        participants = split_names(value(r, 6))
        parts.append([current.strip() or "未分類", seconds(duration), participants])
    # Original source minutes are rounded in the generated shard; preserve its
    # total exactly, correcting at most one second of independent rounding.
    total = seconds(canonical.get("m"))
    delta = total - sum(p[1] for p in parts)
    if abs(delta) > 1:
        raise ValueError(f"Source segment duration mismatch for {canonical['i']}")
    # Use the same primary-remainder rule as game_stats.content_seconds.
    remainder = total - sum(p[1] for p in parts[1:])
    if remainder < 0:
        for p in reversed(parts[1:]):
            if p[1] > 0:
                p[1] += remainder
                break
        remainder = 0
    parts[0][1] = remainder
    if any(n not in canonical["r"] for _, _, names in parts for n in names):
        raise ValueError(f"Source segment participants differ for {canonical['i']}")
    return parts


def read_candidate(path, year, canonical_rows, seconds):
    wb = load_workbook(path)
    try:
        records = []
        month_keys = sorted((int(name[4:6]), name) for name in wb.sheetnames
                            if MONTH.fullmatch(name) and name[:4] == str(year))
        for month, name in month_keys:
            got, _, _ = parse_month_sheet(wb[name], int(year), month, {"anomalies": []}, name)
            records.extend(got)
        apply_stream_corrections(records, load_stream_corrections())
        by_id = {r["i"]: r for r in records}
        if len(by_id) != len(canonical_rows) or len(records) != len(by_id):
            return None
        result = {}
        for canonical in canonical_rows:
            raw = by_id.get(canonical["i"])
            if raw is None:
                return None
            # Check identities, categories, minute values and named participants,
            # not merely ordinal IDs, since source rows can be inserted/reordered.
            if any(raw[k] != canonical[k] for k in ("d", "t", "u", "c", "g", "k")):
                return None
            if seconds(raw["m"]) != seconds(canonical["m"]):
                return None
            if ([] if raw["k"] == "clip" else raw["r"]) != canonical["r"]:
                return None
            if canonical["k"] == "live" and len(raw["_rows"]) > 1:
                result[canonical["i"]] = source_segments(wb[raw["_sheet"]], raw, canonical, seconds)
        return result
    finally:
        wb.close()


def cache_candidate():
    explicit = os.environ.get("KZ_GAME_SEGMENT_SHEET")
    path = Path(explicit or SHEET_CACHE)
    if explicit and not path.is_absolute():
        path = Path(DATA_DIR).parent / path
    if not path.is_file():
        if explicit:
            raise ValueError(f"Configured segment workbook is missing: {path}")
        return None, None, False
    wb = load_workbook(path)
    try:
        return path, str(infer_sheet_year(wb)), bool(explicit)
    finally:
        wb.close()


def enrich_shards(index, rows_by_year, seconds):
    cache, cache_year, explicit = cache_candidate()
    if explicit and cache_year not in rows_by_year:
        raise ValueError(f"Configured segment workbook year {cache_year} is not in the generated archive")
    for year, rows in rows_by_year.items():
        local = Path(DATA_DIR) / f"葛葉仓库{year}.xlsx"
        if explicit and cache_year == year:
            candidates = [cache]
        else:
            candidates = [p for p in (local, cache if cache_year == year else None)
                          if p is not None and p.is_file()]
        matches = []
        for path in candidates:
            matched = read_candidate(path, year, rows, seconds)
            if matched is not None:
                matches.append((path, matched))
        if not matches:
            raise ValueError(f"No source workbook exactly matches generated {year} stream shard")
        selected, segments = matches[0]
        if any(data != segments for _, data in matches[1:]):
            raise ValueError(f"Ambiguous segment participants in {year}; set KZ_GAME_SEGMENT_SHEET to the workbook used for the build")
        for row in rows:
            row.pop("ps", None)
            if row["i"] in segments:
                row["ps"] = segments[row["i"]]
        print(f"Segment participants {year}: {len(segments)} multi-row records ({selected.name})")
    index["segmentParticipants"] = True
