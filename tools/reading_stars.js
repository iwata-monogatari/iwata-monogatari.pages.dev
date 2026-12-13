(()=>{
if(window.iwataReadingStars)return;
const scores=/*SCORES*/{};
const key=p=>p.replace(/index\.html$/,'').replace(/\.html$/,'').replace(/\/$/,'');
const get=p=>scores[key(p)];
const stars=n=>'<span aria-label="5段階中'+n+'" style="color:#99500b;letter-spacing:0;white-space:nowrap">'+('★'.repeat(n)+'☆'.repeat(5-n))+'</span>';
function badge(path,compact=false){
 const s=get(path);if(!s)return null;
 const [easy,importance,avg,longest,kanji,mins,n,places,lead]=s;
 const box=document.createElement('details');box.className='iwata-ratings';
 box.style.cssText='display:block;box-sizing:border-box;max-width:100%;font:normal 14px/1.65 sans-serif;letter-spacing:0;text-align:left;color:#243e34;background:#fffbf0;border-radius:5px;padding:6px 10px;margin:7px 0;overflow-wrap:anywhere';
 box.innerHTML='<summary style="display:list-item;cursor:pointer;color:#243e34;font:inherit;padding:0"><span style="white-space:nowrap">読みやすさ '+stars(easy)+'</span>　<span style="white-space:nowrap">重要度 '+stars(importance)+'</span>'+(compact?'　<span style="white-space:nowrap">🕒 約'+mins+'分</span>':'')+'</summary>'+
 '<div style="padding-top:8px"><b>読みやすさ</b>　平均'+avg+'字／文、最長段落'+longest+'字、漢字率'+kanji+'%、約'+mins+'分。平均55字以内、最長200字以内、漢字37%以下、7分以内で各＋1。読了時間は毎分500字で計算。<br>'+
 '<b>重要度（入門の目安）</b>　ほかの読み物'+n+'件からリンク。1・4・10件に達するごとに＋1。地区登録は'+places+'地区で、2地区以上なら＋1。'+(lead?'巻頭・入門の選定記事で＋2。':'')+
 '<br>いずれも星1から最大5までの自動評価です。史料の価値や正確さを採点したものではありません。</div>';
 return box
}
window.iwataReadingStars={get,badge};
const here=key(location.pathname);
if(get(here)){
 const h=document.querySelector('h1');if(h){let b=badge(here);b.insertAdjacentHTML('beforeend','<a style="color:#154e42" href="/yomu/#read-library">ほかの読み物を探す</a>');h.after(b)}
}else if(here==='/c034'){
 for(const a of document.querySelectorAll('li>a[href]')){if(a.origin!==location.origin||!get(a.pathname))continue;
 const b=badge(a.pathname,true);a.after(b)}
}else if(here==='/yomu'){
 for(const a of document.querySelectorAll('main .cover,main .shelf a,main .read-grid article>a:first-child')){
 const b=badge(a.pathname,true);if(!b)continue;
 if(a.closest('.shelf')){const w=document.createElement('div');a.before(w);w.append(a,b)}else a.after(b)}
}
function readingTime(){
 const heading=document.querySelector('h1')||document.querySelector('.pre-eyebrow,main h2');
 if(document.querySelector('[data-iwata-time]'))return;
 const root=document.querySelector('main,.charter-wrap,[role="main"]')||document.body;
 const score=get(location.pathname);
 let minutes=score?.[5];
 if(!minutes){
  const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  let count=0,node;
  const skip='script,style,noscript,template,nav,footer,header.gh-site,.site-header,form,button,select,svg,rt,rp,[hidden],[aria-hidden="true"],.article-policy,.im-react,.local-property-note,.iwata-ratings,.im-svg-transcripts';
  while((node=walk.nextNode())){
   const value=node.data.replace(/\s+/g,'');
   if(value&&!node.parentElement.closest(skip))count+=value.length;
  }
  minutes=Math.max(1,Math.ceil(count/500));
 }
 const clock=document.createElement('div');
 clock.dataset.iwataTime=String(minutes);
 clock.style.cssText='display:block;width:fit-content;max-width:100%;box-sizing:border-box;padding:3px 10px;margin:8px 0;border:1px solid #cadaD2;border-radius:16px;background:#f1f7f3;color:#214c41;font:normal 14px/1.6 sans-serif;letter-spacing:0;text-align:left;writing-mode:horizontal-tb';
 clock.title='毎分500字で計算。リンク先を読む時間は含みません。';
 clock.innerHTML='<span aria-hidden="true">🕒</span> 読了時間の目安 <strong style="white-space:nowrap;font:inherit;font-weight:bold;color:inherit">約'+minutes+'分</strong>';
 if(['/c034','/yomu','/search','/blog','/updates','/c019'].includes(here))clock.append('（このページ全体）');
 if(heading)heading.after(clock);else root.prepend(clock);
}
readingTime();
document.dispatchEvent(new Event('reading-stars-ready'))
})();