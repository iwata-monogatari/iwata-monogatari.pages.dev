/* c019 only. The original page owns the dialog, related articles and hashes. */
const SaguchiCatalogue = (() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const query = byId('q'), clear = byId('qClear'), reset = byId('catReset');
  const category = byId('tabs'), groups = byId('subtabs'), grid = byId('grid');
  const all = 'すべて';

  // These sets are identical JPEGs in the checked c019 collection. Recheck
  // when replacing image files. Each catalogue record keeps its own metadata.
  const shared = new Map();
  for (const numbers of [[20,21],[37,38],[41,42],[43,44,45],[50,51,52],
                         [66,67],[72,73],[79,80],[82,83],[84,85],[87,88]]) {
    const ids = numbers.map(n => 'ts-' + n);
    for (const id of ids) shared.set(id, ids);
  }
  function imageAlt(item) {
    const ids = shared.get(item.id);
    if (!ids) return item.name;
    if (ids.includes('ts-37')) return '一新講社の表紙。明治三十二年改正';
    if (ids.includes('ts-66')) return '豊田橋の架設図';
    if (ids.includes('ts-79')) return '向笠青年創刊号の表紙。明治四十年八月廿五日発行';
    return '目録番号' + ids.join('・') + 'の共用画像';
  }
  function annotate(item) {
    byId('lbImg').alt = imageAlt(item);
    const note = byId('catNote'), warning = byId('catShared');
    note.textContent = item.note || '';
    note.hidden = !item.note;
    const ids = shared.get(item.id);
    warning.hidden = !ids;
    warning.textContent = '';
    if (!ids) return;
    let message = ids.join('・') + ' は同じ掲載画像です。';
    if (ids.includes('ts-37')) {
      message += '表紙の右側には「明治三十二年改正」とあります。目録の ts-38 にある「明治36年改正」は、この画像では確認できません。';
    } else if (ids.includes('ts-66')) {
      message += '画像は豊田橋の図です。ts-67 の「豊田橋架設仕様帳」の本文は、この画像では確認できません。';
    } else if (ids.includes('ts-79')) {
      message += '表紙には『向笠青年』創刊号、明治40年8月25日発行とあります。目録の ts-80 にある明治43年3月1日発行の号は、この画像では確認できません。';
    } else {
      message += '名称・年代・寸法は各目録の記載です。画像だけでは各史料の違いを確認できません。';
    }
    warning.textContent = message;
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
      ? `<button class="thumb" type="button" data-idx="${idx}" aria-label="${esc(item.id)} ${esc(item.name)}の画像と関連記事を開く"><img src="${esc(item.img)}" alt="${esc(imageAlt(item))}" loading="lazy"></button>`
      : `<div class="thumb"><span class="noimg">画像なし　${esc(item.note)}</span></div>`;
    const details = [item.grp !== item.cat ? item.grp : '', item.pub, item.era, item.size]
      .filter(Boolean).map(value => `<div class="meta">${esc(value)}</div>`).join('');
    const mark = shared.has(item.id) ? '<span class="cat-shared">複数の項目で同じ画像を掲載</span>' : '';
    return `<div class="card" data-record="${esc(item.id)}">${thumb}<div class="body">
      <span class="cno"><span class="badge">${esc(item.cat)}</span>　${esc(item.id)}</span>
      <span class="cname">${esc(item.name)}</span>${mark}${details}
      <div class="own">所蔵：佐口行正氏／許可掲載</div>
    </div></div>`;
  }
  function init(items, categories, axes, openMaterial) {
    const counts = countValues(items.map(item => item.cat));
    const text = items.map(indexText);
    category.replaceChildren(...categories.map(c => option(c, c === all ? items.length : counts.get(c))));
    let view = items;
    function render() {
      const words = clean(query.value).replace(/^#/, '').split(/\s+/).filter(Boolean);
      const selected = Array.from(groups.querySelectorAll('select')).filter(select => select.value !== all);
      view = items.filter((item, idx) =>
        (category.value === all || item.cat === category.value) &&
        selected.every(select => (item.grps || {})[select.dataset.axis] === select.value) &&
        words.every(word => /^[a-z]+\d*-\d+$/.test(word) ? item.id === word : text[idx].includes(word)));
      clear.hidden = !query.value;
      reset.disabled = !query.value && category.value === all;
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
    query.value = id;
    category.value = all;
    category.onchange();
  }
  return { init, find, annotate };
})();

// This deferred script runs after c019's viewer is defined, without waiting
// for unrelated trackers or other deferred scripts to finish.
loadSaguchiCatalogue();
