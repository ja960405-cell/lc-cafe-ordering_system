// 分類籤頁：平時半縮（40% 透明度）；第一次點擊只展開，展開後點分類才跳過去；按 << 收回
{
  const rail = document.getElementById('rail'), links = [...rail.querySelectorAll('a')], items = [...document.querySelectorAll('.item')];
  // 純瀏覽菜單在寬螢幕時，分類改成上方一排，不需要展開
  const flat = () => document.body.classList.contains('browse') && matchMedia('(min-width:700px)').matches;
  const setOpen = open => {
    // 品項大小會改變，記住目前看到的第一項，讓它留在原位
    const keep = scrollY > 0 && items.find(i => i.getBoundingClientRect().bottom > 72), y = keep && keep.getBoundingClientRect().top;
    rail.classList.toggle('open', open);
    links.forEach(a => a.setAttribute('aria-expanded', open));
    if (keep) scrollBy({ top: keep.getBoundingClientRect().top - y, behavior: 'instant' });
  };
  const mark = () => {
    const secs = links.map(a => document.querySelector(a.hash)), end = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
    let k = 0; secs.forEach((s, i) => { if (s.getBoundingClientRect().top <= (flat() ? 200 : 140)) k = i; });
    if (end && scrollY > 0) k = picked ?? secs.length - 1;
    links.forEach((a, i) => a.classList.toggle('on', i === k));
  };
  let picked = null; // 最後幾類捲不到頂端時，以剛點的為準
  links.forEach((a, i) => a.onclick = e => {
    e.preventDefault();
    if (!rail.classList.contains('open') && !flat()) return setOpen(true);
    picked = i; document.querySelector(a.hash).scrollIntoView(); mark();
  });
  document.getElementById('fold').onclick = () => { setOpen(false); links[0].focus({ preventScroll: true }); };
  for (const x of ['wheel', 'touchmove', 'keydown']) addEventListener(x, () => { picked = null; }, { passive: true });
  addEventListener('scroll', mark, { passive: true });
  // 純瀏覽菜單：一往下滑就出現「回到最上面」，回到頂端就消失
  const top = document.getElementById('totop');
  if (top) {
    const show = () => { top.hidden = scrollY < 5; };
    addEventListener('scroll', show, { passive: true }); show();
    top.onclick = e => { e.preventDefault(); scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
  }
  setOpen(false); mark();
}
