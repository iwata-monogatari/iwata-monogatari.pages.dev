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
