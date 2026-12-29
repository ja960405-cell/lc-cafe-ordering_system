// 顧客端分類籤頁的收合行為
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(), B = process.env.LC_URL || 'http://127.0.0.1:8000/', SH = process.env.LC_SHOTS || 'docs/screenshots'; let bad = 0;
  const ok = (n, v, i = '') => { if (!v) bad++; console.log(v ? '通過' : '失敗', n, v ? '' : i); };
  const p = await (await b.newContext({ ...devices['iPhone 13'] })).newPage(); p.on('pageerror', e => ok('JS', 0, e.message));
  await p.goto(B + '?seat=A1');
  const st = () => p.evaluate(() => { const r = document.getElementById('rail'), s = getComputedStyle(r), i = document.querySelector('.item img'); return { w: r.offsetWidth, o: +s.opacity, img: i.offsetWidth, y: scrollY, on: r.querySelector('.on').textContent, fold: document.getElementById('fold').offsetHeight > 0, over: document.documentElement.scrollWidth > innerWidth }; });
  let s = await st(); ok('預設半縮、40%', s.w === 40 && s.o === 0.4 && s.img === 116 && !s.fold, JSON.stringify(s)); await p.screenshot({ path: SH + '/01-menu.png' });
  await p.click('#rail a >> nth=2'); await p.waitForTimeout(400); s = await st();
  ok('第一次點擊只展開、100%', s.w === 80 && s.o === 1 && s.img === 82 && s.fold && s.y === 0, JSON.stringify(s)); await p.screenshot({ path: SH + '/01b-menu-open.png' });
  await p.click('#rail a >> nth=2'); s = await st(); ok('再點跳到茶飲', s.on === '茶飲' && s.y > 0, JSON.stringify(s));
  await p.click('#rail a >> nth=4'); await p.waitForTimeout(100); s = await st(); ok('最後一類也會標示', s.on === '甜點', JSON.stringify(s));
  await p.evaluate(() => scrollTo(0, 260)); await p.waitForTimeout(100);
  const top = () => p.evaluate(() => { const i = [...document.querySelectorAll('.item')].find(i => i.getBoundingClientRect().bottom > 72); return [i.innerText.slice(0, 4), Math.round(i.getBoundingClientRect().top)]; });
  const t1 = await top(); await p.click('#fold'); await p.waitForTimeout(400); const t2 = await top(); s = await st();
  ok('<< 收回', s.w === 40 && s.o === 0.4, JSON.stringify(s)); ok('收回時品項留在原位', t1[0] === t2[0] && Math.abs(t1[1] - t2[1]) <= 1, t1 + ' / ' + t2);
  for (const [w, h] of [[340, 700], [768, 1000], [1280, 800]]) { await p.setViewportSize({ width: w, height: h }); ok('不破版 ' + w, !(await st()).over); }
  await p.setViewportSize({ width: 390, height: 844 }); await p.goto(B); await p.click('#rail a'); ok('唯讀菜單也能用', (await st()).w === 80);
  console.log('失敗數', bad); await b.close(); process.exitCode = bad ? 1 : 0;
})();
