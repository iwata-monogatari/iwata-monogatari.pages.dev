(()=>{
const el=id=>document.getElementById('read-'+id),q=el('q'),area=el('area'),theme=el('theme'),out=el('out'),more=el('more'),hits=el('hits'),all=el('all');
const sort=el('sort');
const norm=v=>String(v).normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).replace(/見附/g,'見付').replace(/國/g,'国').replace(/學/g,'学').replace(/鐵/g,'鉄').replace(/驛/g,'駅').replace(/光明電気鉄道/g,'光明電鉄').replace(/天浜線/g,'天竜浜名湖線').replace(/[\s・　ー─‐-]/g,'');
const opts=Array.from(area.options).slice(1),labels=Object.fromEntries(opts.map(o=>[o.value,o.dataset.label])),starts=Object.fromEntries(opts.map(o=>[o.value,o.dataset.start]));
let rows=[],filtered=[],limit=12;
const params=new URLSearchParams(location.search);
q.value=params.get('q')||'';
for(const s of [area,theme,sort]){s.value=params.get(s.name)||'';if(s.selectedIndex<0)s.selectedIndex=0}
function draw(){
 out.replaceChildren();
 for(const {p} of filtered.slice(0,limit)){
 const li=document.createElement('li'),a=document.createElement('a'),small=document.createElement('small');
 a.href=p.url;a.textContent=p.title;small.textContent=p.districts.map(d=>labels[d]).filter(Boolean).slice(0,3).join('・')||'磐田全域';
 li.append(small,a);const b=window.iwataReadingStars?.badge(p.url,true);if(b)li.append(b);out.append(li)}
 more.hidden=filtered.length<=limit;
 more.textContent='さらに'+Math.min(12,Math.max(0,filtered.length-limit))+'件を表示';
 hits.textContent=filtered.length?'該当 '+filtered.length.toLocaleString('ja-JP')+' 件　／　'+Math.min(limit,filtered.length)+' 件を表示':'該当なし。地区やテーマを外すか、本文全体から探せます。';
}
function update(save=true){
 const a=area.value,t=theme.value,terms=q.value.trim().split(/[\s　]+/).map(norm).filter(Boolean);limit=12;
 const search=new URLSearchParams();if(a)search.set('area',a);if(t)search.set('theme',t);if(sort.value)search.set('sort',sort.value);if(q.value.trim())search.set('q',q.value.trim());
 if(save)history.replaceState(null,'',location.pathname+(search.size?'?'+search:'')+location.hash);
 all.href='/search/'+(terms.length?'?q='+encodeURIComponent(q.value.trim()):'');
 const pick=el('pick');pick.hidden=!a;if(a){pick.href='/'+starts[a];pick.textContent='📖 '+labels[a]+'の最初の一話　'+area.selectedOptions[0].dataset.first+' →'}
 filtered=[];
 for(const r of rows){
 let {p,title,body}=r;if(a&&!p.districts.includes(a)||t&&!p.themes.includes(t)&&!p.ledgerThemes.some(x=>t.split(',').includes(x)))continue;
 if(!terms.every(x=>body.includes(x)))continue;
 r.score=terms.reduce((s,x)=>s+(title===x?80:title.startsWith(x)?35:title.includes(x)?20:0),0)+(p.id===starts[a]?9:0)+(p.districts.length===1?2:0)+(p.url.startsWith('/oishi-ronko/')?0:1);filtered.push(r)}
 const score=r=>window.iwataReadingStars?.get(r.p.url)?.[sort.value==='ease'?0:1]||0;
 filtered.sort((a,b)=>(sort.value?score(b)-score(a):0)||b.score-a.score||a.rank-b.rank);draw()
}
async function start(){
 const fetchJSON=async url=>{const r=await fetch(url);if(!r.ok)throw Error(r.status);return r.json()};
 const m=await fetchJSON('/data/search/manifest.json'),db=await fetchJSON(m.metadata);
 const allow=new Set(JSON.parse(el('allow').textContent));
 const fav=['m015','c051','c055','matsuri-hadaka','c009',...Object.values(starts)];
 rows=db.records.filter(p=>allow.has(p.url)).map((p,i)=>({p,title:norm(p.title),body:norm([p.title,p.id,p.description,...p.headings,...p.keywords,...p.aliases,...p.districts.map(d=>labels[d]||''),...db.districts.filter(d=>p.districts.includes(d.district_id)).map(d=>d.kana)].join('|')),rank:fav.includes(p.id)?fav.indexOf(p.id):i+100}));
 if(!rows.length)throw Error('empty');
 for(const o of opts)o.textContent=o.dataset.label+'（'+rows.filter(r=>r.p.districts.includes(o.value)).length+'）';
 for(const o of [...theme.options].slice(1))if(!rows.some(r=>r.p.themes.includes(o.value)||r.p.ledgerThemes.some(x=>o.value.split(',').includes(x))))o.remove();
 el('form').onsubmit=e=>{e.preventDefault();update()};q.oninput=()=>update();document.addEventListener('reading-stars-ready',()=>update(false));area.onchange=theme.onchange=sort.onchange=()=>update();
 more.onclick=()=>{const old=limit;limit+=12;draw();out.children[old]?.querySelector('a').focus()};
 el('clear').onclick=()=>{q.value=area.value=theme.value=sort.value='';update();q.focus()};
 el('form').hidden=false;update(false)
}
start().catch(()=>{hits.textContent='一覧を読み込めませんでした。従来の全記事一覧からご覧ください。'})
})();