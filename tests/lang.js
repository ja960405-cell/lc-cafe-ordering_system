// 中英文切換：英文頁面不殘留中文、購物車與桌號保留、廚房端維持中文
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(), B = process.env.LC_URL || 'http://127.0.0.1:8000/', SH = process.env.LC_SHOTS || 'docs/screenshots'; let bad = 0;
  const ok = (n, v, i = '') => { if (!v) bad++; console.log(v ? '通過' : '失敗', n, v ? '' : i); };
  const c = await b.newContext({ ...devices['iPhone 13'] }), p = await c.newPage(); p.on('pageerror', e => ok('JS', 0, e.message));
  // 找出畫面文字與無障礙標籤中的中文（切換鈕的「中」除外）
  const zh = () => p.evaluate(() => {
    const o = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const e = w.currentNode.parentElement; if (!e.closest('script,#lang') && /[\u4e00-\u9fff（）、，。：「」]/.test(w.currentNode.data)) o.push(w.currentNode.data.trim()); }
    document.querySelectorAll('[aria-label],[placeholder]').forEach(e => { const t = (e.getAttribute('aria-label') || '') + (e.placeholder || ''); if (e.id !== 'lang' && /[\u4e00-\u9fff]/.test(t)) o.push(t); });
    return o;
  });
  const clean = async n => {
    const z = await zh(); ok(n + '：全英文', !z.length, z.join(' | '));
    ok(n + '：不破版', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.bar > *')].filter(e => e.offsetWidth || e.tagName !== 'svg').every((e, i, a) => !i || e.getBoundingClientRect().left >= a[i - 1].getBoundingClientRect().right - 1) && [...document.querySelectorAll('.bar h1,.bar .place')].every(e => e.scrollWidth <= e.clientWidth + 1)));
  };
  await p.goto(B + '?seat=A2'); ok('預設中文，按鈕顯示 EN', (await p.innerText('#lang')) === 'EN' && (await p.innerText('.shop h2 >> nth=0')) === '店長推薦');
  await p.click('[aria-label="選擇拿鐵"]'); await p.locator('.drink').getByText('少冰').click(); await p.locator('.drink').getByText('半糖').click(); await p.click('text=加入購物車');
  await p.click('#cartbar'); await p.fill('#note', 'No rush'); await p.click('#close');
  await p.click('#lang'); await p.waitForURL(u => !u.search.includes('lang='));
  const bar = await p.innerText('#cartbar'); ok('切換後保留桌號與購物車', p.url().includes('seat=A2') && bar.includes('View cart (1)') && bar.includes('$100'), bar);
  ok('按鈕變成「中」、網頁語言標為英文', (await p.innerText('#lang')) === '中' && await p.evaluate(() => document.documentElement.lang) === 'en');
  await clean('點餐頁'); await p.screenshot({ path: SH + '/19-english-order.png' });
  await p.click('#rail a'); await clean('籤頁展開'); await p.click('[aria-label="Choose Matcha Latte"]'); await clean('選擇冰量甜度'); await p.screenshot({ path: SH + '/20-english-pick.png' }); await p.click('text=Cancel');
  await p.click('#cartbar'); const ln = await p.innerText('#lines'); ok('購物車翻成英文', ln.includes('Latte') && ln.includes('Less ice, Half sugar') && await p.inputValue('#note') === 'No rush', ln); await clean('購物車');
  await p.click('#send'); await p.waitForSelector('#sent[open]'); await clean('已送出訂單'); await p.mouse.click(8, 8); await p.click('.bar .btn'); await p.waitForURL(/detail\.php/); await clean('送出後的明細'); await p.click('#checkout'); await clean('結帳小視窗'); await p.click('text=Online'); await clean('線上結帳'); await p.click('text=Credit card'); await p.click('#payform .btn'); await clean('作業說明'); await p.goto(p.url().replace('checkout', 'detail').replace(/&via=.*/, '')); await p.click('#checkout'); await p.click('text=At the counter'); await clean('櫃台結帳'); await p.goto(p.url().replace('checkout', 'detail').replace(/&via=.*/, '')); await p.locator('.log a').first().click(); const id = p.url().match(/\d+$/)[0]; await clean('訂單頁'); ok('訂單頁內容', (await p.innerText('main')).includes('Less ice, Half sugar'));
  await p.click('.bar .btn'); await clean('點餐明細'); const hs = await p.innerText('main'); ok('紀錄頁內容', hs.includes('Received') && hs.includes('Table total'), hs);
  await p.click('.bar .btn'); ok('送單後購物車清空', await p.locator('#cartbar').isHidden());
  await p.goto(B + '?mode=takeout'); await p.click('[aria-label="Choose Americano"]'); await p.click('text=Add to cart'); await p.click('#cartbar'); await p.click('#send'); await p.waitForURL(/detail\.php/); await clean('外帶明細'); await p.click('#checkout'); await p.click('text=Online'); await clean('外帶線上結帳');
  for (const u of ['', '?mode=takeout', '?seat=ZZ', 'detail.php?order=99999', 'order.php?id=99999']) { await p.goto(B + u); await clean('頁面 ' + (u || '菜單')); }
  const e = await p.evaluate(async () => (await (await fetch('submit.php', { method: 'POST', body: '{}' })).json()).error); ok('錯誤訊息也是英文', !/[\u4e00-\u9fff]/.test(e), e);
  for (const w of [340, 360, 375]) { await p.setViewportSize({ width: w, height: 700 }); for (const u of ['?seat=A2', 'detail.php?seat=A2']) { await p.goto(B + u); await clean(`寬 ${w} ${u}`); } }
  await p.setViewportSize({ width: 1280, height: 800 }); await p.goto(B, { waitUntil: 'networkidle' }); await clean('電腦菜單'); await p.screenshot({ path: SH + '/21-english-desktop.png' });
  // 廚房端：即使瀏覽器語言是英文，POS 仍是中文
  const sc = await b.newContext(); await sc.addCookies([{ name: 'lc_lang', value: 'en', url: B }]); const s = await sc.newPage();
  await s.goto(B + 'pos/login.php'); await s.fill('[name=username]', 'staff1'); await s.fill('[name=password]', 'test1234'); await s.click('main button'); await s.waitForURL(/pos\/index/);
  await s.goto(B + 'pos/orders.php'); const k = await s.locator('.card', { hasText: '#' + id + '　' }).innerText(); ok('廚房看到中文品名與冰量甜度', k.includes('拿鐵') && k.includes('少冰、半糖'), k);
  await s.goto(B + '?seat=A2&staff=1'); ok('店員代客點餐固定中文、沒有切換鈕', (await s.innerText('.shop h2 >> nth=0')) === '店長推薦' && await s.locator('#lang').count() === 0);
  await p.click('#lang'); ok('可以切回中文', (await p.innerText('.shop h2 >> nth=0')) === '店長推薦');
  console.log('失敗數', bad); await b.close(); process.exitCode = bad ? 1 : 0;
})().catch(e => { console.error(e.message); process.exit(1); });
