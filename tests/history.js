// 顧客端：整列可點、點餐明細
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(), B = process.env.LC_URL || 'http://127.0.0.1:8000/', SH = process.env.LC_SHOTS || 'docs/screenshots'; let bad = 0;
  const ok = (n, v, i = '') => { if (!v) bad++; console.log(v ? '通過' : '失敗', n, v ? '' : i); };
  const c = await b.newContext({ ...devices['iPhone 13'] }), p = await c.newPage(); p.on('pageerror', e => ok('JS', 0, e.message));
  await p.goto(B + '?seat=A2'); ok('沒有「＋」', !(await p.locator('.item').first().innerText()).includes('＋'));
  const it = n => p.locator('.item', { has: p.locator('h3', { hasText: new RegExp('^' + n + '$') }) });
  const tap = async (n, x) => { await it(n).scrollIntoViewIfNeeded(); const q = await it(n).boundingBox(); await p.mouse.click(q.x + q.width * x, q.y + q.height / 2); return p.locator('#pick').evaluate(d => d.open); };
  ok('點照片可選', await tap('美式咖啡', .12)); await p.click('text=取消');
  ok('點右側空白可選', await tap('卡布奇諾', .97)); await p.click('text=加入購物車');
  await p.locator('.item', { hasText: '提拉米蘇' }).scrollIntoViewIfNeeded(); ok('售完不能點', !(await tap('提拉米蘇', .3)));
  const drink = async n => { await p.click(`[aria-label="選擇${n}"]`); const v = await p.locator('.drink').isVisible(); await p.click('text=取消'); return v; };
  ok('店長推薦在最上面', (await p.locator('.shop h2').first().innerText()) === '店長推薦' && (await p.locator('.item').first().innerText()).includes('$0')); ok('微笑不用選溫度、組合要選', !(await drink('店員的微笑')) && await drink('早安美之城'));
  await p.click('text=點餐明細'); ok('沒點過時有說明', (await p.innerText('main')).includes('還沒有點餐'));
  await p.click('text=回菜單'); ok('回菜單保留桌號', p.url().includes('seat=A2'));
  ok('看完紀錄回來，購物車還在', (await p.innerText('#cartbar')).includes('$100')); await p.click('#cartbar'); await p.click('text=移除');
  for (const n of ['拿鐵', '凱薩沙拉']) { await p.click(`[aria-label="選擇${n}"]`); await p.click('text=加入購物車'); await p.click('#cartbar'); await p.click('#send'); await p.waitForSelector('#sent[open]');
    if (n === '拿鐵') { const t = await p.innerText('#sent'); ok('內用送出後留在菜單，跳出已送出訂單與小字', p.url().endsWith('?seat=A2') && t.includes('已送出訂單') && t.includes('（請按空白處回到畫面）') && await p.locator('#cartbar').isHidden(), t); await p.screenshot({ path: SH + '/30-order-sent.png' }); }
    await p.mouse.click(8, 8); ok('按空白處關掉', await p.locator('#sent[open]').count() === 0); }
  await p.reload(); ok('重新整理不會再跳出', await p.locator('#sent').count() === 0);
  // 選餐與購物車視窗：按空白處關掉、按裡面不會關、不會誤加
  await p.click('[aria-label="選擇拿鐵"]'); ok('選餐視窗有小字', (await p.innerText('#pick')).includes('（請按空白處回到畫面）')); await p.click('#pick h2'); ok('按視窗裡面不會關', await p.locator('#pick[open]').count() === 1); await p.mouse.click(200, 20); ok('選餐按空白處關掉、沒有加入購物車', await p.locator('#pick[open]').count() === 0 && await p.locator('#cartbar').isHidden());
  await p.click('[aria-label="選擇拿鐵"]'); await p.click('text=加入購物車'); await p.click('#cartbar'); ok('購物車有小字', (await p.innerText('#cart')).includes('（請按空白處回到畫面）')); await p.screenshot({ path: SH + '/31-cart-tip.png' }); await p.mouse.click(200, 20); ok('購物車按空白處關掉、內容還在', await p.locator('#cart[open]').count() === 0 && (await p.innerText('#cartbar')).includes('$100')); await p.click('#cartbar'); await p.click('text=移除'); await p.click('text=點餐明細'); await p.waitForURL(/detail\.php/);
  await p.locator('.log a').first().click(); const url = p.url(), id = +url.match(/id=(\d+)/)[1];
  // 店員取消第一張單，讓它進入過往紀錄
  const s = await (await b.newContext()).newPage(); s.on('dialog', d => d.accept()); await s.goto(B + 'pos/login.php'); await s.fill('[name=username]', 'staff1'); await s.fill('[name=password]', 'test1234'); await s.click('main button'); await s.waitForURL(/pos\/index/); await s.goto(B + 'pos/order.php?id=' + (id - 1)); await s.click('text=取消訂單'); await s.waitForLoadState();
  // 模擬關掉瀏覽器再開：session 消失，只留下長期 cookie
  const keep = (await c.cookies()).filter(k => k.expires > 0), c2 = await b.newContext({ ...devices['iPhone 13'] }); await c2.addCookies(keep); const p2 = await c2.newPage();
  await p2.goto(B + 'detail.php?seat=A2'); const t = await p2.innerText('main'); ok('重開後仍有兩筆', await p2.locator('.log .one').count() === 2 && t.includes('進行中') && t.includes('過往紀錄') && t.includes('已取消'), t); await p2.screenshot({ path: SH + '/12-history.png' });
  await p2.locator('.log a').last().click(); ok('可看舊訂單明細', (await p2.innerText('main')).includes('拿鐵'));
  // 同一支手機在別桌、外帶點的，都不能混進來
  await p2.goto(B + '?mode=takeout'); await p2.click('[aria-label="選擇伯爵紅茶"]'); await p2.click('text=加入購物車'); await p2.click('#cartbar'); await p2.click('#send'); await p2.waitForURL(/detail\.php\?order=/); const tk = p2.url().split('/').pop();
  const list = async u => { await p2.goto(B + u); return [await p2.locator('.log .one').count(), await p2.innerText('main')]; };
  let r = await list('detail.php?seat=A2'); ok('A2 不出現外帶', r[0] === 2 && !r[1].includes('外帶') && !r[1].includes('伯爵'), r[1]);
  r = await list(tk); ok('外帶只列外帶', r[0] === 1 && r[1].includes('伯爵') && !r[1].includes('A2'), r[1]);
  r = await list('detail.php?seat=B1'); ok('別桌看不到 A2 的', r[1].includes('抹茶拿鐵') && !r[1].includes('凱薩'), r[1]);
  await p2.goto(B + 'detail.php'); ok('沒有桌號就回菜單', /index\.php$/.test(p2.url())); ok('唯讀菜單沒有紀錄入口', await p2.locator('text=點餐明細').count() === 0);
  const o = await (await b.newContext()).newPage(); await o.goto(B + 'detail.php?seat=A2'); const ot = await o.innerText('main');
  ok('同桌看得到進行中、看不到別人的舊訂單', await o.locator('.log .one').count() === 1 && ot.includes('凱薩沙拉') && !ot.includes('點的') && !ot.includes('拿鐵'), ot);
  await o.goto(B + '?seat=A2'); await o.click('[aria-label="選擇美式咖啡"]'); await o.click('text=加入購物車'); await o.click('#cartbar'); await o.click('#send'); await o.waitForSelector('#sent[open]'); await o.goto(B + 'detail.php?seat=A2');
  await p2.goto(B + 'detail.php?seat=A2'); const both = await p2.innerText('main'); ok('朋友點的會出現、合計正確', both.includes('美式咖啡') && both.includes('整桌合計 $190') && !both.includes('#') && (both.match(/\$/g) || []).length === 1, both); ok('只有自己的能點進明細', await p2.locator('.log a').count() === 2 && await p2.locator('.log .one').count() === 3);
  await p2.screenshot({ path: SH + '/12-history.png' }); await o.goto(B + 'detail.php?seat=B2'); ok('別桌看不到', await o.locator('.log .one').count() === 0); await o.goto(B + tk); ok('別支手機打不開外帶明細', /index\.php$/.test(o.url())); ok('別支手機打不開訂單', (await o.goto(url)).status() === 404);
  await p2.setViewportSize({ width: 340, height: 700 }); for (const u of ['?seat=A2', '', 'detail.php?seat=A2', 'order.php?id=' + id]) { await p2.goto(B + u); ok('340 寬不破版 ' + u, await p2.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }
  console.log('失敗數', bad); await b.close(); process.exitCode = bad ? 1 : 0;
})();
