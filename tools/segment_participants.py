"""Preserve the per-row game/participant information in the exported stream data.

The source parser intentionally emits stream-level r and segment content/time g.
Re-read only the selected source workbook's month rows, using the same parser
and name corrections, and check every record against the generated shard before
adding ps entries for multi-row streams. Each entry has four fields:
[content, seconds, participants, explicit_solo]. explicit_solo is 1 only when
the source row (E/F) explicitly marks ソロ; 0 keeps a blank unknown row distinct
from an explicitly solo row. Whole-record solo records without per-row markers
are confirmed by build_site's solo flag instead.
"""
import json
import os
import re
from pathlib import Path

from build_site import (
    DATA_DIR, SEGMENT_SOURCES_ENV, apply_stream_corrections, corrected_game,
    game_name, infer_sheet_year, is_explicit_solo, is_whole_stream_solo,
    load_stream_corrections, load_workbook, norm, num, parse_month_sheet, split_names,
)

MONTH = re.compile(r"^\d{6}(?:~\d{2})?$")


def source_segments(ws, record, canonical, seconds):
    merged = {}
    for rng in ws.merged_cells.ranges:
        if rng.min_row == rng.max_row:
            continue
        for col in (3, 5, 6):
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
        raw_e, raw_f = value(r, 5), value(r, 6)
        participants = split_names(raw_f)
        explicit_solo = 1 if (is_explicit_solo(raw_e) or is_explicit_solo(raw_f)) else 0
        parts.append([current.strip() or "未分類", seconds(duration), participants, explicit_solo])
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
    if any(n not in canonical["r"] for _, _, names, _ in parts for n in names):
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
            raw_solo = is_whole_stream_solo(raw)
            canonical_solo = bool(canonical.get("solo"))
            if raw_solo != canonical_solo:
                raise ValueError(
                    f"Whole-stream solo mismatch for {canonical['i']}: "
                    f"generated shard solo={int(canonical_solo)}, "
                    f"source {path} solo={int(raw_solo)}"
                )
            if canonical["k"] == "live" and len(raw["_rows"]) > 1:
                result[canonical["i"]] = source_segments(wb[raw["_sheet"]], raw, canonical, seconds)
        return result
    finally:
        wb.close()


def _resolve_path(value):
    path = Path(value)
    if not path.is_absolute():
        path = Path(DATA_DIR).parent / path
    return path


def load_source_map():
    raw = os.environ.get(SEGMENT_SOURCES_ENV)
    if not raw:
        return {}
    try:
        payload = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise ValueError(f"Invalid {SEGMENT_SOURCES_ENV} mapping: {exc}") from exc
    if not isinstance(payload, dict):
        raise ValueError(f"Invalid {SEGMENT_SOURCES_ENV} mapping: expected an object")
    out = {}
    for year, source in payload.items():
        if not isinstance(source, (str, os.PathLike)) or not str(source).strip():
            raise ValueError(f"Invalid source workbook for {year} in {SEGMENT_SOURCES_ENV}")
        out[str(year)] = _resolve_path(source)
    return out


def cache_candidate():
    explicit = os.environ.get("KZ_GAME_SEGMENT_SHEET")
    if not explicit:
        return None, None, False
    path = _resolve_path(explicit)
    if not path.is_file():
        raise ValueError(f"Configured segment workbook is missing: {path}")
    wb = load_workbook(path)
    try:
        return path, str(infer_sheet_year(wb)), bool(explicit)
    finally:
        wb.close()


def enrich_shards(index, rows_by_year, seconds, sources=None):
    cache, cache_year, explicit = cache_candidate()
    if explicit and cache_year not in rows_by_year:
        raise ValueError(f"Configured segment workbook year {cache_year} is not in the generated archive")
    source_map = load_source_map() if sources is None else {
        str(year): _resolve_path(path) for year, path in sources.items()
    }
    for raw_year, rows in rows_by_year.items():
        year = str(raw_year)
        # Priority: explicit single-year override, this build's source mapping,
        # then the local year workbook. Each year has exactly one source.
        if explicit and cache_year == year:
            selected = cache
        elif year in source_map:
            selected = source_map[year]
            if not selected.is_file():
                raise ValueError(f"Configured segment source workbook is missing for {year}: {selected}")
        else:
            selected = Path(DATA_DIR) / f"葛葉仓库{year}.xlsx"
            if not selected.is_file():
                raise ValueError(f"Local segment source workbook is missing for {year}: {selected}")
        segments = read_candidate(selected, year, rows, seconds)
        if segments is None:
            raise ValueError(f"No source workbook exactly matches generated {year} stream shard: {selected}")
        for row in rows:
            row.pop("ps", None)
            if row["i"] in segments:
                row["ps"] = segments[row["i"]]
        print(f"Segment participants {year}: {len(segments)} multi-row records ({selected.name})")
    index["segmentParticipants"] = True
