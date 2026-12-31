# -*- coding: utf-8 -*-
"""
kzhdata/葛葉仓库YYYY.xlsx + 线上 Google 表格 -> site/assets/data/*.js

年份自动识别：读 kzhdata/ 下所有「葛葉仓库YYYY.xlsx」，--google-sheet 时
再按表格里的月份表名（如 202701）识别线上年册，两者合并。换年只需改表格内容。

用法:
  <bundled-python> tools/build_site.py
  <bundled-python> tools/build_site.py --google-sheet   # 线上年册从 Google 表格下载（CI 用）

说明（中文）:
- 只读原 xlsx，不修改任何源文件。
- 输出为经典脚本（window.KZ.xxx = ...），这样 site/index.html 用 file:// 直接打开也能工作
  （file:// 下 fetch 会被 CORS 拦截）。
- 所有中文/日文日志写入 site/assets/data/build-report.txt（UTF-8），
  因为 Windows 控制台是 GBK，直接 print 会 UnicodeEncodeError。
"""
import concurrent.futures
# (base restored from build_original.py reference)
import ast
import calendar
import datetime
import html as htmlmod
import json
import os
import random
import re
import sys
import subprocess
import time
import traceback
import unicodedata
import urllib.error
import urllib.request
from collections import Counter, OrderedDict, defaultdict
from urllib.parse import urlencode, urljoin, urlsplit

try:
    import openpyxl
except ImportError:  # pragma: no cover - 環境依存のセットアップ案内
    raise SystemExit(
        "openpyxl が見つかりません。次のどちらかで入れてから再実行してください:\n"
        "\n"
        "    python -m pip install openpyxl\n"
        "\n"
        "  pip が使えない環境なら、DSH 同梱の python（openpyxl 3.1 入り）で同じコマンドを実行できます:\n"
        "    \"<DSH_INSTALL>\\dsh-runtimes\\dsh-primary-runtime\\dependencies\\python\\python.exe\" tools\\build_site.py\n"
    )

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT, "kzhdata")
OUT_DIR = os.path.join(ROOT, "site", "assets", "data")
SITE_DIR = os.path.join(ROOT, "site")
# canonical / og:url / sitemap で使う公開 URL。自定义域名に切り替えたらここも直す。
SITE_URL = "https://kzhrepo.vercel.app/"
GOODS_CACHE = os.path.join(ROOT, "tools", "og-images.json")
GOODS_CACHE_LEGACY = os.path.join(ROOT, "tools", "goods-images.json")
# 播放量（YouTube Data API v3）：运行时缓存，已 gitignore；CI 由 actions/cache 延续。
VIEWS_CACHE = os.path.join(ROOT, ".cache", "yt-views.json")
YT_API_URL = "https://www.googleapis.com/youtube/v3/videos"
YT_VIEWS_TTL = 6 * 3600  # 全量刷新间隔（秒）
YT_VIEWS_BATCH = 50  # videos.list 单次 id 上限
# 大会の再生リスト一覧：构建时抓一次，写 tools/playlists.json（入库，与 og-images.json 同扱い）。
# 112 件の大会が再生リストを持つ（2026-12 時点）。API キー不要の innertube browse を使う。
# CI は actions/cache の結果を .cache/playlists.json に置き、読み込み時にエントリ単位で
# ts が新しい方を採用する（CI の古いキャッシュがコミット済みの新しいキャッシュを上書きしないように）。
PLAYLISTS_CACHE = os.path.join(ROOT, "tools", "playlists.json")
PLAYLISTS_CI_CACHE = os.path.join(ROOT, ".cache", "playlists.json")
PLAYLISTS_TTL = 86400
STREAM_CORRECTIONS = os.path.join(ROOT, "tools", "stream_corrections.json")
INNERTUBE_URL = "https://www.youtube.com/youtubei/v1/browse"
INNERTUBE_KEY = "AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8"
INNERTUBE_CLIENT = {
    "clientName": "WEB",
    "clientVersion": "2.20240726.00.00",
    "hl": "ja",
    "gl": "JP",
}
PLAYLISTS_MAX_PAGES = 6  # 1 回の browse で 100 件前後。超过时用 continuation 追加取得。
REPORT = []

# 线上年册数据源：公開 Google 表格（--google-sheet 时才下载）
# 年份不写死：按表格里的月份表名（如 202701）自动识别，次年只需替换表格内容。
GOOGLE_SHEET_URL = (
    "https://docs.google.com/spreadsheets/d/"
    "1pWLb5vEkgbNesi2qKxTSWMYunSdbv8x41NNeivHFZ9k/export?format=xlsx"
)
SHEET_CACHE = os.path.join(ROOT, ".cache", "sheet.xlsx")
SEGMENT_SOURCES_ENV = "KZ_GAME_SEGMENT_SOURCES"
GOOGLE_SHEET_REQUIRED = (
    "概要", "歌", "大会企画", "グッズ&イベント", "直播合集", "订阅推移", "直播时间",
)


def log(line=""):
    REPORT.append(line)


def norm(s):
    """名称归一化：NFC、去零宽字符、折叠空白。"""
    if s is None:
        return ""
    s = str(s)
    s = s.replace("\u200b", "").replace("\u202a", "").replace("\u202c", "")
    s = s.replace("\xa0", " ").replace("\u3000", " ")
    s = unicodedata.normalize("NFC", s)
    return re.sub(r"\s+", " ", s).strip()


# 人名の表記ゆれ（左＝ゆれ、右＝正）。中点は norm_name() で全角に寄せた後の形で書く。
# 追加するときは「同じ人か」を必ず確認する（別人を混ぜると統計が壊れる）。
NAME_ALIASES = {
    # 大小文字・全角半角・空白
    "ceros": "Ceros",
    "Day１": "Day1",
    "Alelu": "あれる",
    "alelu": "あれる",
    "Ｒａｓ": "Ras",
    "RAS": "Ras",
    "Ta1yo": "ta1yo",
    "Pinky": "pinky",
    "Vuelo": "vuelo",
    "kamito": "Kamito",
    "wokka": "Wokka",
    "pepper": "Pepper",
    "H1NAN": "H1NaN",
    "ＣＲおじじ": "CRおじじ",
    "Ha Yun": "HaYun",
    "Go_Tsukishima": "GoTsukishima",
    # 記号・長音・残留括弧
    "ウル＝ケン・ノース": "ウル=ケン・ノース",
    "フレン・Ｅ・ルスタリオ": "フレン・E・ルスタリオ",
    "ふ~ど": "ふ～ど",
    "り-り": "りーり",
    "コーサカ)": "コーサカ",
    "ハメコ": "ハメコ。",
    "(三枝明那)": "三枝明那",
    # 正式名の統一（旧名・表記ゆれは検索用に残す）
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
    # 誤記
    "げっつん": "けっつん",
    "天唄サル": "天唄サウ",
    "だるまいずごっと": "だるまいずごっど",
    "ビーナッツくん": "ピーナッツくん",
    "tekera": "takera",
    "MATHER3": "MOTHER3",
    "白河しろせ": "白河しらせ",
    "ソフィア・バレンタイン": "ソフィア・ヴァレンタイン",
    "Eurience": "Euriece",
    "shomaru7": "syomaru7",
    # 漢字・ローマ字の併記
    "釈迦": "SHAKA",
    "SYAKA": "SHAKA",
    "エリーラ・ペンドラ": "Elira Pendora",
    # 略称・活動名の新旧
    "スタンミじゃぱん": "スタンミ",
    "スタンミジャパン": "スタンミ",
    "しんじ": "しんじさん",
    "まさのり": "まさのりch",
    "DJ": "DJFoy",
    "Foy": "DJFoy",
    "おじじ": "CRおじじ",
    # 同じ人の活動名違い（本名・別名）
    "StylishNoob": "関優太",
    "トナカイト": "ヘンディー",
    "ウォッカ": "Wokka",
    "ましろ": "ましろ爻",
    # カタカナ表記とローマ字表記（にじさんじ EN/KR など）
    "ヴォックス・アクマ": "Vox Akuma",
    "ハユン": "HaYun",
    "ミン・スハ": "Min Suha",
    "オ・ジユ": "Oh Jiyu",
    "ヤン・ナリ": "Yang Nari",
    "ミスタ・リアス": "Mysta Rias",
    "エナー・アールウェット": "Enna Alouette",
    "アスター": "Aster Arcadia",
    "アルカディア": "Aster Arcadia",
    "セレン龍月": "Selen Tatsuki",
    "ボンニフィエール": "Bonnivier Pranaja",
    "プラナジャ": "Bonnivier Pranaja",
    # 注記・截断の掃除（表記ゆれではなく、セルに混ざった残骸）
    "UMA(しかさん)": "UMA",
    "ケリン(録音)": "ケリン",
    "MATE(アンジョー": "アンジョー",
    # 同じ人の打ち間違い（MOTHER4 は MOTHER3 の誤記）
    "MOTHER4": "MOTHER3",
    # 同じ出演者の別表記。集計時に表示名が変わらないように固定する。
    "obo": "おぼ",
    "きなこ": "kinako",
    "フランシスコ": "ふらんしすこ",
    "バニラ": "VanilLa",
    "ゆたぽん": "Yutapon",
    "セフィナ": "Seffyna",
    "西園ちぐさ": "西園チグサ",
    "かわせ": "カワセ",
    "ヒカキン": "HIKAKIN",
    "白上ふぶき": "白上フブキ",
    "島崎信長": "島﨑信長",
    "ボブサップエイム": "BobSappAim",
    "MARUTAKE": "まるたけ",
    "ooharaMEN": "おおはらMEN",
    "hameko": "ハメコ。",
    "Seoldam": "ソルダム",
    "甲賀流忍者！ぽんぽこ": "ぽんぽこ",
    "御子神ことね": "御子神琴音",
    "御庭": "御庭そと",
    "インクルード": "include",
    "Arthur": "アーサー",
    "shinji": "しんじさん",
    "ささ": "Sasatikk",
    "sasa": "Sasatikk",
    "クラッチ": "Clutch_Fi",
    "yuhi": "Yuhi",
    "ねすてぃ": "ねすてぃー",
    "YY": "わいわい",
    "扇名いだ": "おうぎないだ",
    "うのらび": "卯埜らび",
    "うしおなゆた": "羽汐なゆた",
    "ヌンボラ": "BoraNun",
    "あかりん": "夢野あかり",
    "KH": "Killin9Hit",
    "リテイルローのおじさん": "CRおじじ",
    "ぎるる": "ギルくん",
}

# 1 セルに複数名が入ってしまったもの（分割して別々のコラボ相手として数える）
NAME_SPLITS = {
    "叶 夢追翔": ("叶", "夢追翔"),
    # 不明な 2 名は捨てて、判明している 叶 だけを残す
    "叶 ？ ？": ("叶",),
    # 区切り記号が抜けて 2 人分がつながったセル
    "セレン龍月ボンニフィエール・プラナジャ": ("Selen Tatsuki", "Bonnivier Pranaja"),
    "アーサーうるか": ("アーサー", "うるか"),
    # 組合名・連結名は構成する個人に分解する（組合名自体は人物にしない）
    "MonsterZ": ("アンジョー", "コーサカ"),
    "MonsterZ MATE": ("アンジョー", "コーサカ"),
    "MATE(アンジョー/コーサカ)": ("アンジョー", "コーサカ"),
    "めぐみちゃんだよ！VaVa": ("めぐみちゃんだよ！", "VaVa"),
}

# コラボ相手として数えない語（本人・単独・组合名）
SKIP_NAMES = ("葛葉", "ソロ", "コラボ", "自身", "にじさんじ")

# ゲーム名の表記ゆれ（左＝ゆれ、右＝正）。content 列にそのまま適用する。
# 同じゲームの別表記だけを入れる。シリーズの別作品・続編は入れない。
GAME_ALIASES = {
    # 英字名とカタカナ名の併記
    "スプラトゥーン3": "Splatoon3",
    "オーバーウォッチ2": "Overwatch2",
    "マリオカート8 デラックス": "マリオカート8DX",
    "RUST": "Rust",
    "ポケットモンスターシールド": "ポケットモンスター シールド",
    # 誤記・全角半角
    "モンスタハンター：ワールド": "モンスターハンター：ワールド",
    "モンスターハンターワールド：アイスボーン": "モンスターハンター：ワールド",
    "CoD：BO4": "CoD:BO4",
    "COD:MW": "CoD:MW",
    "Overcooked 2": "Overcooked2",
    "PUMMEL PARTY": "Pummel Party",
    "FallGuys": "Fall Guys",
    "AmongUs": "Among Us",
    "ストリートファイターV": "ストリートファイターⅤ",
    "バイオハザードヴィレッジ": "バイオハザード ヴィレッジ",
    "勝利の女神：NIKKE": "勝利の女神:NIKKE",
    "REMATCH": "Rematch",
    "桃太郎電鉄～昭和平成令和も定番!～": "桃太郎電鉄 ～昭和 平成 令和も定番！～",
    # 誤記の修正（別作品は統合しない）
    "CoD:WORZONE": "CoD:WARZONE",
    # シリーズ名の表記統一（VI と VII は別作品なので統合しない）
    "CivilizationVI": "Civilization VI",
    "Sid Meier's Civilization VII": "Civilization VII",
}

# 複数タイトルの配信でも区切りごとに置き換える別名。
GAME_PART_ALIASES = {
    "グランド・セフト・オートV": "Grand Theft Auto V",
    "スマッシュブラザーズSP": "大乱闘スマッシュブラザーズSP",
    "大乱闘スマッシュブラザーズ SPECIAL": "大乱闘スマッシュブラザーズSP",
    "スマブラSP": "大乱闘スマッシュブラザーズSP",
    "ゼルダの伝説 ブレス オブ ザ ワイルド": "ゼルダの伝説 BotW",
    "パワプロ2022": "パワフルプロ野球2022",
    "パワフルプロ野球 栄冠ナイン クロスロード": "栄冠ナイン クロスロード",
    "栄冠クロス": "栄冠ナイン クロスロード",
    "Shadowvers": "Shadowverse",
    "PUBGモバイル": "PUBG MOBILE",
    "デュエル・マスターズプレイズ": "デュエル・マスターズプレイス",
    "オーバークック2": "Overcooked2",
    "漢字でGO": "漢字でGO！",
    "第五人格": "IdentityV",
    "スーパーマリオパーティー": "スーパーマリオパーティ",
    "ツイキャス": "Twitcasting",
}


# 配信単位の誤記のみ修正。人名や続編を全体の別名にしない。
GAME_FIXES = {
    ("c5WQahmR7gw", "叶"): "Apex Legends",
    ("Lio8aHS0HoA", "ストリートファイター7"): "ストリートファイター6",
    ("Lio8aHS0HoA", "ストリートファイター8"): "ストリートファイター6",
}


def game_name(s):
    """単独タイトルと / 区切りの各タイトルを完全一致で統一する。"""
    if s in GAME_ALIASES:
        return GAME_ALIASES[s]
    if "/" not in s:
        return GAME_PART_ALIASES.get(s, s)
    parts = re.split(r"(\s*/\s*)", s)
    for i in range(0, len(parts), 2):
        parts[i] = GAME_PART_ALIASES.get(parts[i], parts[i])
    return "".join(parts)


def corrected_game(video_id, title):
    return GAME_FIXES.get((video_id, title), title)


# 曲名の表記ゆれ（左＝ゆれ、右＝正）。記号の全角/半角違いだけの同一曲を寄せる。
SONG_TITLE_ALIASES = {
    "Fam☆Fam☆Time！": "Fam☆Fam☆Time!",
}


def song_title(v):
    """曲名を正規化する（表記ゆれの統合）。"""
    t = norm(v)
    return SONG_TITLE_ALIASES.get(t, t)


def norm_name(s):
    """人名を正規化する：半角中黒を全角に寄せ、既知の表記ゆれを正しい名前に揃える。

    例: 「エクス･アルビオ」→「エクス・アルビオ」、`ceros` → `Ceros`。
    """
    name = norm(s).replace("\uff65", "\u30fb")
    return NAME_ALIASES.get(name, name)


def split_names(value):
    """拆分联动对象/成员列。"""
    if value is None:
        return []
    s = norm(value)
    if not s:
        return []
    out = []

    def add_name(name):
        if name in SKIP_NAMES:
            return
        if name not in out:
            out.append(name)

    whole = norm_name(s)
    if whole in NAME_SPLITS:
        for name in NAME_SPLITS[whole]:
            add_name(name)
        return out
    parts = re.split(r"[、,，/／;；\n]+", s)
    for p in parts:
        p = norm_name(p)
        if not p:
            continue
        for name in NAME_SPLITS.get(p, (p,)):
            add_name(name)
    return out


def to_date(value):
    if isinstance(value, datetime.datetime):
        return value.date()
    if isinstance(value, datetime.date):
        return value
    if value is None:
        return None
    s = norm(value)
    if not s:
        return None
    m = re.match(r"^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})", s)
    if m:
        try:
            return datetime.date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        except ValueError:
            return None
    return None


def iso(d):
    return d.strftime("%Y-%m-%d") if d else ""


def cell_link(cell):
    try:
        return cell.hyperlink.target if cell.hyperlink else ""
    except Exception:
        return ""


def unwrap_url(url):
    """Google スプレッドシート由来の google.com/url?q=... リダイレクトを展開する。"""
    if not url:
        return ""
    s = str(url).strip()
    if "google.com/url" in s.lower():
        m = re.search(r"[?&]q=([^&]+)", s)
        if m:
            from urllib.parse import unquote

            return unwrap_url(unquote(m.group(1)))
    return s


def canonical_url(url, platform=None, vid=None):
    """リダイレクトを展開し、YouTube は動画 ID から正規 URL を組み立てる。"""
    s = unwrap_url(url)
    if not s:
        return ""
    if platform is None:
        platform, vid = parse_link(s)
    if platform == "youtube" and vid:
        return "https://www.youtube.com/watch?v={}".format(vid)
    return s


def parse_link(url):
    if not url:
        return "other", ""
    u = str(url).strip()
    low = u.lower()
    if "google.com/url" in low or "google.com/url?" in low:
        m = re.search(r"[?&]q=([^&]+)", u)
        if m:
            from urllib.parse import unquote

            return parse_link(unquote(m.group(1)))
    if "youtu.be/" in low:
        vid = u.split("youtu.be/", 1)[1].split("?")[0].split("&")[0].strip("/")
        return "youtube", re.sub(r"[^A-Za-z0-9_-]", "", vid)
    if "youtube.com" in low:
        m = re.search(r"(?:[?&]v=|/shorts/|/embed/|/live/|/v/)([A-Za-z0-9_-]{6,})", u)
        return "youtube", (m.group(1) if m else "")
    if "twitch.tv" in low:
        return "twitch", ""
    if "nicovideo.jp" in low:
        return "niconico", ""
    if "abema.tv" in low:
        return "abema", ""
    if "x.com" in low or "twitter.com" in low:
        return "x", ""
    if "twitcasting.tv" in low:
        return "twitcasting", ""
    if "radiko.jp" in low:
        return "radiko", ""
    if "google.com" in low:
        return "search", ""
    if "instagram.com" in low:
        return "instagram", ""
    if "tiktok.com" in low:
        return "tiktok", ""
    return "web", ""


def classify(content, title):
    c = norm(content)
    t = norm(title)
    if "公式切り抜き" in c:
        return "clip"
    if c == "Shorts" or c.startswith("Shorts"):
        return "short"
    if "切り抜き" in t and c == "":
        return "clip"
    return "live"


# 備考（G 列）から「谁の枠か」だけを取り出す。例:
#   "椎名唯華枠" -> "椎名唯華枠"
#   "Twitch k4sen枠、1:34:05~" -> "k4sen枠"（平台名と开始时刻は出さない）
#   "自枠無 デュオ→ソロ" -> "自枠無"
FRAME_PLATFORM_PREFIX = re.compile(
    r"^\s*(?:Twitch|twitch|YouTube|youtube|ニコニコ|niconico|ABEMA|abema|"
    r"Twitter|X|TwitCasting|twitcasting|Instagram|instagram)\s+"
)
FRAME_TOKEN = re.compile(r"([^\s、,，/／]{1,20}枠)")


def frame_label(note):
    """備考から枠ラベルだけを返す（枠でない備考は空文字）。"""
    s = norm(note)
    if not s or "枠" not in s:
        return ""
    s = FRAME_PLATFORM_PREFIX.sub("", s)
    if s.startswith("自枠無"):
        return "自枠無"
    m = FRAME_TOKEN.search(s)
    return m.group(1) if m else ""


NOTE_FIXES = {
    "ノッブと初\u5171\u6f14": "ノッブと初コラボ",
}


def stream_note(value):
    """统一备注写法：2019 ノッブ 的旧表记改为「ノッブと初コラボ」。"""
    s = norm(value)
    return NOTE_FIXES.get(s, s)


def is_explicit_solo(value):
    """组合/对象栏显式写「ソロ」时视为单人（不把ソロ当人物）。"""
    s = norm(value)
    if not s:
        return False
    if s == "ソロ":
        return True
    return any(norm(p) == "ソロ" for p in re.split(r"[、,，/／;；\n]+", s))


def is_whole_stream_solo(stream):
    """Build-consistent whole-stream solo flag after source corrections/flags."""
    if stream.get("k") == "clip":
        return False
    explicit_solo = bool(stream.get("_solo"))
    has_e = bool(stream.get("_has_e")) or bool(norm(stream.get("e")))
    base_solo = (not has_e) and (not stream.get("r")) and not stream.get("_non_solo")
    return explicit_solo or base_solo


def apply_whole_stream_solo(streams):
    """Apply the normalized whole-stream solo flag and clip partner cleanup."""
    for s in streams:
        if s["k"] == "clip":
            s["r"] = []
            s.pop("solo", None)
            continue
        if is_whole_stream_solo(s):
            s["solo"] = 1


def load_stream_corrections(path=None):
    """读取纳入版本管理的构建期修正数据（按视频ID/日期标题匹配）。"""
    path = path or STREAM_CORRECTIONS
    if not os.path.exists(path):
        return []
    with open(path, "r", encoding="utf-8") as fh:
        data = json.load(fh)
    items = data.get("items") if isinstance(data, dict) else None
    if not isinstance(items, list):
        raise RuntimeError("invalid stream corrections file: {}".format(path))
    return items


def apply_stream_corrections(streams, items, issues=None):
    """把构建期修正应用到解析后的记录；只补空/补缺，不覆盖后续人工更新。

    匹配优先级：稳定 YouTube 视频 ID；无视频 ID 时用日期 + 规范化标题
    （并可用规范化 URL 消歧）。不使用表格行号。
    """
    if issues is None:
        issues = []
    stats = Counter()
    by_vid = defaultdict(list)
    by_dt = defaultdict(list)
    for s in streams:
        if s.get("v"):
            by_vid[s["v"]].append(s)
        by_dt[(s.get("d") or "", s.get("t") or "")].append(s)

    for item in items:
        if not isinstance(item, dict):
            stats["invalid"] += 1
            continue
        vid = norm(item.get("v"))
        date = norm(item.get("d"))
        title = norm(item.get("t"))
        cands = []
        if vid:
            cands = list(by_vid.get(vid) or [])
        if len(cands) != 1:
            dt_cands = list(by_dt.get((date, title)) or [])
            if len(dt_cands) != 1 and item.get("u"):
                want_u = canonical_url(item.get("u"))
                dt_cands = [
                    s for s in streams
                    if s.get("d") == date and s.get("t") == title and s.get("u") == want_u
                ]
            if len(dt_cands) == 1:
                cands = dt_cands
        if len(cands) != 1:
            stats["unmatched"] += 1
            issues.append("修正未匹配（{} {} {}）".format(
                vid or "-", date, (title or "")[:40]))
            continue
        s = cands[0]
        if vid and (s.get("d") != date or s.get("t") != title):
            stats["validated_mismatch"] += 1
            issues.append("修正按视频ID命中但日期/标题与快照不同：{}（{} / {}）".format(
                vid, date, (title or "")[:40]))
        stats["matched"] += 1

        if "content" in item:
            val = game_name(norm(item.get("content")))
            if val:
                if not (s.get("c") or ""):
                    s["c"] = val
                    stats["content_filled"] += 1
                else:
                    # 保留源表/用户后来更新的内容
                    stats["content_kept"] += 1

        if "partners" in item:
            added = 0
            for raw in item.get("partners") or []:
                nm = norm_name(raw)
                if not nm or nm in SKIP_NAMES:
                    continue
                if nm not in s["r"]:
                    s["r"].append(nm)
                    added += 1
            if added:
                stats["partners_added"] += added
                stats["partner_rows"] += 1
                s["_partner_fix"] = 1
                s["pf"] = 1
            else:
                stats["partner_rows_kept"] += 1

        if item.get("non_solo"):
            s["_non_solo"] = 1
            stats["non_solo"] += 1

        if item.get("clip"):
            s["k"] = "clip"
            s["r"] = []
            stats["clip"] += 1
    return stats


def num(v):
    if isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return float(v)
    return None


# --------------------------------------------------- 分类 / 窗别 / 两档节目
SONG_CONTENTS = ("歌", "歌ってみた")
BANGUMI_CONTENTS = ("公式番組", "番組")

KURONAN_RE = re.compile(r"くろなん")
CELLMATES_RE = re.compile(r"cellmates|セルメイツ", re.I)
# 标题未写「くろなん」但确属本編的特例（独立验收指定）
KURONAN_SPECIAL_IDS = {"2022-03-14-03", "2022-10-17-01"}
PROGRAM_EXCLUDE_IDS = {"2024-03-14-01"}
PROGRAM_EXCLUDE_RE = re.compile(
    r"アフター|オフショット|舞台裏|メイキング|花絮|こぼれ|番外|予告|"
    r"ダイジェスト|振り返り|切り抜き|ティザー|予告編|#shorts|"
    r"(?:^|[^a-z])shorts(?:[^a-z]|$)|ライバーカメラ|一挙放送|オープニング",
    re.I,
)
PROGRAM_MINI_RE = re.compile(r"ミニ|mini", re.I)
SHORT_TITLE_RE = re.compile(r"ショート限定動画|#shorts|(?:^|[^A-Za-z])shorts(?:[^A-Za-z]|$)", re.I)
PROGRAM_LABEL = {"k": "くろなん", "c": "Cellmates"}
MANUAL_PROGRAM_CASES = {
    "2023-10-30": {
        norm_name("文野環"), norm_name("伊波ライ"),
        norm_name("ギルザレンⅢ世"), norm_name("Yang Nari"),
    },
    "2024-05-13": {norm_name("k4sen"), norm_name("ボドカ")},
}
SPECIAL_BY_YM = {}
for _d, _names in MANUAL_PROGRAM_CASES.items():
    _y, _m = [int(x) for x in _d.split("-")[:2]]
    SPECIAL_BY_YM[(_y, _m)] = (_d, _names)


def program_info(stream):
    """返回 (系列, 类型)。系列 k=くろなん / c=Cellmates；类型 main/mini/x（排除）。"""
    k = stream.get("k") or ""
    c = stream.get("c") or ""
    title = norm(stream.get("t"))
    unit = norm(stream.get("e"))
    note = norm(stream.get("n"))
    sid = stream.get("i") or ""
    if sid in KURONAN_SPECIAL_IDS:
        series = "k"
        if k in ("clip", "short"):
            return series, "x"
        return series, ("mini" if PROGRAM_MINI_RE.search(title) else "main")
    if k == "live" and (c in SONG_CONTENTS or c == "ライブ"):
        return "", ""
    low = (title + " " + unit + " " + note).lower()
    is_kur = bool(KURONAN_RE.search(title) or KURONAN_RE.search(unit) or KURONAN_RE.search(note))
    is_cell = bool(CELLMATES_RE.search(title) or CELLMATES_RE.search(unit) or CELLMATES_RE.search(note)
                   or "cellmates" in low)
    if not is_kur and not is_cell:
        return "", ""
    series = "k" if is_kur else "c"
    if sid in PROGRAM_EXCLUDE_IDS:
        return series, "x"
    if k in ("clip", "short"):
        return series, "x"
    if PROGRAM_EXCLUDE_RE.search(title):
        return series, "x"
    if PROGRAM_MINI_RE.search(title):
        return series, "mini"
    return series, "main"


def annotate_program_flags(rows):
    counts = Counter()
    for s in rows:
        series, kind = program_info(s)
        if not series:
            continue
        if kind == "x":
            s["px"] = series
            counts[(series, "excluded")] += 1
        else:
            s["pg"] = series
            s["pk"] = kind
            counts[(series, kind)] += 1
    return counts


def fill_role(cell, official_clip=False):
    """标题底色：FFFFE6DD(自窗) / FFF3F3F3(他窗)，按 RGB 6 位比较。"""
    try:
        fill = cell.fill
        if fill is None:
            return ""
        pt = getattr(fill, "patternType", None) or getattr(fill, "fill_type", None)
        if not pt or str(pt).lower() in ("none", "null"):
            return ""
        color = getattr(fill, "fgColor", None) or getattr(fill, "start_color", None)
        rgb = str(getattr(color, "rgb", "") or "").replace("#", "").upper()
        if len(rgb) == 8:
            rgb = rgb[-6:]
        # 2023 年起，月表用薄荷绿单独标记本频道的官方切片。
        if rgb == "FFE6DD" or (official_clip and rgb == "E6FCF6"):
            return "own"
        if rgb == "F3F3F3":
            return "other"
    except Exception:
        pass
    return ""


def note_window_role(note):
    s = norm(note)
    if not s:
        return ""
    if re.search(r"自枠(?:無|なし|はバグで無|より早め|を取るまで)|諸事情で自枠は非公開", s):
        return "other"
    if re.search(r"ミス枠|千切れた枠", s):
        return ""
    if "自枠" in s:
        return "own"
    if "葛葉枠" in s or "葛葉窓" in s or "葛葉窗" in s or "自チャンネル" in s:
        return "own"
    if "他枠" in s or "別人枠" in s or "他人枠" in s:
        return "other"
    if re.search(r"([^\s、,，/／]{1,20}枠)", s):
        return "other"
    return ""


# Confirmed publisher takes precedence over sheet formatting and contextual notes.
WINDOW_BY_VIDEO = {
    "FmuG0MEynGk": "self", "cexbhRmFWaQ": "self",
    "E0FqM2KrfoQ": "other", "sTcvNTQS86s": "other", "STKh0m3y2sI": "other",
    "k7MNdhb9dWw": "other", "PFkYzfUiDtA": "other",  # ChroNoiR
    "puGQQgVrKUM": "other",  # Lunlun
}


def stream_window(s):
    verified = WINDOW_BY_VIDEO.get(s.get("v"))
    if verified:
        return verified
    fill = s.get("_fill")
    note = note_window_role(s.get("n") or s.get("fr"))
    if fill and note and fill != note:
        return "unknown"
    return {"own": "self", "other": "other"}.get(fill or note, "unknown")


def ordinary_live(s):
    return (s["k"] == "live" and s.get("c") not in SONG_CONTENTS + BANGUMI_CONTENTS + ("ライブ",)
            and not s.get("pg") and not s.get("px") and not SHORT_TITLE_RE.search(s.get("t") or ""))


# ---------------- 联动月表公式：按 SUMIFS 条件判断节目原始行是否已计入
def _split_top(text, sep=","):
    parts, buf, depth, inq = [], [], 0, False
    i, n = 0, len(text)
    while i < n:
        ch = text[i]
        if inq:
            buf.append(ch)
            if ch == '"':
                if i + 1 < n and text[i + 1] == '"':
                    buf.append('"')
                    i += 2
                    continue
                inq = False
            i += 1
            continue
        if ch == '"':
            inq = True
            buf.append(ch)
            i += 1
            continue
        if ch in "({":
            depth += 1
        elif ch in ")}":
            depth -= 1
        elif ch == sep and depth == 0:
            parts.append("".join(buf).strip())
            buf = []
            i += 1
            continue
        buf.append(ch)
        i += 1
    if buf or parts:
        parts.append("".join(buf).strip())
    return parts


def _find_calls(formula, fname):
    out = []
    low = formula.lower()
    key = fname.lower()
    i = 0
    while True:
        idx = low.find(key, i)
        if idx < 0:
            break
        if idx > 0 and (formula[idx - 1].isalnum() or formula[idx - 1] == "_"):
            i = idx + len(key)
            continue
        j = idx + len(key)
        while j < len(formula) and formula[j].isspace():
            j += 1
        if j >= len(formula) or formula[j] != "(":
            i = j
            continue
        start = j + 1
        depth, k, inq = 1, start, False
        while k < len(formula) and depth > 0:
            ch = formula[k]
            if inq:
                if ch == '"':
                    if k + 1 < len(formula) and formula[k + 1] == '"':
                        k += 2
                        continue
                    inq = False
            else:
                if ch == '"':
                    inq = True
                elif ch == "(":
                    depth += 1
                elif ch == ")":
                    depth -= 1
            k += 1
        if depth == 0:
            out.append(formula[start:k - 1])
        i = k
    return out


_REF_RE = re.compile(
    r"^(?:(?:'((?:[^']|'')+)'|([^!]+))!)?\$?([A-Za-z]{1,3})\$?(\d+)?"
    r"(?::\$?([A-Za-z]{1,3})\$?(\d+)?)?$"
)


def _col_idx(letters):
    n = 0
    for ch in letters.upper():
        if "A" <= ch <= "Z":
            n = n * 26 + (ord(ch) - 64)
    return n


def _parse_ref(text):
    s = str(text or "").strip()
    while s.startswith("(") and s.endswith(")"):
        s = s[1:-1].strip()
    m = _REF_RE.match(s)
    if not m:
        return None
    sheet = m.group(1) or m.group(2) or None
    if sheet:
        sheet = sheet.strip().replace("''", "'")
    c1 = _col_idx(m.group(3))
    r1 = int(m.group(4)) if m.group(4) else None
    c2 = _col_idx(m.group(5)) if m.group(5) else c1
    r2 = int(m.group(6)) if m.group(6) else r1
    return sheet, c1, c2, r1, r2


def _resolve_criteria(expr, ws_sum, row):
    e = str(expr or "").strip()
    while e.startswith("(") and e.endswith(")"):
        e = e[1:-1].strip()
    parts = _split_top(e, "&")
    if len(parts) > 1:
        return "".join(str(_resolve_crit_part(p, ws_sum, row)) for p in parts)
    val = _resolve_crit_part(e, ws_sum, row)
    return val


def _resolve_crit_part(part, ws_sum, row):
    p = str(part or "").strip()
    while p.startswith("(") and p.endswith(")"):
        p = p[1:-1].strip()
    if p.startswith('"') and p.endswith('"'):
        return p[1:-1].replace('""', '"')
    m = re.match(r"^(?:'?([^'!]+)'?!)?\$?([A-Za-z]{1,3})\$?(\d+)$", p)
    if m:
        c = _col_idx(m.group(2))
        r = int(m.group(3))
        v = ws_sum.cell(r, c).value
        return "" if v is None else str(v)
    if re.fullmatch(r"-?\d+(?:\.\d+)?", p):
        try:
            return float(p)
        except ValueError:
            pass
    return p.strip('"')


def _crit_match(crit, value, excel_wildcards=False):
    if isinstance(crit, (int, float)) and not isinstance(crit, bool):
        nv = num(value)
        return nv is not None and abs(nv - float(crit)) < 1e-9
    s = "" if crit is None else str(crit)
    op, rest = "=", s
    for pref in ("<=", ">=", "<>", "<", ">", "="):
        if s.startswith(pref):
            op, rest = pref, s[len(pref):]
            break
    nv = num(value)
    if nv is not None and re.fullmatch(r"-?\d+(?:\.\d+)?", rest.strip()):
        target = float(rest.strip())
        if op in ("=", "<>"):
            return (abs(nv - target) < 1e-9) == (op == "=")
        if op == "<":
            return nv < target
        if op == ">":
            return nv > target
        if op == "<=":
            return nv <= target
        if op == ">=":
            return nv >= target
    sv = "" if value is None else str(value)
    if excel_wildcards:
        pat_parts = []
        j = 0
        while j < len(rest):
            ch = rest[j]
            if ch == "~" and j + 1 < len(rest):
                pat_parts.append(re.escape(rest[j + 1]))
                j += 2
                continue
            if ch == "*":
                pat_parts.append(".*")
            elif ch == "?":
                pat_parts.append(".")
            else:
                pat_parts.append(re.escape(ch))
            j += 1
        pat = "".join(pat_parts)
    else:
        pat = "".join(".*" if ch == "*" else "." if ch == "?" else re.escape(ch) for ch in rest)
    matched = bool(re.match("^" + pat + "$", sv, re.I | re.S))
    if op in ("=",):
        return matched
    if op == "<>":
        return not matched
    a, b = sv.casefold(), rest.casefold()
    return {"<": a < b, ">": a > b, "<=": a <= b, ">=": a >= b}.get(op, False)


def _sumifs_program_hours(formula, ws_sum, summary_row, program_rows_by_sheet, wb_val):
    """返回 (已计入的节目小时, 是否找到SUMIFS)。只统计节目原始行命中公式条件的 D 列分钟数。"""
    total_minutes = 0.0
    found = False
    for inner in _find_calls(formula, "SUMIFS"):
        args = _split_top(inner, ",")
        if len(args) < 3:
            continue
        sref = _parse_ref(args[0])
        if not sref:
            continue
        sheet, scol, _, sr1, sr2 = sref
        if not sheet or sheet not in program_rows_by_sheet:
            continue
        ws = wb_val[sheet] if sheet in wb_val.sheetnames else None
        if ws is None:
            continue
        conditions = []
        bad = False
        for i in range(1, len(args) - 1, 2):
            cref = _parse_ref(args[i])
            if not cref:
                bad = True
                break
            csheet, ccol, _, cr1, cr2 = cref
            crit = _resolve_criteria(args[i + 1], ws_sum, summary_row)
            conditions.append((csheet or sheet, ccol, cr1, cr2, crit))
        if bad or not conditions:
            continue
        found = True
        for row in program_rows_by_sheet.get(sheet, ()):
            if sr1 is not None and sr2 is not None and not (sr1 <= row <= sr2):
                continue
            ok = True
            for csheet, ccol, cr1, cr2, crit in conditions:
                if cr1 is not None and cr2 is not None and not (cr1 <= row <= cr2):
                    ok = False
                    break
                cws = wb_val[csheet] if csheet in wb_val.sheetnames else ws
                if not _crit_match(crit, cws.cell(row, ccol).value):
                    ok = False
                    break
            if not ok:
                continue
            v = num(ws.cell(row, scol).value)
            if v is not None:
                total_minutes += v
    return (total_minutes / 60.0 if found else 0.0), found


def _call_spans(formula, fname):
    """查找函数调用在公式中的区间：(起点, 终点, 参数起点, 参数终点)。"""
    out = []
    low = formula.lower()
    key = fname.lower()
    i = 0
    while True:
        idx = low.find(key, i)
        if idx < 0:
            break
        if idx > 0 and (formula[idx - 1].isalnum() or formula[idx - 1] == "_"):
            i = idx + len(key)
            continue
        j = idx + len(key)
        while j < len(formula) and formula[j].isspace():
            j += 1
        if j >= len(formula) or formula[j] != "(":
            i = j
            continue
        start = j + 1
        depth, k, inq = 1, start, False
        while k < len(formula) and depth > 0:
            ch = formula[k]
            if inq:
                if ch == '"':
                    if k + 1 < len(formula) and formula[k + 1] == '"':
                        k += 2
                        continue
                    inq = False
            else:
                if ch == '"':
                    inq = True
                elif ch == "(":
                    depth += 1
                elif ch == ")":
                    depth -= 1
            k += 1
        if depth == 0:
            out.append((idx, k, start, k - 1))
        i = k
    return out


def _eval_arith_expr(expr):
    """只计算数字与 + - * / 括号的安全算术式，失败返回 None。"""
    s = str(expr or "").strip()
    if s.startswith("="):
        s = s[1:].strip()
    if not s:
        return None
    try:
        tree = ast.parse(s, mode="eval")
    except Exception:
        return None

    def walk(node):
        if isinstance(node, ast.Expression):
            return walk(node.body)
        if (
            isinstance(node, ast.Constant)
            and isinstance(node.value, (int, float))
            and not isinstance(node.value, bool)
        ):
            return float(node.value)
        if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.UAdd, ast.USub)):
            v = walk(node.operand)
            if v is None:
                return None
            return -v if isinstance(node.op, ast.USub) else v
        if isinstance(node, ast.BinOp) and isinstance(
                node.op, (ast.Add, ast.Sub, ast.Mult, ast.Div)):
            a = walk(node.left)
            b = walk(node.right)
            if a is None or b is None:
                return None
            if isinstance(node.op, ast.Add):
                return a + b
            if isinstance(node.op, ast.Sub):
                return a - b
            if isinstance(node.op, ast.Mult):
                return a * b
            if abs(b) < 1e-15:
                return None
            return a / b
        return None

    return walk(tree)


def _compile_sumifs_plan(formula, ws_sum, summary_row, wb_val):
    """把联动公式编译成「SUMIFS 计划 + 算术模板」，供按截止日截断计算。"""
    spans = _call_spans(formula, "SUMIFS")
    if not spans:
        return None
    calls = []
    parts = []
    pos = 0
    sheetnames = getattr(wb_val, "sheetnames", ())
    for start, end, inner_start, inner_end in spans:
        args = _split_top(formula[inner_start:inner_end], ",")
        if len(args) < 3:
            return None
        sref = _parse_ref(args[0])
        if not sref:
            return None
        sheet, scol, _, sr1, sr2 = sref
        if not sheet or sheet not in sheetnames:
            return None
        conditions = []
        for i in range(1, len(args) - 1, 2):
            cref = _parse_ref(args[i])
            if not cref:
                return None
            csheet, ccol, _, cr1, cr2 = cref
            crit = _resolve_criteria(args[i + 1], ws_sum, summary_row)
            conditions.append((csheet or sheet, ccol, cr1, cr2, crit))
        if not conditions:
            return None
        calls.append({
            "sheet": sheet, "col": scol, "r1": sr1, "r2": sr2,
            "conds": conditions,
        })
        parts.append(formula[pos:start])
        parts.append("__S{}__".format(len(calls) - 1))
        pos = end
    parts.append(formula[pos:])
    template = "".join(parts).lstrip("=")
    check = re.sub(r"__S\d+__", "0", template)
    adjustment = _eval_arith_expr(check)
    if adjustment is None:
        return None
    return {"template": template, "calls": calls, "adjustment": adjustment}


def _sumifs_call_eval(call, month_rows_by_sheet, by_row, cutoff_date=None,
                      program_rows_by_sheet=None):
    """按 SUMIFS 条件汇总目标月表行，返回 (分钟数, 截止日后是否还有命中数值行)。"""
    sheet = call["sheet"]
    rows = month_rows_by_sheet.get(sheet, ())
    program_rows = None
    if program_rows_by_sheet is not None:
        program_rows = program_rows_by_sheet.get(sheet, ())
        if not program_rows:
            return 0.0, False
    total_minutes = 0.0
    matched_after = False
    for row in rows:
        r = row["r"]
        if program_rows is not None and r not in program_rows:
            continue
        if call["r1"] is not None and call["r2"] is not None and not (call["r1"] <= r <= call["r2"]):
            continue
        ok = True
        for csheet, ccol, cr1, cr2, crit in call["conds"]:
            if cr1 is not None and cr2 is not None and not (cr1 <= r <= cr2):
                ok = False
                break
            crow = row if csheet == sheet else by_row.get(csheet, {}).get(r)
            val = crow["v"].get(ccol) if crow else None
            if not _crit_match(crit, val, excel_wildcards=True):
                ok = False
                break
        if not ok:
            continue
        v = num(row["v"].get(call["col"]))
        if v is None:
            continue
        d = row.get("d")
        if cutoff_date is not None and (d is None or d > cutoff_date):
            matched_after = True
            continue
        total_minutes += v
    return total_minutes, matched_after


def _eval_sumifs_plan(plan, month_rows_by_sheet, by_row, cutoff_date=None):
    """按截止日执行编译后的公式，返回 (小时结果, 截止日后是否仍有命中数值行)。"""
    values = []
    matched_after = False
    for call in plan["calls"]:
        val, after = _sumifs_call_eval(
            call, month_rows_by_sheet, by_row, cutoff_date=cutoff_date)
        values.append(val)
        matched_after = matched_after or after
    expr = re.sub(
        r"__S(\d+)__",
        lambda m: repr(values[int(m.group(1))]),
        plan["template"],
    )
    return _eval_arith_expr(expr), matched_after


def _plan_included_hours(plan, month_rows_by_sheet, by_row, cutoff_date,
                         program_rows_by_sheet):
    """复用原 SUMIFS 条件，返回截止日前命中节目原始行的分钟数换算小时。"""
    total_minutes = 0.0
    found = False
    for call in plan["calls"]:
        sheet = call["sheet"]
        if sheet not in program_rows_by_sheet:
            continue
        found = True
        val, _ = _sumifs_call_eval(
            call, month_rows_by_sheet, by_row, cutoff_date=cutoff_date,
            program_rows_by_sheet=program_rows_by_sheet)
        total_minutes += val
    return (total_minutes / 60.0 if found else 0.0), found


def parse_renzoku_detailed(wb_val, wb_form, year, program_rows_by_sheet,
                           program_names_by_month, issues, special_actual):
    """读取联动表合计，并用原表公式条件计算已计入的节目时长。"""
    out = {}
    sheets = [n for n in wb_val.sheetnames if n.startswith("联动")]
    for sname in sheets:
        ws_val = wb_val[sname]
        ws_form = wb_form[sname] if wb_form is not None and sname in wb_form.sheetnames else None
        for r in range(2, (ws_val.max_row or 0) + 1):
            name = norm_name(ws_val.cell(r, 1).value)
            if not name or name in ("ソロ", "コラボ"):
                continue
            months = []
            included = 0.0
            inc_months = []
            cell_descs = []
            for m in range(1, 13):
                col = m + 1
                cached = num(ws_val.cell(r, col).value)
                formula = None
                month_inc = 0.0
                if ws_form is not None:
                    fv = ws_form.cell(r, col).value
                    if not isinstance(fv, str) and hasattr(fv, "text"):
                        fv = fv.text
                    if isinstance(fv, str) and fv.startswith("="):
                        formula = fv
                if formula is not None:
                    if "sumifs" in formula.lower():
                        inc, found = _sumifs_program_hours(
                            formula, ws_val, r, program_rows_by_sheet, wb_val)
                        included += inc
                        month_inc += inc
                        if not found and name in program_names_by_month.get(m, set()):
                            issues.append("SUMIFS 无法解析: {} {}行 {}月".format(
                                sname, r, m))
                    elif name in program_names_by_month.get(m, set()):
                        issues.append("特殊公式需核对: {} {}行 {}月 {}={}".format(
                            sname, r, m, ws_form.cell(r, col).coordinate, formula[:100]))
                elif cached is not None and name in program_names_by_month.get(m, set()):
                    issues.append("手动月值需核对节目是否已计入: {} {}行 {}月".format(sname, r, m))
                desc = None
                if formula is not None:
                    if "sumifs" in formula.lower():
                        plan = _compile_sumifs_plan(formula, ws_val, r, wb_val)
                        desc = {"kind": "formula", "plan": plan, "formula": formula, "cached": cached}
                    else:
                        desc = {"kind": "other", "plan": None, "formula": formula, "cached": cached}
                elif cached is not None:
                    desc = {"kind": "manual", "plan": None, "formula": None, "cached": cached}
                cell_descs.append(desc)
                special = SPECIAL_BY_YM.get((year, m))
                if special and name in special[1] and cached is not None:
                    adjusted = max(0.0, cached)
                    included += adjusted - month_inc
                    month_inc = adjusted
                    special_actual[(special[0], name)] = adjusted
                months.append(cached)
                inc_months.append(month_inc)
            total_v = num(ws_val.cell(r, 14).value)
            if total_v is None:
                ms = [v for v in months if v is not None]
                total_v = sum(ms) if ms else None
            if total_v is None and not any(v is not None for v in months):
                continue
            ent = out.setdefault(name, {
                "total": 0.0, "included": 0.0,
                "months": [None] * 12, "included_months": [0.0] * 12,
                "_cells": [[] for _ in range(12)],
            })
            if total_v is not None:
                ent["total"] += total_v
            ent["included"] += included
            for i, v in enumerate(months):
                if v is not None:
                    ent["months"][i] = (ent["months"][i] or 0.0) + v
                ent["included_months"][i] += inc_months[i] if i < len(inc_months) else 0.0
                if i < len(cell_descs) and cell_descs[i] is not None:
                    ent["_cells"][i].append(cell_descs[i])
    return out


# ---------------------------------------------------------------- month sheets


MONTH_HEADER = re.compile(r"^(\d{1,2})月$")
FOOTER_WORDS = ("总时间", "総時間", "总時間")


def collect_month_rows(ws, year, month):
    """按原表 A 列值班（分段行继承上一行日期）收集月表原始行，用于联动公式截断。"""
    rows = []
    cur_day = None
    for r in range(2, (ws.max_row or 0) + 1):
        ca = ws.cell(r, 1)
        cb = ws.cell(r, 2)
        cc = ws.cell(r, 3)
        cd = ws.cell(r, 4)
        ce = ws.cell(r, 5)
        cf = ws.cell(r, 6)
        cg = ws.cell(r, 7)
        a, b, c, d, e, f, g = (
            ca.value, cb.value, cc.value, cd.value, ce.value, cf.value, cg.value,
        )
        blob = " ".join(norm(x) for x in (a, b, c))
        if any(w in blob for w in FOOTER_WORDS):
            break
        if isinstance(a, str) and MONTH_HEADER.match(a.strip()):
            cur_day = None
            continue
        if isinstance(b, str) and b.strip() in ("标题", "タイトル"):
            continue
        av = num(a)
        if av is not None:
            day = int(av)
            if 1 <= day <= 31:
                cur_day = day
            elif not isinstance(b, (int, float)) and b in (None, ""):
                cur_day = None
        if cur_day is None:
            continue
        rows.append({
            "r": r,
            "d": datetime.date(year, month, cur_day),
            "v": {1: a, 2: b, 3: c, 4: d, 5: e, 6: f, 7: g},
        })
    return rows


def same_period_cutoff_dates(years, latest_date):
    """站点唯一同期截止日按历年同日计算；非闰年 02-29 按 02-28。"""
    if not latest_date:
        return {}
    try:
        latest = datetime.date.fromisoformat(str(latest_date))
    except ValueError:
        return {}
    out = {}
    for y in years:
        try:
            out[y] = datetime.date(int(y), latest.month, latest.day)
        except ValueError:
            day = latest.day
            if latest.month == 2:
                day = min(day, calendar.monthrange(int(y), 2)[1])
            out[y] = datetime.date(int(y), latest.month, day)
    return out


def _partial_month_linkage(cells, month_rows_by_sheet, by_row, cut_date,
                           program_rows_by_sheet, year, name, month, issues):
    """按截止日截断联动表某个人某月的月值及已计入节目小时。"""
    month_total = 0.0
    included_total = 0.0
    for desc in cells or ():
        if not desc:
            continue
        plan = desc.get("plan")
        cached = desc.get("cached")
        if plan is not None:
            value, matched_after = _eval_sumifs_plan(
                plan, month_rows_by_sheet, by_row, cutoff_date=cut_date)
            if value is None:
                issues.append("同期无法解析联动公式: {} {} {}月".format(year, name, month))
                continue
            if matched_after and abs(float(plan.get("adjustment") or 0.0)) > 1e-9:
                issues.append(
                    "同期无法按日分配公式常数校正: {} {} {}月 {}（该月按0保守处理）".format(
                        year, name, month, desc.get("formula") or ""))
                continue
            if matched_after or cached is None:
                month_value = value
            else:
                # 所有命中数值行都在截止日前：整格原表月值可直接采用
                month_value = float(cached)
            inc_value, _found = _plan_included_hours(
                plan, month_rows_by_sheet, by_row, cut_date, program_rows_by_sheet)
            month_total += month_value
            included_total += inc_value
        else:
            if cached is not None:
                issues.append(
                    "同期无法按日分配手填/非常规月值: {} {} {}月 {:.6f}h（该月按0保守处理）".format(
                        year, name, month, float(cached)))
            continue
    special = SPECIAL_BY_YM.get((year, month))
    if special and name in special[1]:
        try:
            special_date = datetime.date.fromisoformat(special[0])
        except ValueError:
            special_date = None
        if special_date is not None and cut_date >= special_date:
            adjusted = max(0.0, month_total)
            included_total = adjusted
    return month_total, included_total


def compute_same_period_linkage_hours(renzoku_detail, same_period_ctx,
                                      cutoff_by_year, issues):
    """预计算 2023+ 每人每年同期的普通联动小时（未加回节目）。"""
    out = {}
    for y in sorted(renzoku_detail):
        if y < 2023:
            continue
        cut = cutoff_by_year.get(y)
        if cut is None:
            continue
        detail = renzoku_detail.get(y) or {}
        ctx = same_period_ctx.get(y) or {}
        month_rows_by_sheet = ctx.get("month_rows") or {}
        program_rows_by_sheet = ctx.get("program_rows") or {}
        by_row = {
            sh: {row["r"]: row for row in rows}
            for sh, rows in month_rows_by_sheet.items()
        }
        prefix = "{}{:02d}".format(y, cut.month)
        sheet_name = None
        for nm in month_rows_by_sheet:
            if nm == prefix or nm.startswith(prefix + "~") or nm.startswith(prefix):
                sheet_name = nm
                break
        rows_cut = month_rows_by_sheet.get(sheet_name, []) if sheet_name else []
        last_day = calendar.monthrange(y, cut.month)[1]
        month_complete = cut.day >= last_day or not any(
            row.get("d") and row["d"] > cut and any(
                norm(row["v"].get(c)) != "" for c in (2, 3, 4, 5, 6, 7))
            for row in rows_cut
        )
        year_out = {}
        for name, ent in detail.items():
            months = ent.get("months") or [None] * 12
            inc_months = ent.get("included_months") or [0.0] * 12
            cells_by_month = ent.get("_cells") or [[] for _ in range(12)]
            total_same = 0.0
            included_same = 0.0
            for m in range(1, 13):
                if m > cut.month:
                    break
                if m < cut.month or month_complete:
                    v = months[m - 1] if m - 1 < len(months) else None
                    if v is not None:
                        total_same += float(v)
                    if m - 1 < len(inc_months):
                        included_same += float(inc_months[m - 1] or 0.0)
                else:
                    cells = cells_by_month[m - 1] if m - 1 < len(cells_by_month) else []
                    mv, iv = _partial_month_linkage(
                        cells, month_rows_by_sheet, by_row, cut,
                        program_rows_by_sheet, y, name, m, issues)
                    total_same += mv
                    included_same += iv
            base = total_same - included_same
            if base < -1e-6:
                issues.append(
                    "{} {}: 同期联动表 {:.6f}h 小于已计入节目 {:.6f}h（按0处理）".format(
                        y, name, total_same, included_same))
                base = 0.0
            elif base < 0:
                base = 0.0
            year_out[name] = base
        out[y] = year_out
    return out


def compute_same_period_program_hours(streams, special_actual, cutoff_by_year):
    """预计算 2023+ 每人每年同期的节目小时（复用原分段/特殊校正口径）。"""
    out = defaultdict(lambda: defaultdict(float))
    for s in streams:
        if not s.get("pg"):
            continue
        d = s.get("d") or ""
        year_key = d[:4]
        try:
            yi = int(year_key)
        except ValueError:
            continue
        cut = cutoff_by_year.get(yi)
        if cut is None or d > cut.isoformat():
            continue
        names = s.get("r") or []
        people = []
        for nm in names:
            if nm and nm not in people:
                people.append(nm)
        if not people:
            continue
        durations = {nm: 0.0 for nm in people}
        for seg in s.get("_segs") or []:
            sm = float(seg.get("m") or 0.0)
            if sm <= 0:
                continue
            targets = seg.get("r") or people
            for nm in targets:
                if nm in durations:
                    durations[nm] += sm
        for nm in people:
            actual_h = special_actual.get((d, nm))
            if actual_h is not None:
                dm = float(actual_h) * 60.0
            else:
                dm = durations.get(nm, 0.0)
                if dm <= 0:
                    dm = float(s.get("m") or 0.0)
            out[year_key][nm] += dm / 60.0
    return out


def parse_month_sheet(ws, year, month, ctx, sheet_name=None):
    """解析一个月表；返回 (streams, footer_hours)。

    - A 列：月内日；只有当天首行有值
    - B 列：标题（带 hyperlink）
    - B 为空但 C/D/F/G 有值 -> 上一条配信的分段
    - 尾部 '总时间' 行 -> 官方月合计，解析停止
    """
    streams = []
    footer = None
    cur_day = None
    cur = None
    day_seq = defaultdict(int)
    # 月表 C/E/F 存在纵向合并单元格：仅这三列沿用合并区左上角的值。
    # B 列合并通常用于跨分段标题，不可照搬，否则分段会被误判成新配信。
    merged_src = {}
    merged_ranges = getattr(ws, "merged_cells", None)
    for rng in (merged_ranges.ranges if merged_ranges else ()):
        if rng.min_row == rng.max_row:
            continue
        for rr in range(rng.min_row, rng.max_row + 1):
            for cc in range(rng.min_col, rng.max_col + 1):
                if cc in (3, 5, 6) and (rr != rng.min_row or cc != rng.min_col):
                    merged_src[(rr, cc)] = (rng.min_row, rng.min_col)

    def cell_value(rr, cc, cell=None):
        cell = cell or ws.cell(rr, cc)
        v = cell.value
        if v is None and (rr, cc) in merged_src:
            tr, tc = merged_src[(rr, cc)]
            v = ws.cell(tr, tc).value
        return v

    for r in range(2, ws.max_row + 1):
        ca = ws.cell(r, 1)
        cb = ws.cell(r, 2)
        cc = ws.cell(r, 3)
        cd = ws.cell(r, 4)
        ce = ws.cell(r, 5)
        cf = ws.cell(r, 6)
        cg = ws.cell(r, 7)

        a, b, d, g = ca.value, cb.value, cd.value, cg.value
        c = cell_value(r, 3, cc)
        e = cell_value(r, 5, ce)
        f = cell_value(r, 6, cf)
        blob = " ".join(norm(x) for x in (a, b, c))
        if any(w in blob for w in FOOTER_WORDS):
            hours = None
            for cand in (d, cc.value, cd.value):
                nv = num(cand)
                if nv is not None:
                    hours = nv / 60.0
                    break
            nxt = num(ws.cell(r + 1, 4).value) if r + 1 <= ws.max_row else None
            if hours is None and nxt is not None:
                hours = nxt
            footer = round(hours, 2) if hours else None
            break

        if isinstance(a, str) and MONTH_HEADER.match(a.strip()):
            month = int(MONTH_HEADER.match(a.strip()).group(1))
            cur_day = None
            continue

        if isinstance(b, str) and b.strip() in ("标题", "タイトル"):
            continue

        av = num(a)
        if av is not None:
            day = int(av)
            if 1 <= day <= 31:
                cur_day = day
            elif not isinstance(b, (int, float)) and b in (None, ""):
                cur_day = None

        has_title = b is not None and norm(b) != ""
        has_body = any(
            x not in (None, "") and norm(x) != ""
            for x in (c, d, e, f, g)
        )

        if has_title:
            if cur_day is None:
                ctx["anomalies"].append("{} {}: 标题行缺少日期: {}".format(year, month, norm(b)[:40]))
                continue
            day_seq[cur_day] += 1
            date = datetime.date(year, month, cur_day)
            partners = split_names(f)
            fill_key = fill_role(cb, "公式切り抜き" in norm(c)) or fill_role(ca) or fill_role(cc)
            st = {
                "i": "{}-{:02d}-{:02d}-{:02d}".format(year, month, cur_day, day_seq[cur_day]),
                "d": iso(date),
                "t": norm(b),
                "u": cell_link(cb),
                "m": 0.0,
                "c": game_name(norm(c)),
                "e": norm(e),
                "r": partners,
                "n": stream_note(g),
                "fr": frame_label(g),
                "k": classify(c, b),
                "g": [],
                "_sheet": sheet_name or getattr(ws, "title", ""),
                "_rows": [r],
                "_fill": fill_key,
                "_has_e": 1 if norm(e) else 0,
                "_solo": 1 if (is_explicit_solo(e) or is_explicit_solo(f)) else 0,
            }
            st["p"], st["v"] = parse_link(st["u"])
            st["c"] = corrected_game(st["v"], st["c"])
            st["u"] = canonical_url(st["u"], st["p"], st["v"])
            dv = num(d)
            if dv is not None:
                st["m"] += dv
            st["_segs"] = [{"m": dv if dv is not None else 0.0, "r": list(partners)}]
            cur = st
            streams.append(st)
        elif has_body and cur is not None:
            seg = {}
            if "_rows" in cur:
                cur["_rows"].append(r)
            if norm(e):
                cur["_has_e"] = 1
                if is_explicit_solo(e):
                    cur["_solo"] = 1
            if norm(f) and is_explicit_solo(f):
                cur["_solo"] = 1
            if norm(c):
                seg["c"] = corrected_game(cur["v"], game_name(norm(c)))
            if norm(f):
                extra = split_names(f)
                for name in extra:
                    if name not in cur["r"]:
                        cur["r"].append(name)
            dv = num(d)
            seg_r = split_names(f) if norm(f) else None
            if dv is not None or seg_r:
                if "_segs" not in cur or cur["_segs"] is None:
                    cur["_segs"] = []
                cur["_segs"].append({"m": dv if dv is not None else 0.0, "r": seg_r})
            if dv is not None:
                cur["m"] += dv
                seg["m"] = dv
            if norm(c):
                cur["g"].append(seg)
            elif dv is not None:
                cur["g"].append(seg)
        # 只有日期没有内容的行直接忽略

    return streams, footer, month


def load_workbook(path):
    return openpyxl.load_workbook(path, data_only=True)


def load_workbook_formulas(path):
    return openpyxl.load_workbook(path, data_only=False)


# ------------------------------------------------------------------- sections


MILESTONE_JA = OrderedDict(
    [
        ("首次发推", "初ツイート"),
        ("Vtuber出道", "VTuberデビュー"),
        ("ChroNoiR成立", "ChroNoiR結成"),
        ("にじさんじゲーマーズ出道", "にじさんじゲーマーズデビュー"),
        # 「葛葉の日」（2023-09-28）はユーザー指定で概要から外す
        ("ド葛本社成立", "ド葛本社結成"),
        ("生日", "誕生日"),
    ]
)

# 源表中年份与其它证据冲突的几处（源表明显笔误），此处修正并在报告里列出。
# ド葛本社結成・誕生日は源表が 2023 表記だが、いずれも 2018 年の出来事として扱う。
MILESTONE_FIX = {
    "初ツイート": "2018-03-06",
    "VTuberデビュー": "2018-03-08",
    "ド葛本社結成": "2018-11-07",
    "誕生日": "2018-11-10",
}

# 概要シートの「関連サイト」見出しは中国語混在なので、站点表示用に日本語へ揃える。
LINK_LABEL_JA = {
    "YouTube": "YouTube",
    "X账号": "X（メイン）",
    "X小号": "X（サブ）",
    "X staff账号": "スタッフX",
    "Instagram": "Instagram",
    "TikTok": "TikTok",
    "旧主页": "旧公式サイト",
    "新主页": "公式サイト",
    "环球音乐主页": "レーベル",
    "非公式wiki": "非公式Wiki",
    "ChroNoiR YouTube": "ChroNoiR（YouTube）",
    "ChroNoiR X": "ChroNoiR（X）",
    "にじさんじ官网": "にじさんじ（公式）",
    "にじさんじ官方X": "にじさんじ（公式X）",
    "にじさんじ官店": "にじさんじストア",
    "にじさんじニコニコ频道": "にじさんじ（ニコニコ）",
    "ANYCOLOR官网": "ANYCOLOR",
}


def parse_overview(ws):
    milestones, links, raw = [], [], []
    for r in range(1, min(ws.max_row, 40) + 1):
        a = ws.cell(r, 1)
        b = norm(ws.cell(r, 2).value)
        dlabel = norm(ws.cell(r, 4).value)
        e = ws.cell(r, 5)
        etext = norm(e.value)
        if b:
            dt = to_date(a.value)
            raw.append((dt, b))
            if dt and b in MILESTONE_JA:
                label = MILESTONE_JA[b]
                fixed = MILESTONE_FIX.get(label)
                milestones.append({"d": fixed or iso(dt), "label": label, "src": iso(dt)})
        if dlabel and etext:
            url = canonical_url(cell_link(e))
            if not url:
                continue
            links.append({"label": LINK_LABEL_JA.get(dlabel, dlabel), "text": etext, "url": url})
    return milestones, links, raw


def parse_subscribers(ws):
    out = []
    for r in range(2, ws.max_row + 1):
        for col in range(1, 15, 2):
            nv = num(ws.cell(r, col).value)
            dv = to_date(ws.cell(r, col + 1).value)
            if nv is not None and dv is not None:
                out.append((dv, nv))
    out.sort(key=lambda x: (x[0], x[1]))
    dedup = []
    seen = set()
    for dv, nv in out:
        key = (iso(dv), nv)
        if key in seen:
            continue
        seen.add(key)
        dedup.append({"d": iso(dv), "n": int(nv)})
    return dedup


def parse_collections(ws):
    """直播合集：左侧 A/B/C 为游戏合集块，E 列另有一组「公式再生リスト」。"""
    out = []
    for r in range(2, ws.max_row + 1):
        vals = [norm(ws.cell(r, c).value) for c in range(1, 4)]
        if any(vals):
            url = canonical_url(
                cell_link(ws.cell(r, 2)) or cell_link(ws.cell(r, 3)) or cell_link(ws.cell(r, 1))
            )
            out.append({"g": vals[0], "c": vals[1], "l": vals[2], "u": url, "t": "game"})
        etext = norm(ws.cell(r, 5).value)
        if etext:
            out.append({"g": "", "c": etext, "l": "", "u": canonical_url(cell_link(ws.cell(r, 5))), "t": "list"})
    return out


def parse_songs(ws):
    songs = []
    for r in range(2, ws.max_row + 1):
        title_cell = ws.cell(r, 2)
        title = song_title(title_cell.value)
        if not title:
            continue
        dt = to_date(ws.cell(r, 1).value)
        flags = {}
        for idx, key in ((7, "movie"), (8, "offline"), (9, "online"), (10, "cd")):
            v = ws.cell(r, idx).value
            if v not in (None, "") and norm(v) != "":
                flags[key] = norm(v)
        members = split_names(ws.cell(r, 5).value)
        songs.append(
            {
                "i": "sg{}".format(len(songs) + 1),
                "d": iso(dt),
                "t": title,
                "u": canonical_url(cell_link(title_cell)),
                "k": norm(ws.cell(r, 3).value),
                "e": norm(ws.cell(r, 4).value),
                "r": members,
                "n": norm(ws.cell(r, 6).value),
                "f": flags,
            }
        )
    return songs


def normalize_date_text(text):
    """大会の日付表記を YYYY.MM.DD（範囲は – 区切り）に統一する。"""
    if not text:
        return text
    t = text.strip()
    t = t.replace("年", ".").replace("月", ".").replace("日", "")
    for sep in ("~", "〜", "～", ",", "，", "、"):
        t = t.replace(sep, "–")
    t = re.sub(r"\s+", " ", t)
    t = re.sub(r"\s*\.\s*", ".", t)
    t = re.sub(r"\s*–\s*", "–", t)

    def pad(m):
        y, mo, d = m.group(1), m.group(2), m.group(3)
        return "{}.{:02d}.{:02d}".format(y, int(mo), int(d))

    def pad_ym(m):
        return "{}.{:02d}".format(m.group(1), int(m.group(2)))

    t = re.sub(r"(\d{4})\.(\d{1,2})\.(\d{1,2})", pad, t)
    t = re.sub(r"(\d{4})\.(\d{1,2})(?![\d.])", pad_ym, t)
    t = re.sub(r"(?<![\d.])\.", "", t)  # 先頭などの孤立したドット
    t = re.sub(r"\.{2,}", ".", t)
    t = re.sub(r"[–.]+$", "", t)
    return t.strip()


def parse_events(ws):
    events = []
    for r in range(2, ws.max_row + 1):
        name = norm(ws.cell(r, 2).value)
        if not name:
            continue
        raw = ws.cell(r, 1).value
        date = to_date(raw)
        if isinstance(raw, datetime.datetime):
            date_text = "{}.{:02d}.{:02d}".format(raw.year, raw.month, raw.day)
        elif isinstance(raw, datetime.date):
            date_text = "{}.{:02d}.{:02d}".format(raw.year, raw.month, raw.day)
        else:
            date_text = norm(raw)
            date_text = re.sub(r"\s+00:00:00$", "", date_text)
            date_text = normalize_date_text(date_text)
        if not date_text and date:
            date_text = iso(date)
        events.append(
            {
                "i": "ev{}".format(len(events) + 1),
                "dateText": date_text,
                "date": iso(date),
                "name": name,
                "content": norm(ws.cell(r, 3).value),
                "team": norm(ws.cell(r, 4).value),
                "result": norm(ws.cell(r, 5).value),
                "members": split_names(ws.cell(r, 6).value),
                "note": norm(ws.cell(r, 7).value),
                "announce": canonical_url(cell_link(ws.cell(r, 2))),
                "playlist": canonical_url(cell_link(ws.cell(r, 8))),
                "m": "",
            }
        )
    return events


def parse_goods(ws):
    out = []
    for r in range(2, ws.max_row + 1):
        cell = ws.cell(r, 2)
        title = norm(cell.value)
        if not title:
            continue
        out.append(
            {
                "d": iso(to_date(ws.cell(r, 1).value)) or norm(ws.cell(r, 1).value),
                "t": title,
                "k": norm(ws.cell(r, 3).value),
                "n": norm(ws.cell(r, 4).value),
                "u": canonical_url(cell_link(cell)),
                "m": "",
            }
        )
    return out


# ------------------------------------------------------------ og:image links
# 只保存 og:image 链接（不下载二进制），浏览器运行时直连来源站点。
# 商品（goods[].u）与大会・企画（events[].announce→playlist）共用同一份缓存。
OG_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
)
OG_PATTERNS = [
    re.compile(r'<meta[^>]+property=["\']og:image(?::url)?["\'][^>]+content=["\']([^"\']+)["\']', re.I),
    re.compile(r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:image(?::url)?["\']', re.I),
    re.compile(r'<meta[^>]+name=["\']twitter:image(?::src)?["\'][^>]+content=["\']([^"\']+)["\']', re.I),
    re.compile(r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+name=["\']twitter:image(?::src)?["\']', re.I),
]


def fetch_og_image(url, timeout=10):
    """抓取页面 HTML 并取出 og:image / twitter:image 的绝对 URL；失败返回空串。"""
    try:
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": OG_UA,
                "Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
                "Accept-Language": "ja,en;q=0.8",
            },
        )
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            final_url = resp.geturl()
            ctype = (resp.headers.get("Content-Type") or "").lower()
            if "html" not in ctype:
                return ""
            raw = resp.read(600000)
    except Exception:
        return ""
    doc = raw.decode("utf-8", "ignore")
    for rx in OG_PATTERNS:
        m = rx.search(doc)
        if not m:
            continue
        src = htmlmod.unescape(m.group(1)).strip()
        if not src:
            continue
        src = urljoin(final_url, src)
        if src.startswith("//"):
            src = "https:" + src
        if not re.match(r"^https?://", src, re.I):
            continue
        if final_url.lower().startswith("https://") and src.lower().startswith("http://"):
            src = "https://" + src[7:]
        return src
    return ""


def _load_og_cache():
    cache = {}
    legacy = GOODS_CACHE_LEGACY
    if os.path.exists(legacy):
        try:
            with open(legacy, "r", encoding="utf-8") as fh:
                old = json.load(fh)
            if isinstance(old, dict):
                cache.update(old)
        except Exception:
            pass
    if os.path.exists(GOODS_CACHE):
        try:
            with open(GOODS_CACHE, "r", encoding="utf-8") as fh:
                new = json.load(fh)
            if isinstance(new, dict):
                cache.update(new)
        except Exception:
            pass
    return cache


def _save_og_cache(cache):
    try:
        with open(GOODS_CACHE, "w", encoding="utf-8", newline="\n") as fh:
            json.dump(dict(sorted(cache.items())), fh, ensure_ascii=False, indent=1)
            fh.write("\n")
        return True
    except Exception:
        return False


def _og_url_of(item, keys):
    for k in keys:
        v = item.get(k) or ""
        if v:
            return v
    return ""


def attach_og_images(jobs, refresh=False, offline=False):
    """jobs: [(record, url, label)]。为每条记录补 m（og:image 的绝对 URL）。

    带缓存，只抓缺失或 7 天前失败的页面；label 用于报告里区分商品/大会。
    """
    cache = _load_og_cache()
    now = int(time.time())
    todo = []
    seen = set()
    for _rec, url, _label in jobs:
        if not url or url in seen:
            continue
        seen.add(url)
        ent = cache.get(url) or {}
        if not refresh and ent.get("status") == "ok" and ent.get("src"):
            continue
        if not refresh and ent.get("status") == "fail" and now - int(ent.get("ts") or 0) < 7 * 86400:
            continue
        if not offline:
            todo.append(url)

    if todo:
        print("og:image: fetching {} page(s)".format(len(todo)))

        def work(u):
            time.sleep(0.1)
            src = fetch_og_image(u)
            if not src:
                time.sleep(1.0)
                src = fetch_og_image(u)
            return u, src

        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            for u, src in pool.map(work, todo):
                cache[u] = {"src": src, "ts": now, "status": "ok" if src else "fail"}
        _save_og_cache(cache)

    stats = {}
    for rec, url, label in jobs:
        rec["m"] = (cache.get(url) or {}).get("src") or ""
        st = stats.setdefault(label, {"ok": 0, "with_url": 0, "total": 0, "hosts": Counter()})
        st["total"] += 1
        if url:
            st["with_url"] += 1
            if rec["m"]:
                st["ok"] += 1
            else:
                st["hosts"][urlsplit(url).netloc] += 1
    for st in stats.values():
        st["fetched"] = len(todo)
    return stats


# ------------------------------------------- 大会の再生リスト（YouTube 動画一覧）
# 再生リストを持つ大会は 112 件（2026-12 時点）。ページの HTML を解析する代わりに
# innertube browse（API キー不要）で動画を取る。取得結果は tools/playlists.json に
# 7 日キャッシュし、失敗したリストは上次のキャッシュをそのまま使う（构建不中断）。


def _walk_find(node, key, out=None):
    """任意の入れ子から key を持つ値を全部集める（順序は JSON の並び順）。"""
    if out is None:
        out = []
    if isinstance(node, dict):
        for k, v in node.items():
            if k == key:
                out.append(v)
            _walk_find(v, key, out)
    elif isinstance(node, list):
        for v in node:
            _walk_find(v, key, out)
    return out


def _yt_text(node):
    if isinstance(node, str):
        return node
    if not isinstance(node, dict):
        return ""
    if isinstance(node.get("content"), str):
        return node["content"]
    if "simpleText" in node:
        return node["simpleText"]
    if "runs" in node:
        return "".join(r.get("text", "") for r in node["runs"])
    return ""


def _dur_minutes(text):
    m = re.fullmatch(r"(\d+):(\d{2})(?::(\d{2}))?", (text or "").strip())
    if not m:
        return 0.0
    a, b, c = int(m.group(1)), int(m.group(2)), m.group(3)
    if c is None:
        return round(a + b / 60.0, 2)
    return round(a * 60 + b + int(c) / 60.0, 2)


def _innertube(body, timeout=25):
    payload = dict(body)
    payload["context"] = {"client": dict(INNERTUBE_CLIENT)}
    req = urllib.request.Request(
        INNERTUBE_URL + "?key=" + INNERTUBE_KEY,
        data=json.dumps(payload, separators=(",", ":")).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "User-Agent": OG_UA,
            "Accept-Language": "ja",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        # 100 件超の再生リストは 1 MB を超える。16 MB まで読めば十分。
        return json.loads(resp.read(16000000).decode("utf-8", "ignore"))


def _playlist_items(data):
    """browse 応答から再生リスト内の動画を拾う。live=「配信済み」バッジ付き。

    YouTube の一覧は 2024 以降 lockupViewModel、以前的板は playlistVideoRenderer。
    両方拾っておけば页面改版的其中一方失效时还有兜底。
    """
    items = []
    for lk in _walk_find(data, "lockupViewModel"):
        meta = (lk.get("metadata") or {}).get("lockupMetadataViewModel") or {}
        title = _yt_text(meta.get("title", {}))
        rows = []
        for block in _walk_find(meta, "contentMetadataViewModel"):
            for row in block.get("metadataRows", []):
                parts = [_yt_text(p.get("text", {})) for p in row.get("metadataParts", [])]
                joined = " ".join([p for p in parts if p]).strip()
                if joined:
                    rows.append(joined)
        duration = ""
        for badge in _walk_find(lk, "thumbnailBadgeViewModel"):
            text = badge.get("text", "")
            if re.fullmatch(r"\d+:\d+(?::\d+)?", (text or "").strip()):
                duration = text
                break
        live = any("配信済み" in r for r in rows)
        items.append(
            {
                "id": lk.get("contentId") or "",
                "t": title,
                "m": _dur_minutes(duration),
                "ch": rows[0] if rows else "",
                "live": live,
            }
        )
    for pv in _walk_find(data, "playlistVideoRenderer"):
        items.append(
            {
                "id": pv.get("videoId") or "",
                "t": _yt_text(pv.get("title", {})),
                "m": _dur_minutes(_yt_text(pv.get("lengthText", {}))),
                "ch": _yt_text((pv.get("shortBylineText") or {})),
                "live": "配信済み" in _yt_text(pv.get("videoInfo", {})),
            }
        )
    tokens = []
    for cont in _walk_find(data, "continuationCommand"):
        if cont.get("token"):
            tokens.append(cont["token"])
    return items, tokens


def fetch_playlist_items(pid, timeout=25):
    """1 本の再生リストを全件取得（最大 PLAYLISTS_MAX_PAGES ページ）。失败时抛异常。"""
    data = _innertube({"browseId": "VL" + pid}, timeout=timeout)
    items, tokens = _playlist_items(data)
    pages = 0
    while tokens and pages < PLAYLISTS_MAX_PAGES:
        data = _innertube({"continuation": tokens[0]}, timeout=timeout)
        more, tokens = _playlist_items(data)
        if not more:
            break
        items.extend(more)
        pages += 1
    seen = set()
    out = []
    for it in items:
        vid = it.get("id") or ""
        if len(vid) != 11 or vid in seen:
            continue
        seen.add(vid)
        out.append(it)
    return out


def _read_playlists_file(path):
    cache = {"ts": 0, "pl": {}}
    if not os.path.exists(path):
        return cache
    try:
        with open(path, "r", encoding="utf-8") as fh:
            data = json.load(fh)
    except Exception:
        return cache
    if not isinstance(data, dict):
        return cache
    ts = data.get("ts")
    if isinstance(ts, (int, float)) and not isinstance(ts, bool):
        cache["ts"] = int(ts)
    raw = data.get("pl")
    if isinstance(raw, dict):
        for pid, ent in raw.items():
            if isinstance(pid, str) and isinstance(ent, dict) and isinstance(ent.get("items"), list):
                cache["pl"][pid] = ent
    return cache


def _load_playlists_cache():
    """读仓库里的 tools/playlists.json 与 CI 缓存 .cache/playlists.json，按每个播放列表的 ts 取较新的。

    这样 CI 里较旧的 actions/cache 不会覆盖仓库里较新的缓存；ts 相同则保留仓库里的那条。
    """
    cache = {"ts": 0, "pl": {}}
    for path in (PLAYLISTS_CACHE, PLAYLISTS_CI_CACHE):
        part = _read_playlists_file(path)
        if part["ts"] > cache["ts"]:
            cache["ts"] = part["ts"]
        for pid, ent in part["pl"].items():
            old = cache["pl"].get(pid)
            if old is None or int(ent.get("ts") or 0) > int(old.get("ts") or 0):
                cache["pl"][pid] = ent
    return cache


def _write_playlists_file(path, data):
    try:
        parent = os.path.dirname(path)
        if parent and not os.path.isdir(parent):
            os.makedirs(parent)
        tmp = path + ".tmp"
        with open(tmp, "w", encoding="utf-8", newline="\n") as fh:
            json.dump(data, fh, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
            fh.write("\n")
        os.replace(tmp, path)
        return True
    except Exception:
        return False


def _save_playlists_cache(cache):
    data = {"ts": int(cache.get("ts") or 0), "pl": dict(sorted(cache["pl"].items()))}
    ok = _write_playlists_file(PLAYLISTS_CACHE, data)
    _write_playlists_file(PLAYLISTS_CI_CACHE, data)
    return ok


def attach_playlist_items(events, refresh=False, offline=False):
    """大会の再生リストから「配信済み」動画だけ抜き、events[].pn と {eid: rows} を作る。

    返回 info（构建报告用）。rows は [動画ID, タイトル, 分, チャンネル] の配列。
    """
    info = {
        "events": len(events),
        "with_link": 0,
        "playlists": 0,
        "attempted": 0,
        "fetched": 0,
        "from_cache": 0,
        "failed": [],
        "items": 0,
        "live": 0,
        "events_ok": 0,
        "saved": False,
        "ts": 0,
    }
    by_event = {}
    pids = []
    for ev in events:
        match = re.search(r"[?&]list=([A-Za-z0-9_-]+)", ev.get("playlist") or "")
        if not match:
            continue
        info["with_link"] += 1
        by_event[ev["i"]] = match.group(1)
        pids.append(match.group(1))
    pids = sorted(set(pids))
    info["playlists"] = len(pids)
    if not pids:
        info["out"] = {}
        return info

    cache = _load_playlists_cache()
    now = int(time.time())
    todo = []
    for pid in pids:
        ent = cache["pl"].get(pid) or {}
        fresh = bool(ent.get("items") is not None and (now - int(ent.get("ts") or 0)) < PLAYLISTS_TTL)
        if offline:
            if ent.get("items") is not None:
                info["from_cache"] += 1
        elif refresh or not fresh:
            todo.append(pid)
        else:
            info["from_cache"] += 1
    info["attempted"] = len(todo)

    if todo:
        print("playlists: fetching {} list(s)".format(len(todo)))

        def work(pid):
            err = ""
            for attempt in range(3):
                try:
                    return pid, fetch_playlist_items(pid), ""
                except Exception as exc:  # 网络/页面结构变化都当作可重试失败
                    err = "{}: {}".format(type(exc).__name__, exc)
                    time.sleep(1.5 * (attempt + 1) + random.random())
            return pid, None, err

        with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
            for pid, items, err in pool.map(work, todo):
                if items is None:
                    info["failed"].append((pid, err))
                    continue
                cache["pl"][pid] = {"ts": now, "items": items}
                info["fetched"] += 1
        cache["pl"] = {pid: ent for pid, ent in cache["pl"].items() if pid in set(pids)}
        cache["ts"] = now
        info["saved"] = _save_playlists_cache(cache)

    out = {}
    total_items = 0
    total_live = 0
    seen_pids = set()
    for ev in events:
        pid = by_event.get(ev["i"])
        if not pid:
            continue
        items = (cache["pl"].get(pid) or {}).get("items") or []
        live = [it for it in items if it.get("live")]
        if items and not live:
            # 「配信済み」バッジが取れない＝YouTube 側の表記変更。全部残して空表示を避ける。
            live = list(items)
        rows = [
            [it["id"], it["t"], it["m"], it["ch"]]
            for it in live
            if it.get("id") and it.get("t") and it.get("m")
        ]
        if pid not in seen_pids:
            # 複数の大会が同じ再生リストを共有する場合があるので、集計は 1 本 1 回だけ。
            seen_pids.add(pid)
            total_items += len(items)
            total_live += len(live)
        if rows:
            out[ev["i"]] = rows
            ev["pn"] = len(rows)
            info["events_ok"] += 1
    info["items"] = total_items
    info["live"] = total_live
    info["out"] = out
    info["ts"] = cache["ts"]
    return info


# ---------------------------------------------------- 播放量（YouTube Data API）

def _load_views_cache():
    """读取 .cache/yt-views.json；缺失或损坏时返回空缓存（不抛异常）。

    v:  视频 ID → 播放量
    av: 视频 ID → "ok" | "private" | "deleted"（只有 API 成功判定过的 ID 才在）
    """
    cache = {"ts": 0, "v": {}, "av": {}, "avts": 0, "corrupt": False}
    if not os.path.exists(VIEWS_CACHE):
        return cache
    try:
        with open(VIEWS_CACHE, "r", encoding="utf-8") as fh:
            data = json.load(fh)
    except Exception:
        cache["corrupt"] = True
        return cache
    if not isinstance(data, dict):
        cache["corrupt"] = True
        return cache
    ts = data.get("ts")
    if isinstance(ts, (int, float)) and not isinstance(ts, bool):
        cache["ts"] = int(ts)
    avts = data.get("avts")
    if isinstance(avts, (int, float)) and not isinstance(avts, bool):
        cache["avts"] = int(avts)
    raw = data.get("v")
    if isinstance(raw, dict):
        for vid, n in raw.items():
            if (
                isinstance(vid, str)
                and isinstance(n, int)
                and not isinstance(n, bool)
                and n >= 0
            ):
                cache["v"][vid] = n
    raw_av = data.get("av")
    if isinstance(raw_av, dict):
        for vid, st in raw_av.items():
            if isinstance(vid, str) and st in ("ok", "private", "deleted"):
                cache["av"][vid] = st
    return cache


def _save_views_cache(cache):
    """原子写入缓存（先写临时文件再替换）；失败返回 False，不影响构建。"""
    try:
        parent = os.path.dirname(VIEWS_CACHE)
        if parent and not os.path.isdir(parent):
            os.makedirs(parent)
        tmp = VIEWS_CACHE + ".tmp"
        with open(tmp, "w", encoding="utf-8", newline="\n") as fh:
            json.dump(
                {
                    "ts": int(cache.get("ts") or 0),
                    "v": cache.get("v") or {},
                    "av": cache.get("av") or {},
                    "avts": int(cache.get("avts") or 0),
                },
                fh,
                ensure_ascii=False,
                separators=(",", ":"),
                sort_keys=True,
            )
            fh.write("\n")
        os.replace(tmp, VIEWS_CACHE)
        return True
    except Exception:
        return False


def fetch_youtube_views(ids, key, timeout=20):
    """按 50 个 ID 一批取 statistics.viewCount。

    返回 (results, found, missing, error, requests)：
    - results: {id: 播放量}（有统计数字的）
    - found:   响应里出现的 id 集合（视频存在、公开可访问）
    - missing: 请求了但响应里没有的 id（已删除 / 非公开 / 不可访问）
    - error 已脱敏（不含 key / 完整 URL）；任一批次失败时中止后续批次，
      保留已成功取到的部分（此时 missing 不完整，调用方不要当成全量结果）。
    """
    results = {}
    found = set()
    missing = []
    requests = 0
    if not ids or not key:
        return results, found, missing, "", 0
    for start in range(0, len(ids), YT_VIEWS_BATCH):
        chunk = ids[start:start + YT_VIEWS_BATCH]
        query = urlencode(
            {
                "part": "statistics",
                "id": ",".join(chunk),
                "key": key,
            }
        )
        req = urllib.request.Request(
            YT_API_URL + "?" + query,
            headers={
                "User-Agent": "KZHREPO-build/1.0",
                "Accept": "application/json",
            },
        )
        requests += 1
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                payload = json.loads(resp.read(2000000).decode("utf-8", "ignore"))
        except urllib.error.HTTPError as exc:
            return results, found, missing, "HTTP {}（第 {} 批起中止）".format(exc.code, requests), requests
        except Exception as exc:
            return results, found, missing, "{}（第 {} 批起中止）".format(type(exc).__name__, requests), requests
        items = payload.get("items") if isinstance(payload, dict) else None
        if not isinstance(items, list):
            return results, found, missing, "响应格式异常（第 {} 批起中止）".format(requests), requests
        got = set()
        for item in items:
            if not isinstance(item, dict):
                continue
            vid = item.get("id")
            if not isinstance(vid, str) or not vid:
                continue
            got.add(vid)
            stats = item.get("statistics")
            raw = stats.get("viewCount") if isinstance(stats, dict) else None
            try:
                n = int(raw)
            except (TypeError, ValueError):
                continue
            if n >= 0:
                results[vid] = n
        found.update(got)
        missing.extend(vid for vid in chunk if vid not in got)
        time.sleep(0.05)
    return results, found, missing, "", requests


# oEmbed で「非公開」と「削除/利用不可」を分けるための補助。
# 200=そのまま視聴可、401/403=非公開・メンバー限定など、404/410=削除・存在しない。
# 通常の公開動画でも 401 になるのは「埋め込み禁止」だけなので、API で欠落した ID にだけ使う。
def _oembed_state(vid, timeout=10):
    url = "https://www.youtube.com/oembed?" + urlencode(
        {"url": "https://www.youtube.com/watch?v=" + vid, "format": "json"}
    )
    req = urllib.request.Request(url, headers={"User-Agent": OG_UA, "Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            resp.read(2048)
            return "ok"
    except urllib.error.HTTPError as exc:
        if exc.code in (401, 403):
            return "private"
        if exc.code in (400, 404, 410):
            return "deleted"
        return ""
    except Exception:
        return ""


def classify_missing_youtube(ids):
    """对 API 缺失的 ID 做一次 oEmbed 分类；取不到结果的 ID 不写入。"""
    out = {}
    if not ids:
        return out
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        for vid, st in zip(ids, pool.map(_oembed_state, ids)):
            if st:
                out[vid] = st
    return out


def attach_view_counts(streams, refresh=False, offline=False):
    """为 streams 中的 YouTube 行补 vw（播放量）与 av（可访问状态）。

    - 缓存新鲜时只补抓缓存里没有的新视频；超过 TTL 或 refresh 时全量刷新。
    - 无 key 时只读缓存（av 也来自缓存）；API 失败保留旧缓存，构建继续。
    - av: "ok"（API 返回）/ "private"（API 缺失且 oEmbed 401/403）/
          "deleted"（API 缺失且 oEmbed 400/404/410）；判不出来的不写。
    """
    rows = [s for s in streams if s.get("p") == "youtube" and s.get("v")]
    ids = sorted({s["v"] for s in rows})
    info = {
        "rows": len(rows),
        "ids": len(ids),
        "cached_before": 0,
        "cache_size": 0,
        "fetched": 0,
        "attached": 0,
        "missing": 0,
        "requests": 0,
        "status": "empty",
        "error": "",
        "ts": 0,
        "saved": False,
        "corrupt": False,
        "avail": {"ok": 0, "private": 0, "deleted": 0, "unknown": 0},
        "checked": 0,
    }
    if not ids:
        return info

    cache = _load_views_cache()
    info["cached_before"] = len(cache["v"])
    info["corrupt"] = cache["corrupt"]
    info["ts"] = cache["ts"]
    key = "" if offline else (os.environ.get("KZ_YT_API_KEY") or "").strip()
    now = int(time.time())
    full = refresh or not cache["ts"] or (now - cache["ts"]) >= YT_VIEWS_TTL
    targets = ids if full else [vid for vid in ids if vid not in cache["v"]]
    av = dict(cache.get("av") or {})

    if key and targets:
        results, found, missing, error, requests = fetch_youtube_views(targets, key)
        info["requests"] = requests
        info["error"] = error
        info["fetched"] = len(results)
        if results:
            cache["v"].update(results)
        if full and not error:
            cache["ts"] = now
            info["ts"] = now
            cache["v"] = {vid: n for vid, n in cache["v"].items() if vid in ids}
        if not error:
            # 状态判定只在这一轮所有批次都成功时更新，避免把部分缺失当成全量缺失
            for vid in targets:
                if vid in found:
                    av[vid] = "ok"
            if missing:
                for vid, st in classify_missing_youtube(missing).items():
                    av[vid] = st
            if full:
                av = {vid: av[vid] for vid in ids if vid in av}
            cache["av"] = av
            cache["avts"] = now
        info["saved"] = _save_views_cache(cache)
        if error:
            info["status"] = "error"
        elif full:
            info["status"] = "ok"
        else:
            info["status"] = "incremental"
    elif key:
        info["status"] = "cached"
    else:
        info["status"] = "no-key"

    counts = Counter()
    for s in rows:
        if s["v"] in cache["v"]:
            s["vw"] = cache["v"][s["v"]]
            info["attached"] += 1
        st = av.get(s["v"])
        if st:
            s["av"] = st
            counts[st] += 1
        else:
            counts["unknown"] += 1
    info["missing"] = info["rows"] - info["attached"]
    info["cache_size"] = len(cache["v"])
    info["avail"] = {
        "ok": counts["ok"],
        "private": counts["private"],
        "deleted": counts["deleted"],
        "unknown": counts["unknown"],
    }
    info["checked"] = counts["ok"] + counts["private"] + counts["deleted"]
    return info


def _fmt_views_ts(ts):
    if not ts:
        return "未执行"
    try:
        return datetime.datetime.fromtimestamp(int(ts)).strftime("%Y-%m-%d %H:%M")
    except Exception:
        return "—"


def parse_live_time(ws):
    """直播时间 表：年合计，用于校验。返回 {year: hours_total}"""
    years = {}
    hdr = [norm(c.value) for c in ws[1]]
    for i, h in enumerate(hdr):
        m = re.match(r"^(\d{4})", h)
        if m:
            years[int(m.group(1))] = i
    totals = {}
    for r in range(2, ws.max_row + 1):
        label = norm(ws.cell(r, 1).value)
        if label in ("合计", "合計", "总计"):
            for y, col in years.items():
                v = num(ws.cell(r, col + 1).value)
                if v is not None:
                    totals[y] = v
    return totals


def parse_renzoku(ws):
    """联动20XX：返回 {name: hours}"""
    out = {}
    for r in range(2, ws.max_row + 1):
        name = norm_name(ws.cell(r, 1).value)
        if not name:
            continue
        v = num(ws.cell(r, 14).value)
        if v is None:
            vals = [num(ws.cell(r, c).value) for c in range(2, 14)]
            vals = [x for x in vals if x is not None]
            v = sum(vals) if vals else None
        if v is not None and v > 0 and name not in ("ソロ", "コラボ"):
            out[name] = out.get(name, 0.0) + v
    return out


# ------------------------------------------------------- 线上 Google 表格


def local_years():
    """kzhdata/ 下可识别的年册年份（按文件名，升序）。"""
    out = []
    for name in os.listdir(DATA_DIR):
        m = re.match(r"^葛葉仓库(\d{4})\.xlsx$", name)
        if m:
            out.append(int(m.group(1)))
    return sorted(out)


def infer_sheet_year(wb):
    """从线上册的月份表名推断年份；一张线上表只允许一个年份。"""
    years = sorted({int(n[:4]) for n in wb.sheetnames if re.match(r"^\d{4}\d{2}(~\d{2})?$", n)})
    if not years:
        raise RuntimeError("Google Sheet has no month sheet (e.g. 202701)")
    if len(years) > 1:
        raise RuntimeError(
            "Google Sheet contains month sheets for multiple years: {} "
            "(one online sheet = one year; remove the old year's month sheets)".format(
                ", ".join(str(y) for y in years)
            )
        )
    return years[0]


def segment_source_env(source_paths, base_env=None):
    """Pass the exact workbooks selected by this build to segment processing."""
    env = dict(os.environ if base_env is None else base_env)
    env[SEGMENT_SOURCES_ENV] = json.dumps(
        {str(year): os.path.abspath(path) for year, path in sorted(source_paths.items())},
        ensure_ascii=False, separators=(",", ":"),
    )
    return env


def fetch_google_sheet(dest, url, attempts=3, timeout=180):
    """下载公开 Google 表格（xlsx 导出）到 dest，校验后返回 dest。"""
    if "/edit" in url:
        url = url.split("/edit", 1)[0] + "/export?format=xlsx"
    data = None
    last = None
    for i in range(attempts):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "KZHREPO-build/1.0"})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                data = resp.read()
            break
        except Exception as exc:  # 重试；最后一次失败抛出
            last = exc
            if i + 1 < attempts:
                time.sleep(5 * (i + 1))
    if data is None:
        raise RuntimeError("Google Sheet download failed after {} attempts: {!r}".format(attempts, last))
    if not data.startswith(b"PK\x03\x04"):
        raise RuntimeError("Google Sheet download is not an xlsx (first bytes: {!r})".format(data[:16]))
    if len(data) < 100000:
        raise RuntimeError("Google Sheet download too small: {} bytes".format(len(data)))
    folder = os.path.dirname(dest)
    if folder and not os.path.isdir(folder):
        os.makedirs(folder)
    with open(dest, "wb") as fh:
        fh.write(data)
    return dest


def validate_year_workbook(wb, year):
    """远程册必须表齐全、且月份表属于 year（避免次年表被误当本年解析）。"""
    missing = [n for n in GOOGLE_SHEET_REQUIRED if n not in wb.sheetnames]
    if missing:
        raise RuntimeError("Google Sheet missing sheets: {}".format(", ".join(missing)))
    months = [n for n in wb.sheetnames if re.match(r"^\d{6}(~\d{2})?$", n)]
    if not months:
        raise RuntimeError("Google Sheet has no month sheet for {}".format(year))
    wrong = [n for n in months if not n.startswith(str(year))]
    if wrong:
        raise RuntimeError("Google Sheet has month sheets for another year: {}".format(", ".join(wrong)))


# --------------------------------------------------------------------- build

# 配信の長さ（時間）のヒストグラム境界（分）。8 区分。
DURATION_EDGES = (60, 120, 180, 240, 300, 360, 480)
DURATION_LABELS = ("<1", "1-2", "2-3", "3-4", "4-5", "5-6", "6-8", "8+")


def duration_bins_for(rows):
    """live_only の行から配信の長さ 8 区分を集計する（m<=0 は除外）。"""
    bins = [{"b": label, "n": 0, "h": 0.0} for label in DURATION_LABELS]
    for s in rows:
        if s["m"] <= 0:
            continue
        idx = 0
        while idx < len(DURATION_EDGES) and s["m"] >= DURATION_EDGES[idx]:
            idx += 1
        bins[idx]["n"] += 1
        bins[idx]["h"] += s["m"] / 60.0
    for row in bins:
        row["h"] = round(row["h"], 1)
    return bins


def records_for(rows):
    """最長配信・単日・単月・連続日数を rows（同一期間）から求める。"""
    day_live = defaultdict(lambda: [0.0, 0])
    month_live = defaultdict(lambda: [0.0, 0])
    for s in rows:
        day_live[s["d"]][0] += s["m"] / 60.0
        day_live[s["d"]][1] += 1
        month_live[(int(s["d"][:4]), int(s["d"][5:7]))][0] += s["m"] / 60.0
        month_live[(int(s["d"][:4]), int(s["d"][5:7]))][1] += 1

    longest = max((s for s in rows if s["m"] > 0), key=lambda s: (s["m"], s["d"]), default=None)
    day_max = max(day_live.items(), key=lambda kv: (kv[1][0], kv[1][1]), default=None)
    day_count = max(day_live.items(), key=lambda kv: (kv[1][1], kv[1][0]), default=None)
    month_max = max(month_live.items(), key=lambda kv: (kv[1][0], kv[1][1]), default=None)
    streak = None
    prev_day = None
    run_start = None
    run = 0
    for ds in sorted(day_live):
        cur = datetime.date.fromisoformat(ds)
        if prev_day is not None and (cur - prev_day).days == 1:
            run += 1
        else:
            run = 1
            run_start = cur
        if streak is None or run > streak["days"]:
            streak = {"days": run, "from": run_start.isoformat(), "to": cur.isoformat()}
        prev_day = cur

    return {
        "longest": (
            {"i": longest["i"], "d": longest["d"], "t": longest["t"], "m": round(longest["m"], 2), "u": longest["u"]}
            if longest
            else None
        ),
        "dayMax": ({"d": day_max[0], "h": round(day_max[1][0], 1), "n": day_max[1][1]} if day_max else None),
        "dayCount": ({"d": day_count[0], "n": day_count[1][1], "h": round(day_count[1][0], 1)} if day_count else None),
        "monthMax": (
            {"y": month_max[0][0], "m": month_max[0][1], "h": round(month_max[1][0], 1), "n": month_max[1][1]}
            if month_max
            else None
        ),
        "streak": streak,
    }


def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    refresh_og_images = "--refresh-og-images" in argv or "--refresh-goods-images" in argv
    refresh_views = "--refresh-views" in argv
    refresh_playlists = "--refresh-playlists" in argv
    use_google_sheet = "--google-sheet" in argv
    offline = "--offline" in argv
    sheet_paths = {}
    source_paths = {}
    years = local_years()
    if use_google_sheet:
        url = os.environ.get("KZ_SHEET_URL") or GOOGLE_SHEET_URL
        dest = fetch_google_sheet(SHEET_CACHE, url)
        wb = load_workbook(dest)
        try:
            sheet_year = infer_sheet_year(wb)
        finally:
            wb.close()
        sheet_paths[sheet_year] = dest
        years = sorted(set(years) | {sheet_year})
        log("Google Sheet: {} ({} KB, year {})".format(
            url, round(os.path.getsize(dest) / 1024.0, 1), sheet_year))
    if not years:
        raise RuntimeError("kzhdata/ has no year workbook (葛葉仓库YYYY.xlsx)")
    if not os.path.isdir(OUT_DIR):
        os.makedirs(OUT_DIR)

    ctx = {"anomalies": [], "errors": []}
    for y in range(min(years), max(years) + 1):
        if y not in years:
            ctx["errors"].append("缺少年份: {}（kzhdata 无对应文件）".format(y))
    streams = []
    songs = []
    events = []
    goods = []
    collections = []
    milestones = []
    links = []
    subscribers = []
    official_hours = {}
    # 联动时长：按年的「联动20XX」表（{year: {name: hours}}）。2023 年以后的相手时长取这张表。
    renzoku_by_year = {}
    renzoku_detail = {}
    window_unknown = []
    summary_issues = []
    missing_summary_rows = []
    special_actual = {}
    same_period_ctx = {}
    same_period_issues = []
    file_info = []

    for year in years:
        path = sheet_paths.get(year) or os.path.join(DATA_DIR, "葛葉仓库{}.xlsx".format(year))
        if not os.path.exists(path):
            ctx["errors"].append("缺少文件: kzhdata/葛葉仓库{}.xlsx".format(year))
            continue
        source_paths[str(year)] = path
        wb = load_workbook(path)
        wb_form = None
        if any(n.startswith("联动") for n in wb.sheetnames):
            try:
                wb_form = load_workbook_formulas(path)
            except Exception:
                wb_form = None
        if year in sheet_paths:
            validate_year_workbook(wb, year)
        months_found = []
        month_keys = []
        for name in wb.sheetnames:
            if re.match(r"^\d{6}$", name):
                month_keys.append((int(name[4:6]), name))
            elif re.match(r"^\d{6}~\d{2}$", name):
                # 2018 的合并表 201803~06：从 3 月开始
                month_keys.append((int(name[4:6]), name))
        month_keys.sort()
        year_streams = 0
        year_records = []
        month_rows_for_cut = {} if year >= 2023 else None
        for idx, (m, name) in enumerate(month_keys):
            ws = wb[name]
            got, footer, _ = parse_month_sheet(ws, year, m, ctx, sheet_name=name)
            if month_rows_for_cut is not None:
                month_rows_for_cut[name] = collect_month_rows(ws, year, m)
            streams.extend(got)
            year_records.extend(got)
            year_streams += len(got)
            months_found.append("{}:{}".format(name, len(got)))
            if footer:
                official_hours[(year, m)] = footer
        if year_records:
            annotate_program_flags(year_records)
            for s in year_records:
                s["w"] = stream_window(s)
                if s["w"] == "unknown":
                    window_unknown.append((year, s.get("i"), s.get("d"), s.get("t"), s.get("n") or "", s.get("_fill") or ""))
            program_rows_by_sheet = defaultdict(set)
            program_names_by_month = defaultdict(set)
            for s in year_records:
                if not (s.get("pg") or s.get("px")):
                    continue
                sh = s.get("_sheet") or ""
                for row in s.get("_rows") or []:
                    program_rows_by_sheet[sh].add(row)
                try:
                    mon = int(s.get("d", "")[5:7])
                except Exception:
                    continue
                for nm in s.get("r") or []:
                    program_names_by_month[mon].add(nm)
            issues = []
            detail = parse_renzoku_detailed(
                wb, wb_form, year, program_rows_by_sheet, program_names_by_month,
                issues, special_actual)
            renzoku_detail[year] = detail
            if year >= 2023:
                same_period_ctx[year] = {
                    "month_rows": month_rows_for_cut or {},
                    "program_rows": program_rows_by_sheet,
                    "program_names": program_names_by_month,
                }
            for issue in issues:
                summary_issues.append("{}: {}".format(year, issue))
            bucket = {}
            for nm, ent in detail.items():
                if ent.get("total") and ent["total"] > 0:
                    bucket[nm] = bucket.get(nm, 0.0) + ent["total"]
            if bucket:
                renzoku_by_year[year] = bucket
        # 歌 / 大会企划 / グッズ / 直播合集 是累计表：越晚的文件越全，后写覆盖前写
        if "歌" in wb.sheetnames:
            songs = parse_songs(wb["歌"])
        if "大会企画" in wb.sheetnames:
            events = parse_events(wb["大会企画"])
        if "グッズ&イベント" in wb.sheetnames:
            goods = parse_goods(wb["グッズ&イベント"])
        if "直播合集" in wb.sheetnames:
            collections = parse_collections(wb["直播合集"])
        if "概要" in wb.sheetnames:
            milestones, links, _raw = parse_overview(wb["概要"])
        if "订阅推移" in wb.sheetnames:
            latest_subs = parse_subscribers(wb["订阅推移"])
            if len(latest_subs) >= len(subscribers):
                subscribers = latest_subs
        if "直播时间" in wb.sheetnames:
            for y, h in parse_live_time(wb["直播时间"]).items():
                official_hours[("year", y)] = h
        file_info.append(
            {
                "file": (
                    "Google Sheet ({})".format(year)
                    if year in sheet_paths
                    else "kzhdata/葛葉仓库{}.xlsx".format(year)
                ),
                "months": ", ".join(months_found),
                "streams": year_streams,
            }
        )
        if wb_form is not None:
            try:
                wb_form.close()
            except Exception:
                pass
        wb.close()

    # ------------------------------------------------------------ normalize
    # 构建期数据修正：独立数据文件按视频ID/日期标题匹配，不依赖 .tmp 或行号。
    correction_issues = []
    correction_items = load_stream_corrections()
    corr_stats = apply_stream_corrections(streams, correction_items, correction_issues)
    # 切り抜き（k=clip）は本編のコラボ相手を引き継がない：
    # カードに相手を出さず、コラボ相手の本数・時間にも数えない（時間は元々 live のみ）。
    apply_whole_stream_solo(streams)
    solo_total = sum(1 for s in streams if s.get("solo"))
    mixed_solo = sum(1 for s in streams if s.get("solo") and s.get("r"))
    solo_by_year = Counter(s["d"][:4] for s in streams if s.get("solo"))
    # 快速筛选六类（互斥，至多一个）
    for s in streams:
        s["live"] = ordinary_live(s)
        if s["k"] != "live":
            continue
        c = s.get("c") or ""
        if c in SONG_CONTENTS:
            s["q"] = "song"
        elif c == "ライブ":
            s["q"] = "liveshow"
        elif s.get("pg"):
            s["q"] = "kuronan" if s["pg"] == "k" else "cellmates"
        elif s["live"] and s["w"] != "unknown":
            s["q"] = s["w"]
    # 节目参与统计：每人每期只计一次；时长按可核实的分段累计（保持原始分钟精度）
    prog_by_year = defaultdict(lambda: defaultdict(lambda: [0, 0.0]))
    prog_rel_minutes = defaultdict(lambda: defaultdict(float))
    prog_yc_count = defaultdict(lambda: defaultdict(int))
    for s in streams:
        is_pg = bool(s.get("pg"))
        is_px = bool(s.get("px"))
        if not (is_pg or is_px):
            continue
        year_key = s["d"][:4]
        names = s.get("r") or []
        if is_pg and s["k"] == "live" and (s.get("c") or "") not in BANGUMI_CONTENTS:
            for nm in names:
                prog_rel_minutes[year_key][nm] += float(s.get("m") or 0.0)
        if not is_pg:
            continue
        if s["k"] != "clip" and not (s["k"] == "live" and (s.get("c") or "") in BANGUMI_CONTENTS):
            for nm in names:
                prog_yc_count[year_key][nm] += 1
        people = []
        for nm in names:
            if nm and nm not in people:
                people.append(nm)
        if not people:
            continue
        durations = {nm: 0.0 for nm in people}
        for seg in s.get("_segs") or []:
            sm = float(seg.get("m") or 0.0)
            if sm <= 0:
                continue
            targets = seg.get("r") or people
            for nm in targets:
                if nm in durations:
                    durations[nm] += sm
        for nm in people:
            actual_h = special_actual.get((s["d"], nm))
            if actual_h is not None:
                dm = float(actual_h) * 60.0
            else:
                dm = durations.get(nm, 0.0)
                if dm <= 0:
                    dm = float(s.get("m") or 0.0)
            cell = prog_by_year[year_key][nm]
            cell[0] += 1
            cell[1] += dm
    # 2023+ 同期预计算：以站点唯一截止日（全部数据最新日）按历年同日截断，闰年 02-29 -> 02-28。
    latest_date_str = max((s.get("d") or "" for s in streams), default="")
    same_cutoff_by_year = same_period_cutoff_dates(
        [y for y in years if y >= 2023], latest_date_str)
    same_period_prog = compute_same_period_program_hours(
        streams, special_actual, same_cutoff_by_year)
    same_period_base = compute_same_period_linkage_hours(
        renzoku_detail, same_period_ctx, same_cutoff_by_year, same_period_issues)
    streams.sort(key=lambda s: (s["d"], s["i"]))
    songs.sort(key=lambda x: x["d"])
    events.sort(key=lambda x: x["date"] or x["dateText"])
    goods.sort(key=lambda x: x["d"], reverse=True)
    og_jobs = [(g, g.get("u") or "", "goods") for g in goods]
    og_jobs += [(e, e.get("announce") or e.get("playlist") or "", "events") for e in events]
    og_stats = attach_og_images(og_jobs, refresh=refresh_og_images, offline=offline)
    goods_img = og_stats.get("goods") or {"ok": 0, "with_url": 0, "total": 0, "fetched": 0, "hosts": Counter()}
    events_img = og_stats.get("events") or {"ok": 0, "with_url": 0, "total": 0, "fetched": 0, "hosts": Counter()}
    subscribers.sort(key=lambda x: (x["d"], x["n"]))

    # 播放量：构建时从 YouTube Data API 取（无 key / 失败时用缓存，构建继续）
    views_info = attach_view_counts(streams, refresh=refresh_views, offline=offline)
    if views_info["status"] != "empty":
        print("views: {} ids, {} attached, {} missing, {} requests (status: {})".format(
            views_info["ids"], views_info["attached"], views_info["missing"],
            views_info["requests"], views_info["status"]))

    # 大会の再生リスト：配信済み動画だけを取って events[].pn と playlists.js にする
    pl_info = attach_playlist_items(events, refresh=refresh_playlists, offline=offline)
    if pl_info["playlists"]:
        print("playlists: {} list(s), {} event(s) expandable, {} videos ({} live), fetched {} / failed {}".format(
            pl_info["playlists"], pl_info["events_ok"], pl_info["items"], pl_info["live"],
            pl_info["fetched"], len(pl_info["failed"])))
    site_vids = {s.get("v") for s in streams if s.get("p") == "youtube" and s.get("v")}
    for ev in events:
        rows = pl_info["out"].get(ev["i"])
        if rows is not None:
            ev["plm"] = sum(1 for row in rows if row and row[0] in site_vids)

    # ------------------------------------------------------------- aggregates
    live = [s for s in streams if s["k"] == "live"]
    clips = [s for s in streams if s["k"] == "clip"]
    shorts = [s for s in streams if s["k"] == "short"]

    monthly = OrderedDict()
    for y in range(min(years), max(years) + 1):
        for m in range(1, 13):
            monthly[(y, m)] = {"h": 0.0, "lh": 0.0, "n": 0, "cn": 0, "sn": 0, "chat": 0}
    for s in streams:
        y, m = int(s["d"][:4]), int(s["d"][5:7])
        cell = monthly[(y, m)]
        cell["n"] += 1
        cell["h"] += s["m"] / 60.0
        if s["k"] == "live":
            cell["lh"] += s["m"] / 60.0
        elif s["k"] == "clip":
            cell["cn"] += 1
        elif s["k"] == "short":
            cell["sn"] += 1

    yearly = OrderedDict()
    for y in range(min(years), max(years) + 1):
        rows = [s for s in streams if s["d"][:4] == str(y)]
        yearly[y] = {
            "h": round(sum(r["m"] for r in rows) / 60.0, 1),
            "lh": round(sum(r["m"] for r in rows if r["k"] == "live") / 60.0, 1),
            "n": len(rows),
            "live": sum(1 for r in rows if r["k"] == "live"),
        }

    calendar = {}
    for s in live:
        if not s["m"]:
            continue
        cell = calendar.setdefault(s["d"], [0.0, 0])
        cell[0] += s["m"] / 60.0
        cell[1] += 1
    calendar = {k: [round(v[0], 2), v[1]] for k, v in sorted(calendar.items())}

    game_counter = Counter()
    game_hours = defaultdict(float)
    for s in live:
        key = s["c"] or "未分類"
        game_counter[key] += 1
        game_hours[key] += s["m"] / 60.0
    games = [
        {"name": n, "count": game_counter[n], "h": round(game_hours[n], 1)}
        for n in sorted(game_counter, key=lambda n: (-game_hours[n], -game_counter[n]))
    ][:24]

    # ゲーム別ページ用：配信以外の内容・複数タイトル併記を除いた一覧
    NON_GAME = {
        "",
        "未分類",
        "雑談",
        "歌",
        "歌ってみた",
        "公式番組",
        "番組",
        "ライブ",
        "案件",
        "Twitter",
        "宣伝",
        "インタビュー",
        "同時視聴",
        "その他",
        # 内容欄がゲーム名でない代表例（告知・企画・衣装など）
        "告知",
        "告知配信",
        "企画",
        "バラエティ企画",
        "PR配信",
        "ＰＲ配信",
        "凸待ち",
        "逆凸",
        "新衣装お披露目",
        "新衣装公開",
        "新衣装配信",
        "3Dお披露目",
        "オフイベント動画",
        "前日雑談",
        "控室インタビュー",
        "競馬",
        "漫画朗読",
    }
    game_map = {}
    for s in live:
        name = s["c"]
        if name in NON_GAME or "/" in name or len(name) > 40:
            continue
        g = game_map.setdefault(
            name,
            {"n": name, "s": 0, "h": 0.0, "l": "", "f": "", "y": defaultdict(lambda: [0, 0.0]), "ym": defaultdict(lambda: [0, 0.0]), "p": defaultdict(lambda: [0, 0.0]), "py": defaultdict(lambda: defaultdict(lambda: [0, 0.0]))},
        )
        g["s"] += 1
        g["h"] += s["m"] / 60.0
        yr = s["d"][:4]
        ym = s["d"][:7]
        g["y"][yr][0] += 1
        g["y"][yr][1] += s["m"] / 60.0
        g["ym"][ym][0] += 1
        g["ym"][ym][1] += s["m"] / 60.0
        if not g["l"] or s["d"] < g["l"]:
            g["l"] = s["d"]
        if s["d"] > g["f"]:
            g["f"] = s["d"]
        for nm in s["r"]:
            g["p"][nm][0] += 1
            g["p"][nm][1] += s["m"] / 60.0
            # 年份筛选时的「よく一緒に遊ぶ相手」用（年 → 相手 → [本数, 分]）
            g["py"][yr][nm][0] += 1
            g["py"][yr][nm][1] += s["m"] / 60.0
    games_detail = []
    # ゲーム页は「1 時間以上プレイした単一タイトル」を出し、前端は 60 件ずつ「さらに表示」する。
    # 0 分の告知・VTR・CM など（内容欄がゲーム名でない行）を落とすための下限。
    for g in sorted(game_map.values(), key=lambda x: (-x["h"], -x["s"])):
        if g["h"] < 1.0:
            continue
        games_detail.append(
            {
                "n": g["n"],
                "s": g["s"],
                "h": round(g["h"], 1),
                "l": g["l"],
                "f": g["f"],
                "y": {k: [v[0], round(v[1], 1)] for k, v in sorted(g["y"].items())},
                "p": [
                    {"n": n, "s": v[0], "h": round(v[1], 1)}
                    for n, v in sorted(g["p"].items(), key=lambda kv: (-kv[1][1], -kv[1][0]))[:8]
                ],
                # 年別ページ用：年ごとの上位 8 人（[名前, 本数, 時間] の配列でサイズを抑える）
                "py": {
                    yr: [
                        [n, v[0], round(v[1], 1)]
                        for n, v in sorted(vals.items(), key=lambda kv: (-kv[1][1], -kv[1][0]))[:8]
                    ]
                    for yr, vals in sorted(g["py"].items())
                },
            }
        )

    # 年度页「月別のゲーム」用：各年の各月トップ 2 タイトル＋その他。
    # games_detail と同じ「1 時間以上」のゲームだけを対象にする（非ゲーム・雑談は含めない）。
    games_monthly = {}
    for y in range(min(years), max(years) + 1):
        a_list, b_list, o_list = [], [], []
        for m in range(1, 13):
            ym = "{}-{:02d}".format(y, m)
            rows = [
                (g["n"], g["ym"][ym][1], g["ym"][ym][0])
                for g in game_map.values()
                if g["h"] >= 1.0 and g["ym"].get(ym) and g["ym"][ym][1] > 0
            ]
            rows.sort(key=lambda kv: (-kv[1], -kv[2]))
            a = [rows[0][0], round(rows[0][1], 1)] if rows else ["", 0.0]
            b = [rows[1][0], round(rows[1][1], 1)] if len(rows) > 1 else ["", 0.0]
            a_list.append(a)
            b_list.append(b)
            o_list.append(round(sum(r[1] for r in rows[2:]), 1))
        games_monthly[str(y)] = {"a": a_list, "b": b_list, "o": o_list}

    partner_map = defaultdict(
        lambda: {
            "n": "", "so": 0, "ev": 0, "l": "", "f": "",
            "years": set(), "cnt": defaultdict(int),
            "yc": defaultdict(int), "hr": defaultdict(float),
        }
    )
    for s in streams:
        if s.get("px") and not s.get("_partner_fix"):
            continue
        year_key = s["d"][:4]
        for name in s["r"]:
            p = partner_map[name]
            p["n"] = name
            p["years"].add(year_key)
            p["cnt"][year_key] += 1
            # 年度总结的「コラボ本数」：切片（clip）と番組（公式番組/番組）を除く。Shorts は含める。
            if s["k"] != "clip" and not (s["k"] == "live" and s["c"] in BANGUMI_CONTENTS):
                p["yc"][year_key] += 1
            # 2022 年以前の自算时长口径（番組は含めない）
            if s["k"] == "live" and s["c"] not in BANGUMI_CONTENTS:
                p["hr"][year_key] += s["m"] / 60.0
            if not p["l"] or s["d"] < p["l"]:
                p["l"] = s["d"]
            if s["d"] > p["f"]:
                p["f"] = s["d"]
    for sg in songs:
        for name in sg["r"]:
            # 歌・大会だけに登場する相手は streams 側で名前が入らないので、ここで必ず入れる
            p = partner_map[name]
            p["n"] = name
            p["so"] += 1
            if not p["l"] or sg["d"] < p["l"]:
                p["l"] = sg["d"]
    for ev in events:
        for name in ev["members"]:
            p = partner_map[name]
            p["n"] = name
            p["ev"] += 1
    # 联动拆成「不含两档节目」的 y / yc 与「可加回节目」的 yp；
    # 2023+ 的合计取原表值，并按原表 SUMIFS 公式条件减去已计入的节目原始行；
    # 缺个人汇总行时普通联动按原规则为 0，但节目仍单独补上。
    partner_rows_out = []
    for p in partner_map.values():
        name = p["n"]
        y_out, yp_out, yc_out = {}, {}, {}
        ys_out, yps_out = {}, {}
        for year_key in sorted(p["years"]):
            try:
                yi = int(year_key)
            except ValueError:
                continue
            pg_count, pg_minutes = prog_by_year.get(year_key, {}).get(name, [0, 0.0])
            pg_hours = float(pg_minutes) / 60.0
            base_count = int(p["cnt"].get(year_key, 0)) - int(pg_count)
            if base_count < 0:
                base_count = 0
            base_yc = int(p["yc"].get(year_key, 0)) - int(prog_yc_count.get(year_key, {}).get(name, 0))
            if base_yc < 0:
                base_yc = 0
            if yi >= 2023:
                ent = renzoku_detail.get(yi, {}).get(name)
                if ent is None:
                    missing_summary_rows.append((yi, name, int(p["cnt"].get(year_key, 0)), pg_count, pg_hours))
                    base_hours = 0.0
                else:
                    base_hours = float(ent.get("total") or 0.0) - float(ent.get("included") or 0.0)
                    if base_hours < -1e-6:
                        summary_issues.append(
                            "{} {}: 联动表合计 {:.6f} 小于已计入节目 {:.6f}".format(
                                yi, name, float(ent.get("total") or 0.0), float(ent.get("included") or 0.0)))
                        base_hours = 0.0
                    elif base_hours < 0:
                        base_hours = 0.0
            else:
                base_hours = p["hr"].get(year_key, 0.0) - prog_rel_minutes.get(year_key, {}).get(name, 0.0) / 60.0
                if base_hours < 0:
                    base_hours = 0.0
            y_out[year_key] = [base_count, round(base_hours, 8)]
            yc_out[year_key] = base_yc
            if pg_count:
                yp_out[year_key] = [int(pg_count), round(pg_hours, 8)]
            if yi >= 2023 and year_key in y_out:
                same_h = same_period_base.get(yi, {}).get(name, 0.0)
                ys_out[year_key] = round(same_h, 8)
                same_ph = same_period_prog.get(year_key, {}).get(name, 0.0)
                if year_key in yp_out or same_ph > 1e-9:
                    yps_out[year_key] = round(same_ph, 8)
        s_base = sum(v[0] for v in y_out.values())
        h_base = sum(v[1] for v in y_out.values())
        s_prog = sum(v[0] for v in yp_out.values())
        h_prog = sum(v[1] for v in yp_out.values())
        row = {
            "n": name,
            "s": s_base,
            "h": round(h_base, 8),
            "ps": s_prog,
            "ph": round(h_prog, 8),
            "so": p["so"],
            "ev": p["ev"],
            "l": p["l"],
            "f": p["f"],
            "y": {k: y_out[k] for k in sorted(y_out)},
            "yp": {k: yp_out[k] for k in sorted(yp_out)},
            "yc": {k: yc_out[k] for k in sorted(yc_out)},
        }
        if ys_out:
            row["ys"] = {k: ys_out[k] for k in sorted(ys_out)}
        if yps_out:
            row["yps"] = {k: yps_out[k] for k in sorted(yps_out)}
        partner_rows_out.append(row)
    partners = sorted(
        partner_rows_out,
        key=lambda x: (-x["h"], -x["s"], x["n"]),
    )

    dates = [s["d"] for s in streams]
    meta = {
        "generated": iso(datetime.date.today()),
        "range": [min(dates) if dates else "", max(dates) if dates else ""],
        "years": list(years),
        "counts": {
            "streams": len(streams),
            "live": len(live),
            "clips": len(clips),
            "shorts": len(shorts),
            "songs": len(songs),
            # 曲名でまとめた曲数（歌ページの songGroups と同じ正規化）。一覧を読まないページ用。
            "songTitles": len({
                " ".join(str(s.get("t") or "").split()) or "(無題)" for s in songs
            }),
            "events": len(events),
            "goods": len(goods),
            "collections": len(collections),
            "partners": len(partners),
            "hours": round(sum(s["m"] for s in live) / 60.0),
            "solo": solo_total,
            "mixedSolo": mixed_solo,
        },
        "milestones": sorted(milestones, key=lambda x: x["d"]),
        "links": links,
        "collections": collections,
        "subscribers": subscribers,
    }

    # 備考（G 列 = n）に「案件」と書かれた配信も案件として扱う。
    # 歌・番組・切り抜き・Shorts は元の種類のまま（配信＋案件 の二重計上はしない）。
    for s in streams:
        if (
            s["k"] == "live"
            and s["c"] not in SONG_CONTENTS + BANGUMI_CONTENTS
            and (s["c"] == "案件" or "案件" in s["n"])
        ):
            s["a"] = 1
    song_group = [x for x in streams if x["k"] == "live" and x["c"] in SONG_CONTENTS]
    liveshow_group = [x for x in streams if x["k"] == "live" and x["c"] == "ライブ"]
    anken_group = [x for x in streams if x.get("a")]
    # 「公式番組」「番組」「歌」は配信ではないので独立した種類にする
    bangumi_group = [x for x in streams if x["k"] == "live" and x["c"] in BANGUMI_CONTENTS]
    live_only = [x for x in live if x["c"] not in BANGUMI_CONTENTS and x["c"] not in SONG_CONTENTS]
    meta["counts"]["live"] = len(live_only)
    meta["counts"]["hours"] = round(sum(s["m"] for s in live_only) / 60.0)

    # 概要ページ用の軽量集計（streams.js は懒加载なので、ここで配列にしておく）
    duration_bins = duration_bins_for(live_only)
    records = records_for(live_only)
    live_by_year = defaultdict(list)
    for s in live_only:
        live_by_year[s["d"][:4]].append(s)
    durations_by_year = {y: duration_bins_for(rows) for y, rows in sorted(live_by_year.items())}
    records_by_year = {y: records_for(rows) for y, rows in sorted(live_by_year.items())}
    recent = [
        {"i": s["i"], "d": s["d"], "t": s["t"], "m": round(s["m"], 2), "u": s["u"]}
        for s in sorted(live_only, key=lambda s: (s["d"], s["i"]), reverse=True)[:6]
    ]

    CONTENT_TYPES = (
        ("song", song_group),
        ("liveshow", liveshow_group),
        ("anken", anken_group),
        ("bangumi", bangumi_group),
    )

    stats = {
        "monthly": [
            {
                "y": y,
                "m": m,
                "h": round(monthly[(y, m)]["h"], 2),
                "lh": round(monthly[(y, m)]["lh"], 2),
                "n": monthly[(y, m)]["n"],
                "cn": monthly[(y, m)]["cn"],
                "sn": monthly[(y, m)]["sn"],
            }
            for (y, m) in sorted(monthly)
            if monthly[(y, m)]["n"]
        ],
        "yearly": [{"y": y, **v} for y, v in yearly.items() if v["n"]],
        "calendar": calendar,
        "durations": duration_bins,
        "durationsByYear": durations_by_year,
        "recent": recent,
        "records": records,
        "recordsByYear": records_by_year,
        "games": games,
        "gamesMonthly": games_monthly,
        "avail": views_info["avail"],
        "types": [
            {"k": "live", "n": len(live_only), "h": round(sum(s["m"] for s in live_only) / 60.0, 1)},
            {"k": "clip", "n": len(clips), "h": round(sum(s["m"] for s in clips) / 60.0, 1)},
            {"k": "short", "n": len(shorts), "h": round(sum(s["m"] for s in shorts) / 60.0, 1)},
        ] + [
            {"k": key, "n": len(group), "h": round(sum(s["m"] for s in group) / 60.0, 1)}
            for key, group in CONTENT_TYPES
        ],
    }

    # ------------------------------------------------------------------ write
    # 内部辅助字段不写入站点数据；分钟保留到秒级精度（6 位小数分钟）
    for s in streams:
        if s.get("m"):
            s["m"] = round(s["m"], 6)
        for key in [k for k in list(s.keys()) if k.startswith("_")]:
            del s[key]
    write_js("meta.js", "meta", meta)
    write_js("stats.js", "stats", stats)
    write_js("partners.js", "partners", partners)
    write_js("songs.js", "songs", songs)
    write_js("events.js", "events", events)
    write_js("playlists.js", "playlists", pl_info["out"])
    write_js("goods.js", "goods", goods)
    write_js("games.js", "games", games_detail)
    write_streams(streams)
    subprocess.run(
        [sys.executable, os.path.join(ROOT, "tools", "build_search_index.py")],
        check=True,
        env=segment_source_env(source_paths),
    )
    subprocess.run(["node", os.path.join(ROOT, "tools", "live_archive.mjs")], check=True)
    write_sitemap(meta)

    # ----------------------------------------------------------------- report
    log("葛葉仓库 {}-{} → 站点数据 构建报告".format(min(years), max(years)))
    log("生成时间: {}".format(meta["generated"]))
    log("数据区间: {} 〜 {}".format(meta["range"][0], meta["range"][1]))
    log("")
    log("== 一、各文件解析情况 ==")
    for fi in file_info:
        log("  {file}: {streams} 条 | 月表 {months}".format(**fi))
    log("")
    log("== 二、总量 ==")
    log("  总条目: {streams}".format(**meta["counts"]))
    log("  配信: {live} / 公式切り抜き: {clips} / Shorts: {shorts}".format(**meta["counts"]))
    log("  配信总时长: {hours} 小时".format(**meta["counts"]))
    log("  歌: {songs} / 大会企划: {events} / 直播合集: {collections} / グッズ&イベント: {goods}".format(**meta["counts"]))
    log("  联动对象(去重): {partners}".format(**meta["counts"]))
    log("  案件（配信＋案件、備考含「案件」も含む）: {} 条 / {:.1f} h".format(
        len(anken_group), sum(s["m"] for s in anken_group) / 60.0))
    log("")
    log("== 三、年度校验（与「直播时间」表对比）==")
    for y, v in yearly.items():
        if not v["n"]:
            continue
        off = official_hours.get(("year", y))
        diff = ""
        if off:
            # 「直播时间」は本配信のみの表なので、総時間ではなく配信（lh）と比べる
            d = (v["lh"] - off) / off * 100 if off else 0
            diff = " | 官方 {:>8.1f} | 差 {:+.1f}%".format(off, d)
        log(
            "  {}: {:>4} 条 (配信 {:>3}) | 总 {:>8.1f} h | 配信 {:>8.1f} h{}".format(
                y, v["n"], v["live"], v["h"], v["lh"], diff
            )
        )
    log("")
    log("== 四、联动对象 Top20（2023-2026 与「联动20XX」对比；站内已采用联动表口径）==")
    recent = defaultdict(float)
    for s in streams:
        if s["k"] != "live" or s["d"] < "2023-01-01":
            continue
        for name in s["r"]:
            recent[name] += s["m"] / 60.0
    for p in partners[:20]:
        rz = sum(renzoku_by_year.get(y, {}).get(p["n"], 0.0) for y in renzoku_by_year if y >= 2023)
        mine = recent.get(p["n"], 0.0)
        note = ""
        if rz:
            d = (mine - rz) / rz * 100 if rz else 0
            note = " | 自算 {:>7.1f} h / 联动表 {:>7.1f} h / 差 {:+.0f}%".format(mine, rz, d)
        log("  {:<22} {:>8.1f} h {:>4} 配信 {:>3} 曲 {:>3} 大会{}".format(
            p["n"], p["h"], p["s"], p["so"], p["ev"], note))
    zero_partners = [p for p in partners if p["s"] and p["h"] <= 0.05]
    log("  2023+ 自算合计 {:.1f} h / 联动表合计 {:.1f} h；联动表口径下总时长 0 的相手: {} 人".format(
        sum(recent.values()), sum(sum(d.values()) for y, d in renzoku_by_year.items() if y >= 2023), len(zero_partners)))
    log("")
    log("== 五、数据质量 ==")
    ids = [s["i"] for s in streams]
    log("  ID 唯一: {}".format("是" if len(ids) == len(set(ids)) else "否 ({} 重复)".format(len(ids) - len(set(ids)))))
    log("  无链接条目: {}".format(sum(1 for s in streams if not s["u"])))
    log("  无时长条目: {}".format(sum(1 for s in streams if not s["m"])))
    log("  YouTube 链接: {} 条, 成功取出 videoId: {} 条".format(
        sum(1 for s in streams if s["p"] == "youtube"),
        sum(1 for s in streams if s["p"] == "youtube" and s["v"]),
    ))
    plat = Counter(s["p"] for s in streams)
    log("  平台分布: " + ", ".join("{}={}".format(k, v) for k, v in plat.most_common()))
    dates_all = [s["d"] for s in streams if s["d"]]
    log("  日期范围: {} 〜 {}".format(min(dates_all), max(dates_all)))
    bad = [s for s in streams if s["r"] and any(n == "葛葉" for n in s["r"])]
    log("  联动对象中残留「葛葉」: {}".format(len(bad)))
    log("")
    log("== 六、里程碑（源表 vs 展示） ==")
    for ms in meta["milestones"]:
        fix = "" if ms["d"] == ms["src"] else "  ← 源表为 {}，按其它证据修正".format(ms["src"])
        log("  {} {}{}".format(ms["d"], ms["label"], fix))
    log("")
    log("== 七、异常与提示 ==")
    if ctx["anomalies"]:
        for a in ctx["anomalies"][:60]:
            log("  - " + a)
        if len(ctx["anomalies"]) > 60:
            log("  … 另有 {} 条".format(len(ctx["anomalies"]) - 60))
    else:
        log("  无")
    if ctx["errors"]:
        log("  错误:")
        for e in ctx["errors"]:
            log("    " + e)
    oncers = [p["n"] for p in partners if p["s"] == 1 and p["so"] == 0 and p["ev"] == 0]
    log("  仅出现 1 次的联动对象(可能是名字变体): {} 人".format(len(oncers)))
    if oncers:
        log("    " + "、".join(oncers[:40]))
    log("")
    log("== 八、画像（og:image） ==")
    log("  グッズ: 取得 {ok} / リンク {with_url} 件（全 {total} 件）".format(**goods_img))
    log("  大会・企画: 取得 {ok} / リンク {with_url} 件（全 {total} 件）".format(**events_img))
    log("  今回の新規取得: {} ページ".format(goods_img.get("fetched", 0)))
    log("  取得不可の主なホスト(グッズ): " + (
        ", ".join("{}={}".format(k, v) for k, v in goods_img["hosts"].most_common(5)) or "なし"))
    log("  取得不可の主なホスト(大会): " + (
        ", ".join("{}={}".format(k, v) for k, v in events_img["hosts"].most_common(5)) or "なし"))
    log("  画像は各リンク先の og:image を保存し、ブラウザで直リンク表示（ダウンロードなし）。")
    log("")
    log("== 九、播放量（YouTube Data API） ==")
    log("  对象: {} 行 / {} 个唯一 ID".format(views_info["rows"], views_info["ids"]))
    log("  缓存: 前 {} 条 → 后 {} 条 | 上次全量刷新: {}".format(
        views_info["cached_before"], views_info["cache_size"], _fmt_views_ts(views_info["ts"])))
    log("  附着: {} 行 / 未取得 {} 行 | 本次请求 {} 次、取得 {} 条".format(
        views_info["attached"], views_info["missing"], views_info["requests"], views_info["fetched"]))
    log("  可访问状态: 公開中 {ok} / 非公開 {private} / 削除済み {deleted} / 未確認 {unknown}".format(
        **views_info["avail"]))
    if views_info["corrupt"]:
        log("  缓存文件损坏，已按空缓存处理")
    status = views_info["status"]
    if status == "no-key":
        log("  状态: 未设置 KZ_YT_API_KEY，只使用缓存（{} 条可用）".format(views_info["cache_size"]))
    elif status == "cached":
        log("  状态: 缓存未超过 6 小时，未请求 API")
    elif status == "incremental":
        log("  状态: 只补抓了缓存缺少的视频")
    elif status == "ok":
        log("  状态: 全量刷新完成" + ("" if views_info["saved"] else "（缓存写入失败，下次会重抓）"))
    elif status == "error":
        log("  状态: 更新失败，保留旧缓存：{}".format(views_info["error"] or "未知错误"))
    else:
        log("  状态: 没有可处理的视频")
    log("")
    log("== 十、再生リスト（大会・企画の動画） ==")
    log("  リンクあり: {with_link} / {events} 件（ユニーク再生リスト {playlists} 本）".format(**pl_info))
    log("  取得: 今回 {fetched} 本（キャッシュ {from_cache} 本）| 失敗 {failed}".format(
        fetched=pl_info["fetched"], from_cache=pl_info["from_cache"], failed=len(pl_info["failed"])))
    if pl_info["failed"]:
        for pid, err in pl_info["failed"][:5]:
            log("    - {}: {}".format(pid, err))
    log("  動画: 全 {items} 本 / 配信のみ {live} 本（「配信済み」バッジ以外は除外）".format(**pl_info))
    log("  展開できる大会: {events_ok} 件".format(**pl_info))
    log("")
    log("== 十一、输出文件 ==")
    for name in ("meta.js", "stats.js", "partners.js", "songs.js", "events.js", "playlists.js", "goods.js", "streams.js"):
        p = os.path.join(OUT_DIR, name)
        log("  {:<12} {:>8} KB".format(name, round(os.path.getsize(p) / 1024.0, 1)))
    log("")
    log("== 十二、两档节目与联动口径 ==")
    series_counts = Counter()
    for s in streams:
        if s.get("pg"):
            series_counts[(PROGRAM_LABEL[s["pg"]], s.get("pk") or "main")] += 1
        elif s.get("px"):
            series_counts[(PROGRAM_LABEL[s["px"]], "excluded")] += 1
    for label in ("くろなん", "Cellmates"):
        log("  {}: 本編 {} 条 / ミニ {} 条 / 排除（Shorts・切り抜き・舞台裏映像等） {} 条".format(
            label, series_counts[(label, "main")], series_counts[(label, "mini")],
            series_counts[(label, "excluded")]))
    q_counts = Counter(s.get("q") for s in streams if s.get("q"))
    log("  快速筛选六类: " + " / ".join(
        "{}={}".format(k, q_counts.get(k, 0))
        for k in ("self", "other", "song", "liveshow", "kuronan", "cellmates")))

    def _show_prog(s):
        return "{} {} [{}] m={:.2f} | {}".format(
            s.get("d"), s.get("pg") or s.get("px") or "-",
            s.get("pk") or "excluded", float(s.get("m") or 0), (s.get("t") or "")[:70])
    for sid in ("2022-03-14-03", "2022-10-17-01"):
        hit = next((s for s in streams if s.get("i") == sid), None)
        log("  验证 {}: {}".format(sid, _show_prog(hit) if hit else "未找到"))
    for sid in ("2024-11-26-02", "2024-03-14-01", "2025-05-09-01",
                "2025-05-17-02", "2025-05-25-01"):
        hit = next((s for s in streams if s.get("i") == sid), None)
        log("  验证 {}: {}".format(sid, _show_prog(hit) if hit else "未找到"))
    jan26 = [s for s in streams if (s.get("d") or "").startswith("2026-01")
             and (s.get("pg") == "k" or s.get("px") == "k")]
    log("  验证 2026-01 くろなん: {} 条".format(len(jan26)))
    for s in jan26[:20]:
        log("    " + _show_prog(s))
    pair26 = [s for s in streams if s.get("d") in ("2026-01-26", "2026-01-27")
              and s.get("pg") == "k"]
    log("  验证 2026-01-26〜27 くろなん合格分: {} 条 / {:.2f} 分".format(
        len(pair26), sum(float(s.get("m") or 0) for s in pair26)))
    jan26_ok = [s for s in streams if (s.get("d") or "").startswith("2026-01")
                and s.get("q") == "kuronan"]
    sec26 = int(round(sum(float(s.get("m") or 0) for s in jan26_ok) * 60))
    log("  验证 2026-01 くろなん合格: {} 条 / {}:{:02d}:{:02d}".format(
        len(jan26_ok), sec26 // 3600, (sec26 % 3600) // 60, sec26 % 60))
    for s in streams:
        if (s.get("d") or "").startswith("2022-11") and "ポケモン" in (
                (s.get("t") or "") + " " + (s.get("c") or "")):
            if (s.get("t") or "").strip():
                log("  验证 2022-11 宝可梦窗别: q={} fill={} | {}".format(
                    s.get("q") or "(none)", "", (s.get("t") or "")[:60]))
    # 2026-03 笹木咲 / 2026 联动表核对
    ent = renzoku_detail.get(2026, {}).get("笹木咲")
    if ent:
        im = ["{}月 {:.4f}h".format(i + 1, v) for i, v in enumerate(ent.get("included_months") or []) if v > 1e-6]
        log("  验证 2026 笹木咲联动表: 合计 {:.8f}h / 已计入节目 {:.8f}h".format(
            float(ent.get("total") or 0), float(ent.get("included") or 0)))
        log("    已计入月份: " + ("、".join(im) if im else "无"))
    sasaki = next((p for p in partners if p["n"] == "笹木咲"), None)
    if sasaki:
        yv = sasaki.get("y", {}).get("2026", [0, 0.0])
        ypv = sasaki.get("yp", {}).get("2026", [0, 0.0])
        log("    2026 口径: 不含节目 {} 条 {:.8f}h / 可加节目 {} 条 {:.8f}h / 含节目 {} 条 {:.8f}h".format(
            yv[0], yv[1], ypv[0], ypv[1], yv[0] + ypv[0], yv[1] + ypv[1]))
    log("  缺少个人汇总行（普通联动按原规则 0，仅补节目）: {} 人年".format(len(missing_summary_rows)))
    for yi, nm, cnt, pc, ph2 in missing_summary_rows:
        mark = " ★" if nm == "剣持刀也" else ""
        log("    - {} {}: 参与记录 {} 条 / 节目 {} 期 {:.2f}h{}".format(yi, nm, cnt, pc, ph2, mark))
    if not any(x[1] == "剣持刀也" for x in missing_summary_rows):
        log("  验证 剣持刀也: 未在缺失汇总行清单中发现（请核对表格）")
    else:
        log("  验证 剣持刀也: 缺少汇总行不估普通联动，节目期数/时长仍单独补入")
    log("  公式/差异提示: {} 条".format(len(summary_issues)))
    for issue in summary_issues[:60]:
        log("    - " + issue)
    if len(summary_issues) > 60:
        log("    … 另有 {} 条".format(len(summary_issues) - 60))
    for y in sorted(renzoku_detail):
        det = renzoku_detail[y]
        inc_total = sum(float(e.get("included") or 0) for e in det.values())
        inc_people = sum(1 for e in det.values() if float(e.get("included") or 0) > 1e-6)
        log("  {} 联动公式已计入节目: {:.6f}h（{} 人）".format(y, inc_total, inc_people))
    log("  无法识别窗别（仅在全部窗别中显示）: {} 条".format(len(window_unknown)))
    for year_v, sid, d_v, title_v, note_v, fill_v in window_unknown:
        log("    - {} {} | 备注={} | 底色={} | {}".format(
            d_v, sid, note_v or "（空）", fill_v or "（无）", (title_v or "")[:60]))
    for y in sorted(years):
        yk = str(y)
        bn = sum(p["y"].get(yk, [0, 0])[0] for p in partners)
        bh = sum(p["y"].get(yk, [0, 0])[1] for p in partners)
        pn = sum(p["yp"].get(yk, [0, 0])[0] for p in partners)
        ph = sum(p["yp"].get(yk, [0, 0])[1] for p in partners)
        log("  {} 联动合计: 不含节目 {} 条 {:.6f}h / 可加节目 {} 条 {:.6f}h / 含节目 {} 条 {:.6f}h".format(
            y, bn, bh, pn, ph, bn + pn, bh + ph))
    log("")
    log("== 十三、同期预计算（2023+ 联动表口径） ==")
    log("  站点同期截止日: {}".format(latest_date_str or "（无数据）"))
    for y in sorted(same_cutoff_by_year):
        log("  {}: 截止 {}".format(y, iso(same_cutoff_by_year[y])))
    log("  无法按日精确分配（按0保守处理、不估算）: {} 条".format(len(same_period_issues)))
    for issue in same_period_issues[:30]:
        log("    - " + issue)
    if len(same_period_issues) > 30:
        log("    … 另有 {} 条".format(len(same_period_issues) - 30))
    log("")
    log("== 十四、构建期数据修正与单人 ==")
    log("  修正条目: {} 条 | 匹配 {} 条 | 未匹配 {} 条".format(
        len(correction_items), corr_stats.get("matched", 0), corr_stats.get("unmatched", 0)))
    log("  content: 补空 {} 条 / 保留源表已有 {} 条".format(
        corr_stats.get("content_filled", 0), corr_stats.get("content_kept", 0)))
    log("  partners: 补入 {} 条记录 / {} 个姓名（已存在保留 {} 条记录）".format(
        corr_stats.get("partner_rows", 0), corr_stats.get("partners_added", 0),
        corr_stats.get("partner_rows_kept", 0)))
    log("  non_solo: {} 条 | clip: {} 条".format(
        corr_stats.get("non_solo", 0), corr_stats.get("clip", 0)))
    if correction_issues:
        for issue in correction_issues[:30]:
            log("    - " + issue)
        if len(correction_issues) > 30:
            log("    … 另有 {} 条".format(len(correction_issues) - 30))
    log("  单人（不含切片）: {} 条 / 其中同时含联动 {} 条 | 切片排除: {} 条".format(
        solo_total, mixed_solo, len(clips)))
    log("  单人年度: " + " / ".join(
        "{}={}".format(y, solo_by_year.get(str(y), 0)) for y in sorted(years)))
    log("  202303!C40 合并值核对: {}".format(
        next((
            "{} / {} / {}".format(s.get("c"), s.get("e"), "、".join(s.get("r") or []))
            for s in streams
            if s.get("d") == "2023-03-26" and "加減はなしだ" in (s.get("t") or "")
        ), "未找到")))
    log("  202012!C38: content={} / 非单人={} / 对象数={}".format(
        next((s.get("c") for s in streams if s.get("v") == "9uKI7-E3hXc"), "(未找到)"),
        next(("是" if not s.get("solo") else "否" for s in streams if s.get("v") == "9uKI7-E3hXc"), "?"),
        len(next((s.get("r") or [] for s in streams if s.get("v") == "9uKI7-E3hXc"), []))))
    log("  202106!C4: content={} / 非单人={}".format(
        next((s.get("c") for s in streams if s.get("v") == "bOI7neZ704w"), "(未找到)"),
        next(("是" if not s.get("solo") else "否" for s in streams if s.get("v") == "bOI7neZ704w"), "?")))

    with open(os.path.join(OUT_DIR, "build-report.txt"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(REPORT))
    print("build ok: {} streams, {} songs, {} events, {} partners".format(
        len(streams), len(songs), len(events), len(partners)))


def write_js(filename, var, data):
    path = os.path.join(OUT_DIR, filename)
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write("/* generated by tools/build_site.py - do not edit */\n")
        fh.write("window.KZ = window.KZ || {};\n")
        fh.write("window.KZ.{} = ".format(var))
        json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write(";\n")


def write_streams(streams):
    """Split the stream records into one file per year, plus a small index.

    site/assets/data/streams.js used to carry every record (about 1.9 MB).
    The browser had to parse the whole array before the list could render.
    Now streams.js only lists the years and the total, and app.js loads the
    newest year first, then the remaining years in the background.
    """
    type_keys = (
        "self", "other", "song", "liveshow", "kuronan", "cellmates",
        "live", "bangumi", "anken", "clip", "short", "solo",
    )

    def match_type(s, key):
        if key in ("self", "other"):
            return s["w"] == key
        if key in ("song", "liveshow", "kuronan", "cellmates"):
            return (s.get("q") or "") == key
        if key == "live":
            return s["live"]
        if key == "bangumi":
            return s.get("k") == "live" and (s.get("c") or "") in BANGUMI_CONTENTS
        if key == "anken":
            return bool(s.get("a"))
        if key == "clip":
            return s.get("k") == "clip"
        if key == "short":
            return s.get("k") == "short"
        if key == "solo":
            return bool(s.get("solo"))
        return False

    def blank_cats():
        cats = {"all": {"n": 0, "m": 0.0}}
        for key in type_keys:
            cats[key] = {"n": 0, "m": 0.0}
        return cats

    def fill_cats(cats, rows):
        for s in rows:
            mv = float(s.get("m") or 0.0)
            cats["all"]["n"] += 1
            cats["all"]["m"] += mv
            for key in type_keys:
                if match_type(s, key):
                    cats[key]["n"] += 1
                    cats[key]["m"] += mv

    cats = blank_cats()
    fill_cats(cats, streams)
    for ent in cats.values():
        ent["m"] = round(ent["m"], 6)
    by_year = {}
    for s in streams:
        by_year.setdefault(s["d"][:4], []).append(s)
    years = sorted(by_year)
    by_year_cats = {}
    for y in years:
        yc = blank_cats()
        fill_cats(yc, by_year[y])
        for ent in yc.values():
            ent["m"] = round(ent["m"], 6)
        by_year_cats[y] = yc
    for y in years:
        path = os.path.join(OUT_DIR, "streams-{}.js".format(y))
        with open(path, "w", encoding="utf-8", newline="\n") as fh:
            fh.write("/* generated by tools/build_site.py - do not edit */\n")
            fh.write("window.KZ = window.KZ || {};\n")
            fh.write(
                '(window.KZ.streamsYears = window.KZ.streamsYears || {})["' + y + '"] = '
            )
            json.dump(by_year[y], fh, ensure_ascii=False, separators=(",", ":"))
            fh.write(";\n")
    write_js("streams.js", "streamsMeta", {
        "years": years,
        "total": len(streams),
        "minutes": cats["all"]["m"],
        "cats": cats,
        "byYear": by_year_cats,
    })


def write_sitemap(meta):
    """Write site/sitemap.xml with one entry per real path.

    2026-12 以前は hash ルート（#/streams）だったので URL は 1 件だけだった。
    いまは各ページが実パスを持つので、7 ページぶんを列挙する。
    """
    paths = [
        ("/", "1.0", "daily"),
        ("/streams/", "0.9", "daily"),
        ("/annual/", "0.9", "monthly"),
        ("/songs/", "0.8", "weekly"),
        ("/events/", "0.8", "weekly"),
        ("/collabs/", "0.7", "weekly"),
        ("/games/", "0.7", "weekly"),
    ]
    generated = meta.get("generated", "")
    path = os.path.join(SITE_DIR, "sitemap.xml")
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        fh.write('<?xml version="1.0" encoding="UTF-8"?>\n')
        fh.write('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n')
        for rel, priority, changefreq in paths:
            fh.write("  <url>\n")
            fh.write("    <loc>{}{}</loc>\n".format(SITE_URL, rel.lstrip("/")))
            fh.write("    <lastmod>{}</lastmod>\n".format(generated))
            fh.write("    <changefreq>{}</changefreq>\n".format(changefreq))
            fh.write("    <priority>{}</priority>\n".format(priority))
            fh.write("  </url>\n")
        fh.write("</urlset>\n")
    log("sitemap.xml: {}".format(path))


if __name__ == "__main__":
    try:
        main()
    except Exception:
        err = traceback.format_exc()
        try:
            with open(os.path.join(OUT_DIR, "build-error.txt"), "w", encoding="utf-8") as fh:
                fh.write(err)
        except Exception:
            pass
        sys.stderr.write("build failed\n")
        sys.exit(1)
