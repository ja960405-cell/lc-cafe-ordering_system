// 三條線選單：按下的那一項反灰，點旁邊或按 Esc 收起來
{
  const nav = document.getElementById('nav');
  nav.addEventListener('click', e => { e.target.closest('nav a')?.classList.add('on'); });
  document.addEventListener('click', e => { if (!nav.contains(e.target)) nav.open = false; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.open) { nav.open = false; nav.querySelector('summary').focus(); } });
  addEventListener('pageshow', () => { nav.open = false; for (const a of nav.querySelectorAll('a.on')) a.classList.remove('on'); });
}
