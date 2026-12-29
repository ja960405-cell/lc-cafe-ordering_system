// 範例網頁（demo/）的操作測試：用 jsdom 執行，不用資料庫、不用開瀏覽器。需要 npm 套件 jsdom
const { JSDOM, VirtualConsole, ResourceLoader } = require('jsdom'), fs = require('fs'), path = require('path'), http = require('http');
const DIR = path.join(__dirname, '../demo'), OUT = process.env.LC_SNAP; let bad = 0, B, local = {}, session = {};
const ok = (n, v, i = '') => { if (!v) bad++; console.log(v ? '通過' : '失敗', n, v ? '' : JSON.stringify(i)); }, sleep = ms => new Promise(r => setTimeout(r, ms));
// jsdom 不會換頁，所以把換頁的程式改成記下網址
const server = http.createServer((q, r) => {
  const f = path.join(DIR, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  let b = fs.readFileSync(f); if (/\.(js|html)$/.test(f)) b = String(b).replace(/location\.href = ([^;}]+)/g, '__nav($1)').replace(/location\.replace\(/g, '__nav(').replace(/location\.reload\(\)/g, '__nav(location.pathname.split("/").pop()+location.search)');
  r.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.html': 'text/html; charset=utf-8', '.css': 'text/css' }[path.extname(f)] ?? 'application/octet-stream' }); r.end(b);
});
const dump = s => Object.fromEntries(Object.keys(s).map(k => [k, s.getItem(k)]));
let last;
async function open(url, name) {
  for (let i = 0; i < 5; i++) {
    if (last) { local = dump(last.localStorage); session = dump(last.sessionStorage); last.close(); last = null; }
    const vc = new VirtualConsole(); vc.on('jsdomError', e => { if (!/navigation|Could not load (img|link)|css/i.test(e.message)) ok('程式錯誤 ' + url, false, e.message + (e.detail?.stack ?? '')); }); vc.on('error', e => ok('錯誤 ' + url, false, String(e?.stack ?? e)));
    let to = null; const full = new URL(url, B).href;
    const d = await JSDOM.fromURL(full, { runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) {
      w.__nav = u => { to ??= new URL(u, full).href; }; w.fetch = async () => ({ ok: false }); w.confirm = () => true; w.scrollTo = w.scrollBy = () => {}; w.matchMedia = () => ({ matches: false }); w.Element.prototype.scrollIntoView = () => {};
      w.HTMLDialogElement.prototype.showModal ??= function () { this.open = true; }; w.HTMLDialogElement.prototype.close ??= function (v) { if (v !== undefined) this.returnValue = v; this.open = false; this.onclose?.(); };
      for (const [k, v] of Object.entries(local)) w.localStorage.setItem(k, v); for (const [k, v] of Object.entries(session)) w.sessionStorage.setItem(k, v);
    } });
    const w = last = d.window; await new Promise(r => w.document.readyState === 'complete' ? r() : w.addEventListener('load', r));
    if (to) { url = to.replace(B, ''); continue; }
    const $$ = s => [...w.document.querySelectorAll(s)], $ = s => w.document.querySelector(s);
    if (OUT && name) { fs.writeFileSync(`${OUT}/${name}.html`, d.serialize()); }
    return { w, $, $$, url, text: s => $(s)?.textContent.trim() ?? '', body: w.document.body.textContent, to: () => to,
      btn(t, scope = '') { const b = $$(`${scope} button, ${scope} a`).find(b => b.textContent.trim() === t); if (!b) throw Error(`找不到「${t}」@${url}`); if (b.disabled) throw Error(`「${t}」不能按 @${url}`); b.click(); if (b.tagName === 'A') to ??= b.href; },
      fill(o, f = 'form[method=post]') { for (const [k, v] of Object.entries(o)) { const e = $(`${f} [name="${k}"]`); if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new w.Event('input', { bubbles: true })); } },
      async go(n) { for (let i = 0; i < 100 && !to; i++) await sleep(20); if (!to) throw Error('沒有換頁 @' + url); return open(to.replace(B, ''), n); } };
  }
  throw Error('一直轉址 ' + url);
}
const db = () => JSON.parse(last.localStorage.getItem('lc_demo_v1'));
server.listen(0, '127.0.0.1', async () => {
  B = `http://127.0.0.1:${server.address().port}/`;
  try {
    let p = await open('index.html'); ok('範例首頁說明是模擬資料', /範例網頁/.test(p.body) && /模擬資料/.test(p.body));
    for (const a of p.$$('.links a')) { const x = await open(a.getAttribute('href')); ok('首頁連結 ' + a.getAttribute('href'), /範例/.test(x.text('.demo-strip'))); p = await open('index.html'); if (false) break; }
    // 內用：點餐、送單、看明細、結帳
    p = await open('menu.html?seat=C1', 'd-menu'); ok('內用有 11 項可點（提拉米蘇售完）', p.$$('.add').length === 11, p.$$('.add').length);
    p.$('.add[data-id="2"]').click(); p.w.document.querySelector('#pick').close('ok'); p.$('#pick').onclose(); p.$('.add[data-id="8"]').click(); p.$('#pick').returnValue = 'ok'; p.$('#pick').onclose();
    ok('購物車金額', /\$/.test(p.text('#cartbar')), p.text('#cartbar')); const total = p.text('#cartbar').match(/\$([\d,]+)/)[1];
    p.$('#send').click(); p = await p.go('d-sent'); ok('送出後跳出已送出訂單', !!p.$('#sent')); const id = db().orders.at(-1).id; ok('庫存有扣', db().items.find(i => i.id === 8).stock === 9 || db().items.find(i => i.id === 8).stock === 8, db().items.find(i => i.id === 8).stock);
    p = await open('detail.html?seat=C1', 'd-detail'); ok('明細金額一致', p.text('.sum b') === '$' + total, p.text('.sum b')); ok('櫃台結帳', /請至櫃台結帳/.test((await open('checkout.html?seat=C1&via=counter')).body)); p = await open('checkout.html?seat=C1&via=online'); ok('線上結帳有 3 種', p.$$('.ways input').length === 3);
    ok('課程作業說明', /課程期末作業/.test((await open('checkout.html?seat=C1&via=demo')).body)); ok('單張訂單', /待接單/.test((await open('order.html?id=' + id)).body)); ok('別人的訂單看不到', /找不到這張訂單/.test((await open('order.html?id=5')).body));
    // 外帶
    p = await open('menu.html?mode=takeout'); ok('外帶有取餐時間', p.$$('#ptime option').length > 0); p.$('.add[data-id="1"]').click(); p.$('#pick').returnValue = 'ok'; p.$('#pick').onclose(); p.$('#send').click(); p = await p.go(); ok('外帶到明細頁', /detail/.test(p.url) && /等店員接單/.test(p.text('.flash')));
    const take = db().orders.at(-1).id; p = await open(`checkout.html?order=${take}&via=online`); p.fill({ surname: '林1@' }, '#payform'); ok('姓名列出錯誤字元', p.text('.oops') === '非合法字元：1　@', p.text('.oops')); p.fill({ surname: '林', sex: 'M', phone3: '456' }, '#payform'); p.$('[name=method]').checked = true; p.$('#payform').dispatchEvent(new p.w.Event('submit', { bubbles: true, cancelable: true })); p = await p.go(); ok('外帶結帳', /課程期末作業/.test(p.body) && db().orders.at(-1).phone3 === '456');
    // 語言
    p = await open('menu.html?seat=C1&lang=en'); ok('切換英文', /Latte/.test(p.body) && p.w.document.documentElement.lang === 'en' && !/lang=/.test(p.url), p.url); p = await open('menu.html?lang=zh', 'd-web'); ok('切回中文', /拿鐵/.test(p.body));
    // 網頁會員
    p = await open('member.html', 'd-login'); p.fill({ password: 'wrongpass' }); p.btn('登入'); p = await p.go(); ok('密碼錯誤', p.text('.flash.err') === '密碼錯誤'); p.btn('登入'); p = await p.go('d-member'); ok('登入看到優惠券', /測試會員甲，您好/.test(p.body) && p.$$('.coupons li').length === 1, p.$$('.coupons li').length); p.btn('登出'); await p.go();
    p = await open('member.html?join'); p.fill({ name: '範例人', phone: '0912345678', password: 'abcd1234', again: 'abcd1234' }); p.btn('加入會員'); p = await p.go(); ok('加入會員', /範例人，您好/.test(p.body)); ok('不存明碼', !last.localStorage.getItem('lc_demo_v1').includes('abcd1234')); ok('聯絡方式', /0000-0000/.test((await open('contact.html')).body));
    // POS
    p = await open('pos/index.html', 'd-poslogin'); ok('POS 要先登入', /POS 登入/.test(p.body)); p.btn('登入'); p = await p.go('d-till'); ok('進入收銀畫面', p.$$('.dish').length > 0 && !!p.$('#place svg'));
    p = await open('pos/orders.html', 'd-orders'); ok('訂單分三欄', p.$$('.board section').length === 3); const card = p.$$('.board .card').find(c => c.textContent.includes('#' + id)); ok('手機送的單出現在 POS', !!card); card.querySelector('button').click(); p = await p.go(); ok('接單', /製作中/.test(p.text('.flash')), p.text('.flash'));
    p = await open('pos/seats.html', 'd-seats'); ok('C1 用餐中', /用餐中/.test(p.$$('.table').find(t => t.textContent.includes('C1')).textContent)); p = await open('pos/index.html?seat=C1', 'd-seat'); ok('應收一致', p.text('#sums .due b') === '$' + total, p.text('#sums .due b'));
    p.$('[data-key=member]').click(); for (const c of '0900000001') p.$(`#nums [data-n="${c}"]`).click(); p.$('#nums .ok').click(); await sleep(300); ok('查會員', p.text('#who') === '測試會員甲', p.text('#who')); p.$$('.ways2 .opt').find(b => /九折/.test(b.textContent)).click(); const due = p.text('#sums .due b'); ok('用券後變少', due !== '$' + total, due);
    p.$('#go').click(); p.$('#go').click(); await sleep(400); ok('收款完成', /已收款/.test(p.text('#pane')), p.text('#pane') + p.text('#err')); ok('付款紀錄', '$' + db().payments.at(-1).amount.toLocaleString() === due); ok('券已用掉', db().orders.find(o => o.id === id).coupon === 2);
    p = await open('pos/index.html'); p.$$('#tabs button')[1].click(); p.$$('.dish')[0].click(); p.$('[data-key=price]').click(); for (const c of '55') p.$(`#nums [data-n="${c}"]`).click(); p.$('#nums .ok').click(); p.$('#go').click(); ok('要選內用或外帶', (p.$('#go').click(), /請選擇內用或外帶/.test(p.text('#err')))); p.$$('.opt').find(b => b.textContent === '外帶').click(); p.$('#go').click(); await sleep(400); ok('新的外帶單，改價 55', /已收款/.test(p.text('#pane')) && db().orders.at(-1).total === 55, p.text('#err')); const now = db().orders.at(-1).id;
    p = await open('pos/order.html?id=' + now, 'd-order'); p.btn('取消並退款'); p = await p.go(); ok('取消並退款', /已取消/.test(p.body) && db().payments.at(-1).status === 'refunded'); p = await open('pos/index.html?order=7'); ok('外帶單可以結帳', p.text('#sums .due b') === '$165'); p.$('#go').click(); p.$('#go').click(); await sleep(400); ok('可取餐又付清就完成', db().orders.find(o => o.id === 7).status === 'completed');
    // 後台
    p = await open('admin/index.html'); p.fill({ username: 'staff1' }); p.btn('登入'); p = await p.go(); ok('一般店員不能進後台', /只有管理者/.test(p.text('.flash.err'))); p.btn('登入'); p = await p.go('d-admin'); ok('帳務有今天的收款', p.$$('main table')[0].rows.length > 2 && /已退款/.test(p.body));
    p = await open('admin/menu.html?id=9', 'd-item'); p.fill({ stock: 5, price: 125 }); p.btn('儲存'); p = await p.go('d-adminmenu'); ok('改庫存和價格', /菜單已儲存/.test(p.text('.flash')) && db().items.find(i => i.id === 9).stock === 5); ok('前台立刻可以點', !!(await open('menu.html?seat=A1')).$('.add[data-id="9"]'));
    p = await open('admin/menu.html?new'); p.fill({ name: '拿鐵', price: 1, stock: 1 }); p.btn('儲存'); p = await p.go(); ok('餐點名稱重複會擋', /重複/.test(p.text('.flash.err'))); p = await open('admin/menu.html'); p.$$('.cat').at(-1).querySelector('[name=name]').value = '新分類'; p.$$('.cat').at(-1).querySelector('button').click(); p = await p.go(); ok('新增分類', db().cats.length === 6);
    p = await open('admin/coupons.html?new'); p.fill({ name: '測試券', discount_value: 50 }); p.btn('儲存'); p = await p.go('d-coupons'); ok('新增優惠券', db().coupons.length === 3); p = await open('admin/coupons.html?id=1'); p.fill({ discount_value: 99 }); p.btn('儲存'); p = await p.go(); ok('用過的券不能改', /已經有人用過/.test(p.text('.flash.err')));
    p = await open('admin/members.html?id=3', 'd-adminmember'); const issue = p.$$('form').find(f => f.querySelector('[value=issue]')); issue.querySelector('[name=expires]').value = '2099-12-31'; issue.querySelector('button').click(); p = await p.go(); ok('發券', /已發券/.test(p.text('.flash')) && /可使用/.test(p.body)); p = await open('admin/members.html?q=0912'); ok('查會員', /範例人/.test(p.body)); ok('新增會員表單', !!(await open('admin/members.html?new')).$('[value=add]'));
    p = await open('admin/employees.html?id=1'); p.fill({ is_active: false }); p.btn('儲存'); p = await p.go('d-employees'); ok('不能停用自己', /不能停用自己/.test(p.text('.flash.err'))); p = await open('admin/employees.html?new'); p.fill({ name: '新人', job_title: '工讀', username: 'new1', password: 'abcd1234' }); p.btn('儲存'); p = await p.go(); ok('新增員工', db().employees.length === 4);
    p = await open('admin/settings.html', 'd-settings'); ok('QR code', p.$$('.qr svg').length === 7, p.$$('.qr svg').length); p.$$('.grid .card').find(c => /^A2/.test(c.textContent)).querySelector('button').click(); p = await p.go(); ok('有客人的桌子不能停用', /不能停用/.test(p.text('.flash.err'))); p.fill({ code: 'D1' }, 'form:has([value=add])'); p.btn('新增座位'); p = await p.go(); ok('新增座位', db().seats.length === 6); ok('後台訂單紀錄', /付款/.test((await open('admin/order.html?id=1')).body)); p = await open('admin/index.html'); p.btn('登出'); p = await p.go(); ok('登出', /後台登入/.test(p.body));
    // 資料庫預覽
    p = await open('database.html', 'd-database'); const T = p.w.eval('TABLES'); ok('列出 13 張表', p.$$('#list a').length === 13 && Object.keys(T).length === 13 && p.$$('#list a').every(a => T[a.hash.slice(1)]), p.$$('#list a').length); ok('先看點餐', /^orders/.test(p.text('#table h2')));
    for (const [k, t] of Object.entries(T)) { p.w.location.hash = k; await sleep(30); ok('看 ' + k, p.text('#table h2').startsWith(k) && p.$$('#cols tbody tr').length === t.cols.length && p.$$('#rows tbody tr').length === t.rows.length && p.$$('#list a[aria-current=page]').length === 1); ok(k + ' 的連結都有對到表', p.$$('#table a').every(a => T[a.hash.slice(1)])); }
    ok('密碼已遮住', !/\$2y\$/.test(JSON.stringify(T)) && T.employees.rows.every(r => r.includes('已遮住')));
    p = await open('index.html'); ok('首頁有資料庫預覽', !!p.$('a[href="database.html"]')); p.$('#reset').click(); p = await open('menu.html'); ok('重設資料', db().orders.length === 7 && db().seats.length === 5);
  } catch (e) { ok('中斷', false, e.stack); }
  last?.close(); server.close(); console.log(bad ? `失敗 ${bad} 項` : '全部通過'); process.exit(bad ? 1 : 0);
});
