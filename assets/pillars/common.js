(() => {
  const header = document.querySelector('.gh-site .p-bar');
  if (!header) return;
  // The search session adds a temporary sixth link before our directory.
  const back = header.querySelector('.gh-directory > .gh-search-return');
  if (back) header.after(back);
  const menu = header.querySelector('details');
  const close = () => { menu.open = false };
  document.addEventListener('click', e => { if (!menu.contains(e.target)) close() });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.open) { close(); menu.querySelector('summary').focus() }
  });
  for(const a of header.querySelectorAll('nav>a')) {
    if (a.pathname !== '/' && a.pathname === location.pathname.replace(/\.html$/, '')) a.setAttribute('aria-current','page');
  }
  function reveal() {
    const target = document.getElementById(location.hash.slice(1));
    const parent = target?.closest('details.p-archive');
    if (parent && !parent.open) { parent.open=true; target.scrollIntoView({block:'start'}) }
  }
  window.addEventListener('hashchange', reveal);
  reveal();
})();
