/* c019 only. The original page owns the dialog, related articles and hashes. */
const SaguchiCatalogue = (() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const query = byId('q'), clear = byId('qClear'), reset = byId('catReset');
  const category = byId('tabs'), groups = byId('subtabs'), grid = byId('grid');
  const all = 'すべて';

  // File identities checked against the published catalogue. This does not identify physical originals.
  const observations={"ts-20": "山中の建物や道を描いた光明山の絵図。外包と中身を別々には確認できません。", "ts-37": "一新講社の表紙には「明治三十二年改正」。ts-38 の明治36年版の表紙は確認できません。", "ts-41": "「光明電氣鐵道」「沿線案内」の文字と、山の鳥居、手前を走る列車。中綴じの別の面は確認できません。", "ts-43": "松の枝と波を配した黄色い面に「濱松鐵道案内」の縦書き。中綴じや発行日をこの面からは確認できません。", "ts-50": "山並みと川を横長に描いた鳥瞰図。この一面だけでは、目録の「1」「2」「中綴じ」の違いは分かりません。", "ts-66": "川と橋を描いた豊田橋の架設図。ts-67 の「豊田橋架設仕様帳」の本文は写っていません。", "ts-72": "茶色い表紙の中央に縦長の題簽（書名を記した紙）があります。目録には異なる寸法が載っています。", "ts-79": "『向笠青年』創刊号の表紙に明治40年8月25日発行とあります。ts-80 に記載の明治43年発行の号は確認できません。", "ts-82": "細かな文字と罫線で区切られた紙面。二つの目録番号で寸法が異なりますが、画像は一面です。", "ts-84": "緑の地に赤い服の人物と「別珍 コール天 のはなし」の文字。右側に「いつから」「なにから」「どうして」と並びます。", "ts-87": "左に表題と色刷りの地図、右に写真と説明文が並ぶ横長の案内。目録の寸法は末尾の数値が異なります。"};
  const shared=new Map(), rows=new Map();
  for(const ids of [["ts-20", "ts-21"], ["ts-37", "ts-38"], ["ts-41", "ts-42"], ["ts-43", "ts-44", "ts-45"], ["ts-50", "ts-51", "ts-52"], ["ts-66", "ts-67"], ["ts-72", "ts-73"], ["ts-79", "ts-80"], ["ts-82", "ts-83"], ["ts-84", "ts-85"], ["ts-87", "ts-88"]])for(const id of ids)shared.set(id,ids);
  function imageAlt(item){
    const ids=shared.get(item.id);
    return ids ? observations[ids[0]].split('。')[0] : item.name;
  }
  function annotate(item){
    byId('lbImg').alt=imageAlt(item);
    const note=byId('catNote'),warning=byId('catShared'),ids=shared.get(item.id);
    note.textContent=item.note||'';note.hidden=!item.note;
    warning.replaceChildren();warning.hidden=!ids;
    byId('lbFullImage').textContent=ids?'共用画像を拡大（別タブ）':'画像を大きく見る（別タブ）';
    if(!ids)return;
    const observed=document.createElement('p');
    observed.textContent='画像で見えるもの　'+observations[ids[0]];
    warning.append(observed);
    const head=document.createElement('strong');
    head.textContent='同じ画像を使う目録 '+ids.length+'件';
    warning.append(head);
    for(const id of ids){
      const row=rows.get(id),line=document.createElement('div');
      line.textContent=[id===item.id?'▶ '+id:id,row.name,row.era,row.size].filter(Boolean).join(' ／ ');
      line.style.cssText='border-top:1px solid #b4afa4;margin-top:5px;padding:6px 0;line-height:1.6;font-weight:'+(id===item.id?'700':'400');
      warning.append(line);
    }
  }
  const clean = text => text.normalize('NFKC').toLowerCase().trim();
  function indexText(item) {
    return clean([item.id, item.name, item.pub, item.era, item.cat, item.grp,
      ...Object.values(item.grps || {}), item.note, item.typ, item.no, item.size].join(' '));
  }
  function countValues(values) {
    const result = new Map();
    for (const value of values) if (value) result.set(value, (result.get(value) || 0) + 1);
    return result;
  }
  function option(value, n) {
    return new Option(value + '（' + n + '）', value);
  }
  function makeGroups(items, axes) {
    groups.replaceChildren();
    if (category.value !== all) {
      const subset = items.filter(item => item.cat === category.value);
      const names = new Set(subset.flatMap(item => Object.keys(item.grps || {})));
      for (const name of new Set([...axes, ...names])) {
        if (!names.has(name)) continue;
        const values = countValues(subset.map(item => (item.grps || {})[name]));
        if (values.size < 2) continue;
        const label = document.createElement('label'), select = document.createElement('select');
        label.textContent = name;
        select.dataset.axis = name;
        select.add(option(all, subset.length));
        for (const [value, n] of values) select.add(option(value, n));
        label.append(select);
        groups.append(label);
      }
    }
    groups.hidden = !groups.childElementCount;
  }
  function card(item, idx) {
    const thumb = item.img
      ? `<button class="thumb" type="button" data-idx="${idx}" aria-label="${esc(item.id)} ${esc(item.name)}${shared.has(item.id) ? "の共用画像と目録の比較" : "の画像と関連記事"}を開く"><img src="${esc(item.img)}" alt="${esc(imageAlt(item))}" loading="lazy"></button>`
      : `<div class="thumb"><span class="noimg">画像なし　${esc(item.note)}</span></div>`;
    const details = [item.grp !== item.cat ? item.grp : '', item.pub, item.era, item.size]
      .filter(Boolean).map(value => `<div class="meta">${esc(value)}</div>`).join('');
    const mark = shared.has(item.id) ? '<span class="cat-shared">共用画像・目録を見比べる</span>' : '';
    return `<div class="card" data-record="${esc(item.id)}">${thumb}<div class="body">
      <span class="cno"><span class="badge">${esc(item.cat)}</span>　${esc(item.id)}</span>
      <span class="cname">${esc(item.name)}</span>${mark}${details}
      <div class="own">所蔵：佐口行正氏／許可掲載</div>
    </div></div>`;
  }
  function init(items, categories, axes, openMaterial) {
    for(const item of items) rows.set(item.id,item);
    const state=byId('catImageState');
    state.onchange=()=>{clearTextHash();render()};
    for(const key of ['single','shared','none']){
      const option=state.querySelector('option[value="'+key+'"]');
      option.textContent+='（'+items.filter(item=>imageState(item)===key).length+'）';
    }
    function imageState(item){return !item.img?'none':shared.has(item.id)?'shared':'single'}
    const counts = countValues(items.map(item => item.cat));
    const text = items.map(indexText);
    category.replaceChildren(...categories.map(c => option(c, c === all ? items.length : counts.get(c))));
    let view = items;
    function render() {
      const words = clean(query.value).replace(/^#/, '').split(/\s+/).filter(Boolean);
      const selected = Array.from(groups.querySelectorAll('select')).filter(select => select.value !== all);
      view = items.filter((item, idx) =>
        (!state.value || state.value===imageState(item)) &&
        (category.value === all || item.cat === category.value) &&
        selected.every(select => (item.grps || {})[select.dataset.axis] === select.value) &&
        words.every(word => /^[a-z]+\d*-\d+$/.test(word) ? item.id === word : text[idx].includes(word)));
      clear.hidden = !query.value;
      reset.disabled = !query.value && !state.value && category.value === all;
      byId('count').textContent = view.length === items.length ? '全' + items.length + '件'
        : view.length + '件を表示（全' + items.length + '件）';
      byId('noResult').hidden = view.length > 0;
      grid.innerHTML = view.map(card).join('');
    }
    grid.onclick = event => {
      const button = event.target.closest('button.thumb');
      if (button) openMaterial(view[Number(button.dataset.idx)], view);
    };
    document.querySelector('.cat-picks').onclick = event => {
      const link = event.target.closest('a');
      if (!link || event.button || event.altKey || event.ctrlKey || event.shiftKey || event.metaKey) return;
      const item = items.find(row => row.id === link.hash.slice(1));
      if (item && item.img) {
        event.preventDefault();
        openMaterial(item, items);
      }
    };
    function clearTextHash() {
      if (items.some(item => !item.img && '#' + item.id === location.hash)) {
        history.replaceState(history.state, '', location.pathname + location.search);
      }
    }
    query.oninput = () => { clearTextHash(); render(); };
    clear.onclick = () => { query.value = ''; clearTextHash(); render(); query.focus(); };
    category.onchange = () => { makeGroups(items, axes); render(); };
    groups.onchange = render;
    reset.onclick = () => { clearTextHash(); find(''); query.focus(); };
    category.onchange();
  }
  function find(id) {
    byId('catImageState').value='';
    query.value = id;
    category.value = all;
    category.onchange();
  }
  return { init, find, annotate };
})();

// This deferred script runs after c019's viewer is defined, without waiting
// for unrelated trackers or other deferred scripts to finish.
loadSaguchiCatalogue();
