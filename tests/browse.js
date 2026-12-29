// 純瀏覽菜單：不能點餐、沒有購物車、各種寬度不破版；外帶與內用畫面相同
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), B = process.env.LC_URL || 'http://127.0.0.1:8000/', SH = process.env.LC_SHOTS || 'docs/screenshots'; let bad = 0;
  const ok = (n, v, i = '') => { if (!v) bad++; console.log(v ? '通過' : '失敗', n, v ? '' : i); };
  const p = await (await b.newContext({ deviceScaleFactor: 2 })).newPage(); p.on('pageerror', e => ok('JS', 0, e.message));
  for (const [n, w, h] of [['手機', 390, 844], ['小手機', 340, 700], ['平板', 768, 1024], ['電腦', 1280, 800], ['大螢幕', 1920, 1080]]) {
    await p.setViewportSize({ width: w, height: h }); await p.goto(B, { waitUntil: 'networkidle' });
    const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth > innerWidth, order: document.querySelectorAll('.add,#cartbar,dialog').length, text: document.body.innerText, broken: [...document.images].filter(i => i.complete && !i.naturalWidth).length }));
    const alg = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.item')].map(i => [i.querySelector('h3').textContent, i.querySelector('.alg').innerText.replace(/\s+/g, ' ')])));
    ok(n + '：每個品項都標過敏原', Object.keys(alg).length === 12 && Object.values(alg).every(v => /^可能過敏原 \S+$/.test(v)) && alg['凱薩沙拉'].endsWith('麩質、牛奶、蛋、魚類') && alg['美式咖啡'].endsWith(' 無'), JSON.stringify(alg));
    const near = await p.evaluate(() => Math.min(...[...document.querySelectorAll('.item')].map(i => i.querySelector('.alg').getBoundingClientRect().top - i.querySelector('p').getBoundingClientRect().bottom))); ok(n + '：過敏原和簡介有間距', near >= 6, near);
    ok(n + '：不破版、不能點餐', !r.over && !r.order && !r.broken && !/購物車|點餐明細|結帳/.test(r.text), JSON.stringify({ ...r, text: 0 }));
    const names = await p.locator('.item h3').allInnerTexts(); ok(n + '：品項沒有重複', names.length === 12 && new Set(names).size === 12, names.join());
    if (n === '手機' || n === '電腦') { const hid = await p.locator('#totop').isHidden(); await p.mouse.move(w / 2, h / 2); await p.mouse.wheel(0, 40); await p.locator('#totop').waitFor({ state: 'visible', timeout: 3000 }); await p.evaluate(() => scrollTo(0, 900)); await p.waitForTimeout(150); await p.screenshot({ path: SH + (n === '手機' ? '/17-totop-phone.png' : '/18-totop-desktop.png') }); await p.click('#totop'); await p.waitForFunction(() => scrollY === 0); ok(n + '：回到最上面', hid && await p.locator('#totop').isHidden()); }
    if (n === '手機') await p.screenshot({ path: SH + '/13-browse-phone.png' });
    if (n === '電腦') { await p.screenshot({ path: SH + '/14-browse-desktop.png' }); await p.evaluate(() => document.querySelectorAll('img').forEach(i => i.loading = 'eager')); await p.waitForLoadState('networkidle'); await p.screenshot({ path: SH + '/15-browse-desktop-full.png', fullPage: true });
      await p.click('#rail a >> nth=3'); await p.waitForTimeout(150); const t = await p.evaluate(() => [document.querySelector('.rail .on').textContent, Math.round(document.querySelectorAll('.shop section')[3].getBoundingClientRect().top)]); ok('電腦：點一次分類就跳過去', t[0] === '輕食' && t[1] >= 100 && t[1] < 200, t.join()); }
  }
  await p.setViewportSize({ width: 390, height: 844 }); const shape = async u => { await p.goto(B + u); return p.evaluate(() => JSON.stringify([...document.querySelectorAll('.bar,.rail,.item')].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }))); };
  ok('外帶與內用版面相同', await shape('?seat=A1') === await shape('?mode=takeout')); await p.screenshot({ path: SH + '/16-takeout.png' });
  console.log('失敗數', bad); await b.close(); process.exitCode = bad ? 1 : 0;
})();
