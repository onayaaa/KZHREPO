/* 葛葉 データアーカイブ — i18n.js（ja/zh を対で持つ。キーの重複を避ける）
   UI 文言のみ翻訳し、配信タイトル・人名・曲名などのデータは日本語のまま。 */
window.KZI18N = (function () {
  "use strict";

  var P = {
"doc.title":["{page}｜葛葉 データアーカイブ","{page}｜葛葉 数据档案"],
"skip":["本文へ移動","跳到正文"],
"nav.summary":["概要"],
"nav.annual":["年別まとめ","年度总结"],
"nav.streams":["配信","直播"],
"nav.songs":["歌","歌曲"],
"nav.events":["大会・イベント","大会·活动"],
"nav.collabs":["コラボ相手","联动对象"],
"nav.games":["ゲーム","游戏"],
"nav.label":["主要ナビゲーション","主导航"],
"nav.open":["メニュー","菜单"],
"nav.close":["メニューを閉じる","关闭菜单"],
"page.summary":["概要"],
"page.annual":["年別まとめ","年度总结"],
"page.streams":["配信アーカイブ","直播档案"],
"page.songs":["歌","歌曲"],
"page.events":["大会・イベント","大会·活动"],
"page.collabs":["コラボ相手","联动对象"],
"page.games":["ゲーム","游戏"],
"page.notfound":["ページが見つかりません","页面未找到"],
"site.archive":["データアーカイブ","数据档案"],
"lang.label":["表示言語","界面语言"],
"search.placeholder":["コラボ相手、配信を検索","搜索联动对象、直播"],
"search.placeholder.streams":["配信、ゲーム、相手名で検索","直播、游戏、联动对象（日文原名）"],
"search.placeholder.songs":["曲名、ユニットで検索","搜索曲名、组合"],
"search.placeholder.events":["大会名、メンバーで検索","搜索大会名、成员"],
"search.placeholder.collabs":["コラボ相手名で検索","搜索联动对象名"],
"search.placeholder.games":["ゲーム名で検索","搜索游戏名"],
"search.placeholder.goods":["内容で検索","搜索内容"],
"filter.year":["年","年份"],
"filter.month":["月","月份"],
"filter.partner":["コラボ相手","联动对象"],
"filter.content":["内容"],
"filter.type":["種類","类型"],
"filter.result":["成績","成绩"],
"filter.member":["参加メンバー","参与成员"],
"filter.kind":["種類","类型"],
"filter.category":["分類","分类"],
"filter.unit":["ユニット","组合"],
"filter.event":["イベント","活动"],
"filter.clear":["クリア","清除"],
"filter.open":["絞り込み","筛选"],
"filter.title":["絞り込み","筛选"],
"filter.apply":["この条件で見る","查看当前条件"],
"filter.close":["絞り込みを閉じる","关闭筛选"],
"filter.all":["すべて","全部"],
"filter.monthValue":["{m}月"],
"field.note":["備考","备注"],
"field.team":["チーム名","队伍名"],
"col.name":["名前","名称"],
"col.partnerMetrics":["コラボ時間 ／ 回数","联动时长 ／ 次数"],
"col.partnerDetail":["一緒の曲 ／ 大会 ／ 最終","共同歌曲 ／ 大会 ／ 最近"],
"col.bar":["コラボ時間","联动时长"],
"col.game":["ゲーム","游戏"],
"col.gameMetrics":["総時間 ／ 回数","总时长 ／ 次数"],
"col.gameLast":["最終配信","最近直播"],
"col.gameBar":["総時間","总时长"],
"col.songDate":["日付","日期"],
"col.songUnit":["ユニット","组合"],
"col.songMembers":["メンバー","成员"],
"col.songNote":["備考","备注"],
"tab.events":["大会・企画","大会·企划"],
"tab.goods":["イベント・グッズ","活动·周边"],
"sort.label":["並び順","排序"],
"sort.new":["新しい順","最新优先"],
"sort.old":["古い順","最早优先"],
"sort.dur":["配信時間が長い順","直播时长降序"],
"sort.views":["再生数が多い順","播放量降序"],
"sort.title":["曲名順","曲名顺序"],
"sort.gameHours":["総時間が多い順","总时长最多"],
"sort.gameRecent":["最終配信が新しい順","最近直播优先"],
"sort.gameName":["ゲーム名順","游戏名顺序"],
"sort.h":["コラボ時間が多い順","联动时长降序"],
"sort.s":["コラボ配信が多い順","联动直播数降序"],
"sort.so":["一緒の曲が多い順","共同歌曲数降序"],
"sort.recent":["最終コラボが新しい順","最近联动优先"],
"count.streams":["{total} 本中 {shown} 本を表示","显示 {total} 次中的 {shown} 次"],
"count.events":["{total} 件中 {shown} 件を表示","显示 {total} 个中的 {shown} 个"],
"count.goods":["{total} 件中 {shown} 件を表示","显示 {total} 个中的 {shown} 个"],
"count.songs":["{groups} 曲 / {list} 歌唱のうち {shown} 曲を表示","{groups} 首 / {list} 次演唱中显示 {shown} 首"],
"count.partners":["{total} 人中 {shown} 人を表示","共 {total} 人，显示 {shown} 人"],
"count.yearPartners":["{y} 年 ／ {total} 人中 {shown} 人を表示","{y} 年 ／ 共 {total} 人，显示 {shown} 人"],
"count.champions":["優勝 {n} 件","{n} 个冠军"],
"more.tags":["ほか {n} 人","另 {n} 人"],
"more.tagsClose":["閉じる","收起"],
"loadmore":["さらに表示（残り {n} 件）","加载更多（剩余 {n} 条）"],
"video.watch":["動画を見る","观看视频"],
"action.dataView":["数値を見る","查看数值"],
"action.close":["閉じる","关闭"],
"action.toTop":["ページ上部へ戻る","回到顶部"],
"empty.streams":["条件に一致する配信がありません。","没有符合条件的直播。"],
"empty.songs":["条件に一致する楽曲がありません。","没有符合条件的歌曲。"],
"empty.events":["条件に一致する記録がありません。","没有符合条件的记录。"],
"empty.partners":["条件に一致するコラボ相手がいません。","没有符合条件的联动对象。"],
"empty.partnersYear":["{y} 年にコラボしたコラボ相手が見つかりません。","没有找到 {y} 年的联动对象。"],
"empty.clear":["絞り込みをクリア","清除筛选"],
"error.streams":["配信データを読み込めませんでした。通信環境を確認して再試行してください。","直播数据加载失败，请检查网络后重试。"],
"error.retry":["再読み込み","重新加载"],
"error.notfound":["URL が変わったか、ページが削除された可能性があります。","链接可能已更改，或页面已被删除。"],
"error.home":["トップへ戻る","返回首页"],
"unit.hours":["時間","小时"],
"unit.minutes":["分","分钟"],
"unit.people":["人"],
"unit.songs":["曲","首"],
"unit.streams":["本","次"],
"unit.singing":["歌唱","次演唱"],
"unit.events":["件","个"],
"unit.times":["回","次"],
"unit.views":["回再生","次播放"],
"flag.movie":["動画","视频"],
"flag.offline":["オフライン","线下"],
"flag.online":["オンライン","线上"],
"flag.cd":["CD"],
"result.champion":["優勝","冠军"],
"result.runnerup":["準優勝","亚军"],
"result.third":["3位","第 3 名"],
"result.top10":["4〜10位","4～10 名"],
"result.out":["敗退・予選落ち","淘汰·预选落败"],
"result.host":["主催","主办"],
"result.other":["その他","其他"],
"result.unknown":["記録なし","无记录"],
"type.live":["配信","直播"],
"type.bangumi":["番組","节目"],
"type.clip":["切り抜き","切片"],
"type.short":["Shorts"],
"type.song":["歌","歌曲"],
"type.liveshow":["ライブ","演唱会"],
"type.anken":["案件","商业合作"],
"kpi.subscribers":["チャンネル登録者","频道订阅者"],
"kpi.streams":["配信アーカイブ","直播档案"],
"kpi.hours":["配信時間","直播时长"],
"kpi.songs":["歌","歌曲"],
"kpi.events":["大会・イベント","大会·活动"],
"kpi.partners":["コラボ相手","联动对象"],
"section.yearly":["年別の配信時間","年度直播时长"],
"section.timeline":["記念日","纪念日"],
"section.trend":["月別の配信時間","月度直播时长"],
"section.calendar":["配信カレンダー","直播日历"],
"section.partners":["よくコラボする相手","常联动对象"],
"section.games":["よく遊ぶゲーム","常玩游戏"],
"section.subs":["チャンネル登録者数の推移","频道订阅数变化"],
"section.links":["公式リンク","官方链接"],
"section.collections":["再生リスト","播放列表"],
"section.allPartners":["すべて見る","查看全部"],
"section.duration":["配信の長さ","直播时长分布"],
"section.songStats":["年別の歌唱数","按年的歌唱数"],
"section.topSongs":["よく歌った曲","常唱歌曲"],
"section.allStreams":["配信一覧","直播列表"],
"section.allSongs":["歌一覧","歌曲列表"],
"section.longStreams":["長時間の配信","长时间直播"],
"song.original":["オリジナル","原创"],
"song.cover":["カバー","翻唱"],
"annual.yearGroup":["年を選ぶ","选择年份"],
"annual.empty":["公開中の年度まとめはまだありません。各年のまとめは 7 月以降に追加されます。","暂无已公开的年度总结。各年总结将在 7 月后加入。"],
"annual.partial":["データは {d} まで","数据截至 {d}"],
"annual.inProgress":["（途中）","（进行中）"],
"annual.section.shape":["月別の配信時間","月度直播时长"],
"annual.section.breakdown":["この年の内訳","这一年的构成"],
"annual.section.numbers":["この年の数字","年度数字"],
"annual.section.records":["記録と成績","纪录与成绩"],
"annual.games":["よく遊んだゲーム","最常玩的游戏"],
"annual.partners":["よくコラボする相手","常联动的对象"],
"annual.partnersMeta":["コラボ本数 × コラボ時間","联动场次 × 联动时长"],
"annual.partnersRead":["右上ほど、コラボ本数が多く時間も長い相手です。","越靠右上，联动场次越多、时间越长。"],
"annual.results":["大会・企画の成績","大会/企划成绩"],
"annual.other":["その他","其他"],
"annual.otherBreakdown":["他のタイトル {n} 件 ／ ゲーム以外 {h}","其他游戏 {n} 款 ／ 游戏以外 {h}"],
"annual.otherPartners":["その他（{n} 人 ／ {h}）","其他（{n} 人 ／ {h}）"],
"annual.gamesNote":["面積＝配信時間（濃いほど大きい）。上位5タイトル以外と、雑談・企画・1時間未満のタイトルは右端の「その他」に合算。","面积＝直播时长（对比越强，占比越大）。前 5 名以外的游戏、杂谈/企划/不足 1 小时的直播合并到最右侧“其他”。"],
"annual.gamesEmpty":["ゲーム別の記録がありません。","暂无按游戏的记录。"],
"annual.partnersNote":["コラボ時間。2018–2022 は配信の長さから算出。上位10人を表示。","联动时长；2018–2022 按直播长度计算；显示前 10 名。"],
"annual.resultsNote":["件数比。成績なし・その他は「その他」に合算。主催は別集計。","按场次占比；无成绩/其他合并为“其他”，主办单独统计。"],
"annual.resultsTotal":["全 {n} 件","共 {n} 项"],
"annual.f.hours":["配信時間","直播时长"],
"annual.f.streams":["配信本数","直播场次"],
"annual.f.songs":["歌","歌曲"],
"annual.f.events":["大会・企画","大会·企划"],
"annual.f.partners":["コラボ相手","联动对象"],
"annual.f.subs":["登録者増","订阅增长"],
"annual.f.hoursNoPrev":["前年データなし","无上一年数据"],
"annual.f.streamsSub":["記録 {n} 件（切り抜き等を含む）","记录 {n} 条（含切片等）"],
"annual.f.songsSub":["オリジナル {o} ／ カバー {c}","原创 {o} ／ 翻唱 {c}"],
"annual.f.eventsSub":["優勝 {w} 件","夺冠 {w} 次"],
"annual.f.eventsSubNone":["優勝なし","无冠军"],
"annual.f.subsSub":["{n} 人（{d} 時点）","{n} 人（{d} 时点）"],
"annual.summary.s1":["{year}年は配信 {streams} 本・{hours}。","{year} 年共直播 {streams} 场、{hours}。"],
"annual.summary.s2":["{game}を最も長く遊び、{partner}と最も長くコラボ。","玩得最久的是 {game}，コラボ最久的是 {partner}。"],
"annual.summary.s2Game":["{game}を最も長く遊びました。","玩得最久的是 {game}。"],
"annual.summary.s2Partner":["{partner}と最も長くコラボしました。","コラボ最久的是 {partner}。"],
"annual.summary.s3":["{songs} 回歌い、大会・企画 {events} 件で優勝 {wins} 件。","唱歌 {songs} 次，参加大会/企划 {events} 项，夺冠 {wins} 次。"],
"annual.summary.s3NoWin":["{songs} 回歌い、大会・企画 {events} 件（優勝なし）。","唱歌 {songs} 次，参加大会/企划 {events} 项（无冠军）。"],
"annual.timeline":["年表","年度时间线"],
"annual.timeline.champion":["優勝","冠军"],
"annual.timeline.host":["主催","主办"],
"annual.timeline.live":["ライブ","演唱会"],
"annual.metaSep":[" ／ "," / "],
"annual.timelineEmpty":["この年のイベント記録はありません。","暂无这一年的活动记录。"],
"record.longest":["最長配信","最长直播"],
"record.dayMax":["1日の最多配信時間","单日最长直播时长"],
"record.streak":["最長連続配信","最长连续直播"],
"record.days":["日","天"],
"table.show":["数値を表で見る","查看数据表"],
"table.trend":["月別の数値を表で見る","查看月度数据表"],
"table.daily":["日別の数値を表で見る","查看每日数据表"],
"table.dailyOfYear":["{y} 年の日別記録","{y} 年每日记录"],
"table.subs":["年別の登録者数を表で見る","查看年度订阅数表"],
"table.date":["日付","日期"],
"table.year":["年"],
"table.month":["月"],
"table.monthOfYear":["{y} 年の月別記録","{y} 年月度记录"],
"table.hours":["配信時間","直播时长"],
"table.live":["配信","直播"],
"table.clip":["切り抜き","切片"],
"table.short":["Shorts"],
"table.total":["合計","合计"],
"table.ym":["年月"],
"heat.less":["すくない","较少"],
"heat.more":["おおい（最大 {h} 時間）","较多（最长 {h} 小时）"],
"heat.aria":["{y} 年の配信カレンダー。1 日ごとの配信時間を色の濃さで示しています。","{y} 年直播日历。以颜色深浅表示每日直播时长。"],
"chart.yearly.aria":["年別の配信時間","年度直播时长"],
"chart.trend.aria":["月別の配信時間の推移","月度直播时长走势"],
"chart.hoursUnit":["時間","小时"],
"chart.subs.aria":["チャンネル登録者数の推移。線にカーソルを合わせると、その日付の登録者数を表示します。","频道订阅数变化。将鼠标移到线上可查看对应日期的人数。"],
"chart.monthTip":["{y}年{m}月 / {h} 時間（{n} 本）","{y}年{m}月 / {h} 小时（{n} 场）"],
"chart.dayTip":["{y}年{m}月{d}日 / {h} 時間（{n} 本）","{y}年{m}月{d}日 / {h} 小时（{n} 场）"],
"chart.yearTip":["{y}年 / 合計 {h} 時間 / 配信 {lh} 時間 / {n} 本","{y}年 / 合计 {h} 小时 / 直播 {lh} 小时 / {n} 场"],
"chart.subsTip":["{d} / {n} 人"],
"chart.subsEmpty":["登録者数の記録がありません。","没有订阅者记录。"],
"chart.yearly.desc":["2018 年から最新年までの配信時間を、年の順に棒で示しています。","以柱状图按年份展示从 2018 年到最新年的直播时长。"],
"chart.trend.desc":["月ごとの配信時間の推移を折れ線で示しています。","以折线展示每月直播时长的变化。"],
"chart.subs.desc":["チャンネル登録者数の推移を折れ線で示しています。","以折线展示频道订阅数的变化。"],
"chart.heat.desc":["1 日ごとの配信時間を、色の濃さで示したカレンダーです。","以颜色深浅表示每天直播时长的日历图。"],
"chart.duration.aria":["配信の長さの分布","直播时长分布"],
"chart.duration.desc":["配信時間を 1 時間ごとの区分に分け、それぞれの本数を棒で示しています。","把直播时长按 1 小时分级，用柱状图展示各分级的场次。"],
"chart.durationTip":["{b} / {n} 本（{h} 時間）","{b} / {n} 场（{h} 小时）"],
"chart.songYears.aria":["年別の歌唱数","按年的歌唱数"],
"chart.songYears.desc":["年ごとの歌唱数を、カバーとオリジナルに分けて示しています。","按年展示翻唱与原创的歌唱数量。"],
"chart.songYearsTip":["{y}年 / オリジナル {o} 回・カバー {c} 回","{y}年 / 原创 {o} 次・翻唱 {c} 次"],
"chart.yoy":["前年比 {p}%","同比 {p}%"],
"chart.yoyMonth":["前年同月比 {p}%","较去年同月 {p}%"],
"chart.peak":["最多 {h} 時間","最多 {h} 小时"],
"chart.annual.aria":["{y} 年の月別配信時間","{y} 年月度直播时长"],
"chart.annual.desc":["{y} 年の月別配信時間。最多は {m} 月の {h} 時間、縦軸は 0〜{max} 時間。","{y} 年月度直播时长。最多为 {m} 月的 {h} 小时，纵轴 0〜{max} 小时。"],
"chart.annual.monthTip":["{y}年{m}月 / 配信 {h} 時間（記録 {n} 件）","{y}年{m}月 / 直播 {h} 小时（记录 {n} 条）"],
"chart.yearPeak":["最多 {m}月 {h} 時間","最多 {m}月 {h} 小时"],
"chart.games.aria":["{y} 年の配信時間の内訳","{y} 年直播时长构成"],
"chart.games.desc":["{y} 年の配信時間の内訳。最多のゲームは {name}（{share}%）、その他は {otherShare}%。面積は配信時間に比例します。","{y} 年直播时长构成。最多的游戏是 {name}（{share}%），其他占 {otherShare}%。面积与直播时长成正比。"],
"chart.gamesTip":["{name} ／ {h} 時間（{share}%）","{name} ／ {h} 小时（{share}%）"],
"chart.partners.aria":["{y} 年のよくコラボする相手。コラボ本数とコラボ時間。","{y} 年常联动的对象。联动场次与联动时长。"],
"chart.partners.desc":["{y} 年。上位10人。最多は {name} で {hours} 時間。点はコラボ本数とコラボ時間。","{y} 年。前 10 名。最多为 {name}，{hours} 小时。点表示联动场次与联动时长。"],
"chart.partnersTip":["{name} ／ コラボ {streams} 本・{hours} 時間","{name} ／ 联动 {streams} 场・{hours} 小时"],
"chart.partners.x":["コラボ本数","联动场次"],
"chart.partners.y":["コラボ時間","联动时长"],
"duration.bins":["〜1時間,1〜2時間,2〜3時間,3〜4時間,4〜5時間,5〜6時間,6〜8時間,8時間〜","1小时内,1〜2小时,2〜3小时,3〜4小时,4〜5小时,5〜6小时,6〜8小时,8小时以上"],
"weekday.list":["月,火,水,木,金,土,日","一,二,三,四,五,六,日"],
"partner.title":["{name} との記録","与 {name} 的联动记录"],
"partner.liveCount":["コラボ配信","联动直播"],
"partner.hours":["コラボ時間","联动时长"],
"partner.songs":["一緒の曲","共同歌曲"],
"partner.events":["大会"],
"partner.first":["初コラボ","首次联动"],
"partner.last":["最終コラボ","最近联动"],
"partner.filter":["この相手で配信を絞り込む","只看与该对象的直播"],
"partner.back":["コラボ相手一覧に戻る","返回联动对象列表"],
"partner.recent":["最近のコラボ配信","最近联动直播"],
"partner.recentCount":["{total} 本のうち {shown} 本","{total} 条中的 {shown} 条"],
"partner.songsTitle":["一緒の曲","共同歌曲"],
"partner.eventsTitle":["一緒の大会","共同大会"],
"partner.newest":["新しい順 ／ {total} 件中 {shown} 件","最新优先 ／ {total} 条中的 {shown} 条"],
"partner.allYears":["全期間","全部时期"],
"partner.yearOption":["{y} 年"],
"game.count":["{total} タイトル中 {shown} タイトルを表示","共 {total} 款，显示 {shown} 款"],
"game.countTotal":["{total} タイトル","共 {total} 款"],
"game.countYear":["{y} 年 ／ {total} タイトル中 {shown} タイトルを表示","{y} 年 ／ 共 {total} 款，显示 {shown} 款"],
"game.liveCount":["配信数","直播数"],
"game.hours":["配信時間","直播时长"],
"game.first":["初配信","首播"],
"game.last":["最終配信","最近直播"],
"game.topPartners":["よく一緒に遊ぶ相手","常一起玩的对象"],
"game.recent":["最近の配信","最近的直播"],
"game.filter":["このゲームで絞り込む","只看该游戏的直播"],
"game.back":["ゲーム一覧に戻る","返回游戏列表"],
"game.empty":["該当するゲームがありません。","没有符合条件的游戏。"],
"footer.note":["非公式アーカイブ ／ データ出典：葛葉倉庫 2018-2026 ／ 各動画・楽曲の権利は権利者に帰属します。","非官方档案 ／ 数据来源：葛葉倉庫 2018-2026 ／ 视频与歌曲权利归各自权利人所有。"],
"notes.title":["データについて","关于数据"],
"notes.scope":["収録範囲：{from}〜{to}。最終更新：{updated}。","收录范围：{from}〜{to}。最后更新：{updated}。"],
"notes.streams":["配信数は配信・番組・切り抜き・Shorts を含む {streams} 本。配信時間 {hours} 時間は「本配信」のみで、切り抜き・Shorts は含みません。","直播数包含直播、节目、切片与 Shorts，共 {streams} 条。{hours} 小时仅统计「本篇直播」，不含切片与 Shorts。"],
"notes.views":["再生数は YouTube の公開統計を定期取得（ビルド時点の値）。取得できない動画は表示しません。","播放量为 YouTube 公开统计（构建时获取的值）。获取不到的视频不显示。"],
"notes.songs":["歌は {singing} 回の歌唱を {songs} 曲にまとめたもの。コラボ時間は 2023 年以降が「联动」表の値、それ以前が配信の長さから算出した値です。","歌曲把 {singing} 次演唱合并为 {songs} 首。联动时长 2023 年起取自联动表，之前按直播长度计算。"],
"notes.source":["データ出典：葛葉倉庫 2018-2026（ファン整理）。公式データではありません。","数据来源：葛葉倉庫 2018-2026（粉丝整理）。不是官方数据。"],
"notes.page":["※ データは個人が集計したもので、誤りや抜けが含まれる可能性があります。","※ 数据由个人统计，可能存在偏差或遗漏。"],
"notes.partnersOld":["※ 2018-2022 年のコラボ時間は配信の長さから算出しているため、実際より多めに出ます。","※ 2018-2022 年的联动时长按直播长度计算，可能偏大。"],
"notes.annualRule":["各年のまとめは、その年が半年過ぎた 7 月 1 日以降に追加されます。","各年总结在该年过半（7 月 1 日）后自动加入。"],
"footer.updated":["最終更新","最后更新"],
"footer.repo":["GitHub リポジトリ","GitHub 仓库"],
"skeleton.streams":["配信データを読み込んでいます…","正在加载直播数据…"],
"skeleton.partners":["コラボ相手の記録を読み込んでいます…","正在加载联动对象记录…"]
  };

  var lang = "ja";
  try {
    var saved = localStorage.getItem("kz-lang");
    if (saved === "zh" || saved === "ja") lang = saved;
  } catch (e) {}

  function t(key, vars) {
    var v = P[key];
    if (!v) return key;
    var i = lang === "zh" ? 1 : 0;
    var s = v[i];
    if (s == null) s = v[0];
    if (vars) {
      s = s.replace(/\{(\w+)\}/g, function (m, k) {
        return vars[k] != null ? String(vars[k]) : "";
      });
    }
    return s;
  }

  function applyStatic(root) {
    var r = root || document;
    if (r.querySelectorAll) {
      r.querySelectorAll("[data-i18n]").forEach(function (el) {
        el.textContent = t(el.getAttribute("data-i18n"));
      });
      r.querySelectorAll("[data-i18n-aria]").forEach(function (el) {
        el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria")));
      });
      r.querySelectorAll("[data-i18n-placeholder]").forEach(function (el) {
        el.setAttribute("placeholder", t(el.getAttribute("data-i18n-placeholder")));
      });
    }
    if (document.documentElement) document.documentElement.lang = lang === "zh" ? "zh-CN" : "ja";
    var toggle = document.getElementById("lang-toggle");
    if (toggle) {
      toggle.setAttribute("aria-label", t("lang.label"));
      toggle.querySelectorAll("[data-lang]").forEach(function (el) {
        el.classList.toggle("is-on", el.getAttribute("data-lang") === lang);
      });
    }
  }

  function set(next) {
    lang = next === "zh" ? "zh" : "ja";
    try {
      localStorage.setItem("kz-lang", lang);
    } catch (e) {}
    applyStatic();
    if (typeof window.KZ_onLangChange === "function") window.KZ_onLangChange(lang);
  }

  window.KZ_onLangChange = null;

  var exposed = null;
  return {
    get lang() { return lang; },
    t: t,
    set: set,
    applyStatic: applyStatic,
    get dict() {
      if (!exposed) {
        exposed = { ja: {}, zh: {} };
        for (var k in P) {
          exposed.ja[k] = P[k][0];
          exposed.zh[k] = P[k][1] == null ? P[k][0] : P[k][1];
        }
      }
      return exposed;
    },
  };
})();
