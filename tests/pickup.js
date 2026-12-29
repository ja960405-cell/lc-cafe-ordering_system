// 外帶取餐時間：顧客必選、不能亂填、內用沒有、POS 看得到
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(), B = process.env.LC_URL || 'http://127.0.0.1:8000/', SH = process.env.LC_SHOTS || 'docs/screenshots'; let bad = 0;
  const ok = (n, v, i = '') => { if (!v) bad++; console.log(v ? '通過' : '失敗', n, v ? '' : i); };
  const c = await b.newContext({ ...devices['iPhone 13'] }), p = await c.newPage(); p.on('pageerror', e => ok('JS', 0, e.message));
  const add = async n => { await p.click(`[aria-label="選擇${n}"]`); await p.click('text=加入購物車'); await p.click('#cartbar'); };
  await p.goto(B + '?seat=A1'); await add('拿鐵'); ok('內用沒有取餐時間', await p.locator('#pday').count() === 0);
  await p.goto(B + '?mode=takeout'); await add('拿鐵');
  const days = await p.locator('#pday option').allInnerTexts(), times = await p.locator('#ptime option').allInnerTexts();
  ok('可選日期與每 10 分鐘的時間', days.length >= 2 && times.length > 0 && times.every(t => /^\d\d:\d0$/.test(t) && t >= '08:00' && t <= '20:00'), days + ' / ' + times);
  await p.locator('#pday').selectOption({ index: days.length - 1 }); ok('換日期會更新時間', (await p.locator('#ptime option').first().innerText()) === '08:00');
  await p.selectOption('#ptime', '12:30'); const day = await p.inputValue('#pday'); await p.screenshot({ path: SH + '/22-pickup.png' });
  const lc = await p.evaluate(() => LC), post = async pickup => { const r = await c.request.post(B + 'submit.php', { data: { csrf: lc.csrf, key: 'k' + Math.random(), seat: null, staff: false, note: '', pickup, items: [{ item_id: 1, quantity: 1, customization: '' }] } }); return [r.status(), (await r.json()).error]; };
  for (const [n, v] of [['沒選', null], ['過去的時間', '2020-01-01 10:00'], ['非營業時間', day + ' 23:00'], ['不是整格', day + ' 12:33'], ['太久以後', '2099-01-01 10:00'], ['亂填', "x' OR 1=1"]]) { const r = await post(v); ok('擋下：' + n, r[0] === 422 && r[1].includes('取餐時間'), r.join()); }
  await p.click('#send'); await p.waitForURL(/detail\.php\?order=/); ok('明細頁顯示取餐時間', (await p.innerText('main')).includes('12:30')); await p.locator('.log a').first().click(); const id = p.url().match(/\d+$/)[0], t = await p.innerText('main'), want = `${+day.slice(5, 7)}/${+day.slice(8)}`;
  ok('訂單頁顯示取餐時間', t.includes('取餐時間') && t.includes(want) && t.includes('12:30'), t);
  await p.click('.bar .btn'); ok('從訂單可回到明細', /detail\.php\?order=/.test(p.url()));
  const s = await (await b.newContext()).newPage(); await s.goto(B + 'pos/login.php'); await s.fill('[name=username]', 'staff1'); await s.fill('[name=password]', 'test1234'); await s.click('main button'); await s.waitForURL(/pos\/index/);
  await s.goto(B + 'pos/orders.php'); const k = await s.locator('.card', { hasText: '#' + id + '　' }).innerText(); ok('POS 看得到取餐時間', k.includes('取餐 ' + want) && k.includes('12:30'), k);
  await s.goto(B + '?mode=takeout&staff=1'); await s.click('[aria-label="選擇美式咖啡"]'); await s.click('text=加入購物車'); await s.click('#cartbar'); ok('店員代點預設現場等候', (await s.locator('#pday option').first().innerText()) === '現場等候'); await s.click('#send'); await s.waitForURL(/pos\/order/); ok('店員代點可不選時間', !(await s.innerText('main')).includes('取餐時間'));
  console.log('失敗數', bad); await b.close(); process.exitCode = bad ? 1 : 0;
})().catch(e => { console.error(e.message); process.exit(1); });
