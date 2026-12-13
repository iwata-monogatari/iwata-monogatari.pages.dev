"""Published-site verification. Has no access to editorial drafts or sign-off records."""
import sys,json,hashlib
from pathlib import Path

def needed(ok,message):
    if not ok: raise ValueError(message)

def text(f):
    return f.read_text(encoding='utf-8-sig')

def verify(root):
    root=Path(root)
    reg=json.loads(text(root/'scripts/pillar-lock.json'))
    targets={q.relative_to(root).as_posix() for sub in ('yomu','assets/pillars') for q in (root/sub).rglob('*') if q.is_file()}
    needed(targets==set(reg['files']), 'Unexpected or missing reading output')
    for name,expected in reg['related'].items():
        needed(hashlib.sha256(text(root/name).encode()).hexdigest()==expected,'Recheck page '+name)
    for name,expected in reg['files'].items():
        value=text(root/name)
        needed(hashlib.sha256(value.encode()).hexdigest()==expected, 'Review changed reading output '+name)
        needed('proof-only">' not in value and '掲載判定前の原稿' not in value, 'Private preview')
    rows=json.loads(text(root/'data/pages.json'))['pages']
    posts=json.loads(text(root/'data/blog-posts.json'))['posts']
    now=set()
    for row in rows:
        if row.get('status')!='published' or row.get('content_type') not in ('article','reading','blog','feature','special','feature_child'): continue
        u=row['url'].lstrip('/')
        now.add(u+'index.html' if u.endswith('/') else u)
    now.update('blog/'+post['slug']+'/index.html' for post in posts)
    unexpected={p.relative_to(root).as_posix() for p in (root/'blog').glob('*/index.html')}-set(reg['readings'])
    needed(not unexpected,'New blog outside the review register: '+str(sorted(unexpected)[:3]))
    needed(now==set(reg['readings']),'Review changed article set: '+str(sorted(now^set(reg['readings']))[:5]))
    for path,sha in reg['readings'].items():
        # /c034 is the generated site directory. build_search --check compares
        # its body to the public ledgers, including this release's new menu.
        if path=='c034.html':
            needed((root/path).is_file(),'Missing site directory')
            continue
        value=text(root/path)
        needed(sha==hashlib.sha256(value.encode()).hexdigest(),'Changed article needs review: '+path)
    print('Reading column, article inventory and approved versions OK')

if __name__=='__main__':
    site=Path(__file__).resolve().parents[1]
    if sys.argv[1:]==['--after-generators']:
        after=text(site/'enshu/index.html')
        needed(after.count('class="dia-form"')==1 and 'dialect.css' in after,'Check dialect generator')
    verify(site)
