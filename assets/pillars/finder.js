(() => {
  'use strict';
  const input=document.querySelector('#home-search-form #q');
  const box=document.getElementById('p-suggest');
  if(!box||!input)return;
  const root=input.closest('.p-search');
  const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
  let records;
  function render(){
    box.replaceChildren();
    const q=norm(input.value).trim().replace(/^#(?=[a-z]+\d*-\d+$)/,'');
    box.hidden=true;
    if(!q||Array.from(q).length>80||!records)return;
    const tokens=q.split(/\s+/);
    if(tokens.length>8)return;
    const ordered=records.filter(r=>tokens.every(k=>r.key.includes(k)))
      .sort((a,b)=>rank(a)-rank(b)).slice(0,6);
    function rank(r){return r.name===q ? 0 : r.name.startsWith(q) ? 1 : r.name.includes(q) ? 2 : 3}
    for(const {tag,title,url} of ordered){
      const a=document.createElement('a'), label=document.createElement('small');
      label.textContent=tag;
      a.href=url;
      a.append(label,document.createTextNode(title));
      box.append(a);
    }
    const a=document.createElement('a');
    a.href='/search/?'+new URLSearchParams({q:input.value});
    a.textContent='サイト全体で「'+input.value+'」を検索 →';
    box.append(a);
    box.hidden=false;
  }
  function accept(rows){
    records=rows.filter(r=>/^\/(?!\/)/.test(r[2])).map(([tag,title,url,extra])=>({tag,title,url,key:norm(title+' '+extra),name:norm(title)}));
    if(document.activeElement===input) render();
  }
  const direct=document.getElementById('local-pillar-index');
  if(direct) accept(JSON.parse(direct.textContent));
  else fetch('/assets/pillars/find.json').then(r=>r.json()).then(accept).catch(()=>{ /* Native full-site search remains available. */ });
  input.addEventListener('input',render);
  input.addEventListener('focus',render);
  // A unique dictionary entry or catalogue ID may not exist in the full-text index.
  // The explicit full-site option always remains available in the suggestion list.
  let composing=false;
  input.addEventListener('compositionstart',()=>{composing=true});
  input.addEventListener('compositionend',()=>{composing=false});
  input.form.addEventListener('submit',event=>{
    if (!records || composing || event.defaultPrevented) return;
    const key=norm(input.value).trim().replace(/^#(?=[a-z]+-\d+$)/,'');
    if(!key||key.length>80||/\s/.test(key))return;
    const exact=records.filter(r=>r.name===key || (r.tag==='佐口目録' && r.url==='/c019#'+key));
    if (exact.length===1) {
      event.preventDefault();
      location.assign(exact[0].url);
    }
  });
  root.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    if(e.key==='Escape'){input.focus();box.hidden=true}
    if(box.hidden)return;
    const items=[input,...box.querySelectorAll('a')],i=items.indexOf(e.target);
    if(i<0||!['ArrowDown','ArrowUp'].includes(e.key))return;
    e.preventDefault();
    items[(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
  });
  document.addEventListener('click',e=>{if(!root.contains(e.target)) box.hidden=true});
  root.addEventListener('focusout',e=>{if(!root.contains(e.relatedTarget))box.hidden=true});
})();
