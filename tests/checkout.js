// 顧客結帳流程：內用整桌、外帶單張、櫃台與線上，以及 POS 收款、交易序號、退款
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(), B = process.env.LC_URL || 'http://127.0.0.1:8000/', SH = process.env.LC_SHOTS || 'docs/screenshots'; let bad = 0;
  const ok = (n, v, i = '') => { if (!v) bad++; console.log(v ? '通過' : '失敗', n, v ? '' : i); };
  const c = await b.newContext({ ...devices['iPhone 13'] }), p = await c.newPage(); p.on('pageerror', e => ok('JS', 0, e.message));
  const order = async (u, n) => { await p.goto(B + u); await p.click(`[aria-label="選擇${n}"]`); await p.click('text=加入購物車'); await p.click('#cartbar'); await p.click('#send'); if (!u.includes('seat=')) return p.waitForURL(/detail\.php/); await p.waitForSelector('#sent[open]'); await p.goto(B + 'detail.php' + u); };
  const bg = s => p.locator(s).evaluate(e => getComputedStyle(e).backgroundColor), hot = 'rgb(240, 179, 84)';
  // 內用
  await p.goto(B + '?seat=A2'); ok('內用按鈕是「點餐明細」', (await p.innerText('.bar .btn')) === '點餐明細');
  await order('?seat=A2', '拿鐵'); await order('?seat=A2', '凱薩沙拉');
  const m = await p.evaluate(() => { const a = document.querySelector('.sum p').getBoundingClientRect(), x = document.querySelector('#checkout').getBoundingClientRect(); return x.left - a.right < 30 && x.left > a.right && Math.abs((a.top + a.bottom) - (x.top + x.bottom)) < 16; });
  ok('結帳在總價旁、同購物車色', m && await bg('#checkout') === hot && (await p.innerText('.sum')).includes('$220')); await p.screenshot({ path: SH + '/23-detail.png' });
  await p.click('#checkout'); ok('跳出小視窗兩個選項', await p.locator('#how[open]').count() === 1 && /櫃台結帳[\s\S]*線上結帳/.test(await p.innerText('#how'))); await p.screenshot({ path: SH + '/24-how-to-pay.png' });
  await p.click('#how >> text=櫃台結帳'); let t = await p.innerText('main'); ok('櫃台頁：圓圈勾勾、已完成、請至櫃台結帳', await p.locator('.tick circle').count() === 1 && t.includes('已完成') && t.includes('請至櫃台結帳') && t.includes('$220'), t); await p.screenshot({ path: SH + '/25-counter.png' });
  const none = async n => ok(n + '不再顯示點餐明細', await p.locator('.bar .btn').count() === 0 && !(await p.innerText('body')).includes('點餐明細')); await none('櫃台完成頁'); await p.goto(B + 'detail.php?seat=A2'); await p.click('#checkout'); await p.click('#how >> text=線上結帳');
  const ways = await p.locator('.ways span').allInnerTexts(); ok('付款方式：信用卡（含三種 Pay）、LINE Pay、街口', ways.length === 3 && /信用卡[\s\S]*Apple Pay、Samsung Pay、Google Pay/.test(ways[0]) && ways[1] === 'LINE Pay' && ways[2] === '街口支付', ways.join('/'));
  const st = await p.locator('.ways span >> nth=0').evaluate(e => { const s = getComputedStyle(e); return [s.backgroundColor, s.borderTopLeftRadius].join(); }); ok('未選：白底、直角', st === 'rgb(255, 255, 255),0px', st);
  ok('沒選不能結帳', await p.locator('#payform .btn').isDisabled()); ok('內用不用填取餐人', await p.locator('[name=surname]').count() === 0);
  await p.click('.ways label >> nth=0'); ok('選了變成購物車色', await bg('.ways span >> nth=0') === hot && await bg('.ways span >> nth=1') === 'rgb(255, 255, 255)'); await p.screenshot({ path: SH + '/26-online.png' });
  await p.click('main form .btn'); t = await p.innerText('main'); const fs = await p.locator('.notice').evaluate(e => parseFloat(getComputedStyle(e).fontSize)); ok('大字說明是期末作業', t.includes('因為這是課程期末作業，無法真正連結至付款系統') && fs >= 27, t + fs); await p.screenshot({ path: SH + '/27-coursework.png' }); await none('線上說明頁');
  await p.goto(B + 'detail.php?seat=A2'); ok('線上結帳不會變成已付款', (await p.innerText('.sum')).includes('$220') && await p.locator('#checkout').count() === 1);
  await p.click('.log a >> nth=0'); const id2 = +p.url().match(/\d+$/)[0], id1 = id2 - 1;
  // POS 收款：交易序號、已付清、取消退款
  const sc = await b.newContext(), s = await sc.newPage(); s.on('dialog', d => d.accept()); await s.goto(B + 'pos/login.php'); await s.fill('[name=username]', 'staff1'); await s.fill('[name=password]', 'test1234'); await s.click('main button'); await s.waitForURL(/pos\/index/);
  const open = id => s.goto(B + 'pos/order.php?id=' + id), press = async n => { await s.locator('main').getByRole('button', { name: n, exact: true }).click(); await s.waitForLoadState(); };
  // 收銀畫面整桌一起結；amount 是這次收多少，不填就是全部
  const collect = async (q, amount) => { await s.goto(B + 'pos/index.php?' + q); await s.click('#go'); const m = (await s.locator('#pane .opt').allInnerTexts()).join(); if (amount) { await s.locator('.num2').first().click(); for (const c of amount) await s.click(`[data-n="${c}"]`); await s.click('.nums .ok'); } await s.click('#go'); await s.waitForSelector('.over'); return m; };
  ok('POS 付款方式', await collect('seat=A2', '100') === '現金,信用卡,LINE Pay,街口支付'); await open(id1);
  t = await s.innerText('main'); const no = t.match(/序號 (\d{8}-\d{6})/); ok('自動產生交易序號', !!no, t);
  await p.goto(B + 'detail.php?seat=A2'); t = await p.innerText('.sum'); ok('明細扣掉已付的', t.includes('$120') && t.includes('已付 $100'), t);
  await collect('seat=A2'); await p.goto(B + 'detail.php?seat=A2'); ok('付清後沒有結帳鈕', await p.locator('#checkout').count() === 0 && (await p.innerText('.sum')).includes('已付清')); await p.goto(B + 'checkout.php?seat=A2&via=online'); ok('付清後不能再進結帳頁', p.url().includes('detail.php'));
  await open(id2); await press('取消並退款'); t = await s.innerText('main'); ok('取消後標成已退款、保留紀錄', t.includes('已取消') && t.includes('已退款') && /序號 \d{8}-\d{6}/.test(t), t);
  // 外帶
  await p.goto(B + '?mode=takeout'); ok('外帶沒有點餐明細按鈕', await p.locator('.bar .btn').count() === 0);
  await order('?mode=takeout', '美式咖啡'); t = await p.innerText('main'); ok('外帶送出後直接到明細', /detail\.php\?order=\d+$/.test(p.url()) && t.includes('$70') && t.includes('取餐時間') && !t.includes('過往紀錄'), t); await p.screenshot({ path: SH + '/28-takeout-detail.png' });
  const u = p.url(); await p.click('#checkout'); await p.click('#how >> text=線上結帳'); const pay = p.locator('#payform .btn'), off = async n => ok('結帳鈕不能按：' + n, await pay.isDisabled());
  await p.goto(u.replace('detail', 'checkout') + '&via=demo'); ok('沒填不能直接跳到說明頁', p.url().includes('via=online'));
  const y = await p.evaluate(() => ['[name=surname]', '[name=sex]', '[name=phone3]', '.ways'].map(q => { const r = document.querySelector(q).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; })); ok('姓氏左、性別右、電話在下、付款方式最後', Math.abs(y[0][1] - y[1][1]) <= 1 && y[0][0] < y[1][0] && y[2][1] > y[0][1] && y[3][1] > y[2][1], JSON.stringify(y));
  await off('都沒填'); await p.click('text=LINE Pay'); await off('只選付款'); await p.fill('[name=surname]', '王'); await off('缺性別電話'); await p.selectOption('[name=sex]', { label: '女' }); await off('缺電話'); await p.locator('[name=phone3]').pressSequentially('1a2'); await off('只有兩碼'); ok('只收數字', await p.inputValue('[name=phone3]') === '12'); await p.locator('[name=phone3]').pressSequentially('34'); ok('最多三碼', await p.inputValue('[name=phone3]') === '123');
  ok('填完亮起、可以按', await pay.isEnabled() && await bg('#payform .btn') === hot); await p.screenshot({ path: SH + '/29-takeout-online.png', fullPage: true }); await p.fill('[name=surname]', '  '); await off('姓氏只有空白');
  const sn = p.locator('[name=surname]'), typed = async (v, w) => { await sn.fill(''); await sn.pressSequentially(v); const g = await sn.inputValue(); ok(`姓氏輸入「${v}」得到「${w}」`, g === w && await pay.isEnabled() === !!w, g); };
  await typed('123', ''); await typed('１２', ''); await typed('王1', '王'); await typed('Ch3en', 'Chen'); await typed("O'Brien", "O'Brien"); await typed('歐陽', '歐陽'); await typed('@#', '');
  await sn.fill('王');
  const csrf = await p.inputValue('[name=csrf]'), raw = async f => { const r = await c.request.post(p.url(), { form: { csrf, method: 3, surname: '王', sex: 'F', phone3: '123', ...f } }); return r.url().includes('via=online') && /class="flash err"/.test(await r.text()); };
  for (const [n, f] of [['空姓氏', { surname: '' }], ['姓氏是數字', { surname: '123' }], ['姓氏夾數字', { surname: '王1' }], ['亂填性別', { sex: 'X' }], ['四碼', { phone3: '1234' }], ['非數字', { phone3: 'abc' }], ['姓氏放程式碼', { surname: '<b>x' }], ['選現金', { method: 1 }], ['錯誤 CSRF', { csrf: 'x' }]]) ok('伺服器擋下：' + n, await raw(f));
  await pay.click(); t = await p.innerText('main'); ok('外帶線上結帳', t.includes('課程期末作業') && !t.includes('改到櫃台') && await p.locator('main a, main button').count() === 0, t);
  const tid = u.match(/\d+$/)[0]; await s.goto(B + 'pos/orders.php'); ok('POS 看得到取餐人', (await s.locator('.card', { hasText: '#' + tid + '　' }).innerText()).includes('王（女）末三碼 123')); await open(tid); ok('POS 訂單頁也有取餐人', (await s.innerText('main')).includes('王（女）末三碼 123'));
  await p.goto(u); await p.click('#checkout'); await p.click('#how >> text=櫃台結帳'); ok('外帶櫃台結帳', (await p.innerText('main')).includes('請至櫃台結帳'));
  const o = await (await b.newContext()).newPage(); for (const x of [u, u.replace('detail', 'checkout') + '&via=counter', B + 'checkout.php?seat=ZZ&via=counter', B + 'checkout.php']) { await o.goto(x); ok('擋下 ' + x.split('/').pop().replace(/\d+/, 'N'), /index\.php$/.test(o.url()), o.url()); }
  await order('?seat=B2', '店員的微笑'); ok('$0 不用結帳', await p.locator('#checkout').count() === 0);
  await order('?seat=B2', '拿鐵'); await p.setViewportSize({ width: 340, height: 700 });
  for (const x of ['detail.php?seat=B2', 'checkout.php?seat=B2&via=counter', 'checkout.php?seat=B2&via=online', 'checkout.php?seat=B2&via=demo', u.split('/').pop().replace('detail', 'checkout') + '&via=online']) { await p.goto(B + x); ok('340 寬不破版 ' + x, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }
  console.log('失敗數', bad); await b.close(); process.exitCode = bad ? 1 : 0;
})().catch(e => { console.error(e.message); process.exit(1); });
