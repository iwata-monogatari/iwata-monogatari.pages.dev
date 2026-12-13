"""Compute navigation aids from the published reading index, not fact-check scores."""
from pathlib import Path
from collections import Counter
import json, re, html, math
from urllib.parse import urljoin,urlparse
def read(p): return Path(p).read_text(encoding='utf8')
def key(url):return url.removesuffix('index.html').removesuffix('.html').rstrip('/')
page=read('yomu/index.html')
allowed=json.loads(re.search(r'id="read-allow">(.*?)</script>',page)[1])
manifest=json.loads(read('data/search/manifest.json'))
db=json.loads(read(manifest['metadata'][1:]))
starters=set(re.findall(r'data-start="([^"]+)"',page))
featured=set(re.findall(r'<a (?:class="cover" )?href="/([^"/]+)"><img',page.replace('>\n<img','><img')))
entry=starters|featured
rows={p['url']:p for p in db['records'] if p['url'] in allowed}
assert set(rows)==set(allowed)
incoming=Counter()
stats={}
def doc(url):
    path=url[1:]+('index.html' if url.endswith('/') else '.html')
    return read(path)
missing=[]
for url,p in rows.items():
    raw=doc(url)
    if 'gh-site' not in raw or '<h1' not in raw:missing.append(url)
    body=re.sub(r'<(nav|script|footer|header|style|aside)\b.*?</\1>',' ',raw,flags=re.S|re.I)
    refs={key(urlparse(urljoin(url,a)).path) for a in re.findall(r'<a\b[^>]*href="([^"]+)"',body) if not a.startswith(('#','http','//'))}
    incoming.update(refs-{key(url)})
    def plain(h):return re.sub(r'\s+','',html.unescape(re.sub(r'<[^>]+>','',h)))
    paragraphs=[plain(x) for x in re.findall(r'<p\b[^>]*>(.*?)</p>',body,re.I|re.S)]
    para=[p for p in paragraphs if len(p)>25]
    full=json.loads(read(p['body'][1:]))['display']
    text=''.join(para) or plain(full)
    sentences=[s for s in re.split(r'[。！？!?]',text) if len(s)>3]
    avg=round(sum(map(len,sentences))/max(1,len(sentences)))
    longest=max(map(len,para),default=len(text))
    kanji=round(100*len(re.findall(r'[一-龯々]',text))/max(1,len(text)))
    chars=len(re.sub(r'\s+','',full))
    if not chars:
        raise ValueError('Empty reading body: '+url)
    if not ('gh-site' in raw or 'iwata-ratings.js' in raw or '<h1' in raw):
        raise ValueError('No reading-time loader: '+url)
    stats[url]=[avg,longest,kanji,max(1,math.ceil(chars/500))]
result={}
for url,p in rows.items():
    avg,longest,kanji,mins=stats[url]
    n=incoming[key(url)]
    places=len(set(p['districts'])-{'common'})
    lead=int(p['id'] in entry)
    ease=1+int(avg<=55)+int(longest<=200)+int(kanji<=37)+int(mins<=7)
    importance=min(5,1+int(n>=1)+int(n>=4)+int(n>=10)+int(places>=2)+2*lead)
    result[key(url)]=[ease,importance,avg,longest,kanji,mins,n,places,lead]
assert len(result)==len(allowed)
# Every published reading, including newly approved ones, needs a time estimate.
for url in allowed:
    if not isinstance(result[key(url)][5], int) or result[key(url)][5] < 1:
        raise ValueError('Incorrect reading time: '+url)
print('RATINGS',len(result),'readability',Counter(x[0] for x in result.values()),'importance',Counter(x[1] for x in result.values()),'missing headers',len(missing),missing[:12])
script=read('tools/reading_stars.js').replace('/*SCORES*/{}',json.dumps(result,ensure_ascii=False,separators=(',',':')))
Path('assets/js/iwata-ratings.js').write_text(script,encoding='utf8',newline='\n')
# A revised body changes its time estimate; use the generated content hash so
# readers with the previous script cached receive the current scores as well.
import hashlib
version=hashlib.sha256(script.encode('utf8')).hexdigest()[:16]
Path('functions/_ratings-version.js').write_text('export const ratingsVersion = '+json.dumps(version)+';\n',encoding='utf8')
