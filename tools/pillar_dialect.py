"""Refresh the generated /enshu/ landing page without replacing the learning tools."""

import re
from html.parser import HTMLParser


_ASSETS = """<link rel="stylesheet" href="/assets/pillars/dialect.css">
<script src="/assets/pillars/dialect.js" defer></script>
"""

# Both destinations already read "q". Links, both form actions and all source
# comparisons remain usable when scripts on this page are disabled.
_OPENING = """<div class="academy-home-hero-copy">
<p class="dia-kicker">磐田・中遠のことば</p>
<h1>遠州弁の学び舎</h1>
<form class="dia-form" role="search" aria-label="遠州弁の辞典と郡誌" action="/c006" method="get">
  <label for="dia-term">気になる言葉や意味を調べる</label>
  <input type="search" id="dia-term" name="q" placeholder="例　けっこい、餅" enterkeyhint="search">
  <div class="dia-actions">
    <button type="submit">辞典で調べる<small>134語</small></button>
    <button type="submit" formaction="/enshu/records/">郡誌で調べる<small>1921年・380記録</small></button>
  </div>
</form>
<div class="dia-links"><b>遊ぶ</b><a href="/enshu/practice/">クイズ</a><a href="/c006?view=karuta">絵かるた</a><a href="/c008">文を変換する</a></div>
<div class="dia-links"><b>読み比べる</b><a href="#dia-anmo">あんもう</a><a href="#dia-kekkoi">けっこい</a></div>
</div>"""

_READING = """<section class="dia-reading" aria-labelledby="dia-read">
<h2 id="dia-read">郡誌と『遠州方言』を読み比べる</h2>
<p>1921年の『静岡県磐田郡誌』と、2011年の冊子『遠州方言』を開いてみましょう。</p>
<article id="dia-anmo" tabindex="-1">
  <div><h3>あんもう</h3><a href="/c006#anmo">辞典の「あんも」</a></div>
  <div><a href="/enshu/records/#g1242-ab3f7ba5">郡誌 1242頁・福島村</a><p>「あんもう」は「餅。又は萩の餅」。備考には「餡餅」とあります。</p></div>
  <div><a href="/c181#b2011-anmo">『遠州方言』10頁</a><p>同じ「あんもう」を「おもち」と説明し、お正月に食べる場面を挙げています。</p></div>
</article>
<article id="dia-kekkoi" tabindex="-1">
  <div><h3>けっこい</h3><a href="/c006#kekkoi">辞典の「けっこい」</a></div>
  <div><a href="/enshu/records/1246/#g1246-de9b911e">郡誌 1246頁・於保村</a><p>見出しは大きな「つ」で「けつこい」。意味の欄には「けつかうな」とあります。</p></div>
  <div><a href="/c181#b2011-kekkoi">『遠州方言』8頁</a><p>「けっこい」は「きれい」。クリスマスのイルミネーションを見て使う例が載っています。</p></div>
</article>
<p class="dia-note">郡誌の町村名は当時のものです。書き方の違いだけでは、発音が変わったかどうかは分かりません。</p>
</section>"""

_GUIDE = """<section class="dia-guide" aria-labelledby="dia-guide-title">
<h2 id="dia-guide-title">遠州弁を学ぶ</h2>
<p>辞典の134語と郡誌から選んだ48語を、編集部が作った例文や会話で学べます。</p>
{metrics}
<ul>
  <li><a href="/enshu/words/">一語ずつ探す</a></li>
  <li><a href="/enshu/courses/">暮らしの場面から読む</a></li>
  <li><a href="/c006">辞典を開く</a></li>
  <li><a href="/enshu/records/">郡誌の資料辞典を開く</a></li>
  <li><a href="/enshu/compare/">24テーマの比較帖を読む</a></li>
  <li><a href="/enshu/seminar/">資料読解の8講座へ</a></li>
  <li><a href="/enshu/research/">研究ノート・集計室へ</a></li>
</ul>
<p class="dia-note">資料辞典の380記録は、郡誌の原画像13頁と照合しています。</p>
</section>"""


class _Links(HTMLParser):
    """Reject upstream additions that this navigation would otherwise drop."""

    def __init__(self, fragment):
        super().__init__()
        self.targets = set()
        self.feed(fragment)
        self.close()

    def handle_starttag(self, tag, attrs):
        if tag == "a" and "href" in dict(attrs):
            self.targets.add(dict(attrs)["href"])


def for_generator(html: str) -> str:
    """Remove only our additions before the shared head is copied to child pages."""
    html = _unfold(html)
    if _ASSETS not in html:
        return html
    if html.count(_ASSETS) != 1 or html.count(_READING) != 1:
        raise ValueError('Unexpected dialect landing content')
    guide=re.search(r'<section class="dia-guide".*?</section>',html,re.S)
    if not guide:
        raise ValueError('Missing guide')
    result=html.replace(_ASSETS,'',1).replace(_READING+'\n'+guide[0],'<section class="academy-destinations"></section>',1)
    return result.replace('<main class="academy dia-home">','<main class="academy">',1)

def transform(html: str) -> str:
    """Apply after generating /enshu/index.html. Fail closed on template drift."""
    marker = 'href="/assets/pillars/dialect.css"'
    if marker in html:
        return html
    start = '<main class="academy">'
    if html.count(start) != 1 or html.count("</head>") != 1:
        raise ValueError("Expected one academy landing page and one head")
    copy = re.search(r'<div class="academy-home-hero-copy">.*?</div>\s*(?=<!-- academy-home-hero:photo -->)', html, re.S)
    metrics = re.search(r'<div class="metrics">.*?</div>', html, re.S)
    menu = re.search(r'<section class="academy-destinations">.*?</section>', html, re.S)
    if not (copy and metrics and menu and copy.end() <= metrics.start() < menu.start()):
        raise ValueError("Unexpected /enshu/ header, photograph, count or navigation layout")
    if not all(x in metrics[0] for x in (">182<", ">546<", ">24<", ">12<")):
        raise ValueError("Review the updated learning counts before rebuilding /enshu/")
    if not all(x in copy[0] + menu[0] for x in ("134語", "48語", "380記録", "13頁", "24テーマ", "8講座")):
        raise ValueError("Review the updated source counts before rebuilding /enshu/")
    guide = _READING + "\n" + _GUIDE.format(metrics=metrics[0])
    lost = _Links(copy[0] + menu[0]).targets - _Links(_OPENING + guide).targets
    if lost:
        raise ValueError(f"Unmapped /enshu/ destinations: {sorted(lost)}")
    # Preserve the photo, attribution, study notes, further reading, legacy
    # navigation, metadata and common page shell byte for byte.
    result = (html[:copy.start()] + _OPENING + html[copy.end():metrics.start()]
              + html[metrics.end():menu.start()] + guide + html[menu.end():])
    return _compact(result.replace(start, '<main class="academy dia-home">', 1)
            .replace("</head>", _ASSETS + "</head>", 1))

_PLAY = """<nav class="dia-play" aria-label="遠州弁で遊ぶ"><a href="/enshu/practice/"><span aria-hidden="true">💡</span>クイズ</a><a href="/c006?view=karuta"><span aria-hidden="true">🎴</span>絵かるた</a><a href="/c008"><span aria-hidden="true">💬</span>文を変換</a></nav>"""
_CARDS = '<div class="dia-deck"><p>絵札から意味を調べる</p><div>' + ''.join(
    f'<a href="/c006#{key}"><img src="/assets/karuta/c006/{key}-300.webp" alt="" decoding="async"><span>{word}</span></a>'
    for key,word in [('chatto','ちゃっと'),('dara','だら'),('kekkoi','けっこい')]
) + '</div></div>'
_FOLDS = {
    'dia-reading':'📖 あんもう・けっこいを読み比べる',
    'dia-guide':'📚 語別の解説・会話・講座',
    'notice':'📝 例文と記録の読み方',
    'sources':'🔎 出典と関連する読み物',
}
_PHOTO = r'<!-- academy-home-hero:photo -->.*?<!-- /academy-home-hero:photo -->'
_SCHOOL = '<details class="p-archive"><summary>📷 旧見付学校の写真</summary>'
_JUMP = _OPENING[_OPENING.index('<div class="dia-links"><b>読み比べる'):].split('\n')[0]

def _compact(html):
    photo = re.search(_PHOTO, html, re.S)
    if not photo or html.count(_OPENING)!=1:
        raise ValueError('Unexpected landing hero')
    opening = _OPENING.split('<div class="dia-links">')[0] + _PLAY + '</div>'
    result = html.replace(_OPENING,opening,1).replace(photo[0],_CARDS,1)
    for cls,label in _FOLDS.items():
        section = re.search(fr'<section class="{cls}".*?</section>',result,re.S)
        if not section:
            raise ValueError('Missing section: '+cls)
        inner = (_JUMP if cls=='dia-reading' else '') + section[0]
        result = result.replace(section[0],f'<details class="p-archive"><summary>{label}</summary>{inner}</details>',1)
    image = photo[0].replace('loading="eager" fetchpriority="high"', 'loading="lazy"')
    result = result.replace('<noscript>',_SCHOOL+image+'</details><noscript>',1)
    if _Links(html).targets - _Links(result).targets or _SCHOOL not in result:
        raise ValueError('Lost dialect link or school photo')
    return result

def _unfold(html):
    # The academy builder has already replaced the hero at this point.
    if _SCHOOL not in html:
        return html
    html = re.sub(re.escape(_SCHOOL)+_PHOTO+'</details>', '', html, count=1, flags=re.S)
    for cls,label in _FOLDS.items():
        head = f'<details class="p-archive"><summary>{label}</summary>' + (_JUMP if cls=='dia-reading' else '')
        html,n = re.subn(re.escape(head)+fr'(<section class="{cls}".*?</section>)</details>',r'\1',html,count=1,flags=re.S)
        if n!=1:
            raise ValueError('Unexpected fold: '+cls)
    return html
