// 網頁菜單的三條線選單、會員登入與加入、聯絡方式，以及姓名欄的非合法字元提示。用 jsdom 執行，連到真的 PHP 和資料庫
// 需要 npm 套件 jsdom；設定 LC_URL（結尾要有 /），設 LC_SNAP 會把畫面的 HTML 存到那個資料夾。會建立資料，跑完請重新匯入
const { JSDOM, CookieJar } = require('jsdom'), fs = require('fs'), path = require('path');
const B = process.env.LC_URL, OUT = process.env.LC_SNAP; let bad = 0, jar = new CookieJar();
const ok = (n, v, i = '') => { if (!v) bad++; console.log(v ? '通過' : '失敗', n, v ? '' : JSON.stringify(i)); };
async function http(u, o = {}) { const r = await fetch(u, { redirect: 'manual', ...o, headers: { ...o.headers, cookie: jar.getCookieStringSync(u) } }); for (const c of r.headers.getSetCookie()) jar.setCookieSync(c, u); return r.status >= 300 && r.status < 400 ? http(new URL(r.headers.get('location'), u).href) : r; }
async function wrap(r) {
  const html = (await r.text()).replace(/<script src="([^"]+)"><\/script>/g, (m, s) => '<script>' + fs.readFileSync(path.join(__dirname, '../public', s), 'utf8') + '</script>');
  const w = new JSDOM(html, { url: r.url, runScripts: 'dangerously', pretendToBeVisual: true, beforeParse(w) { w.matchMedia = () => ({ matches: false }); w.scrollBy = () => {}; } }).window, $ = s => w.document.querySelector(s);
  return { w, $, url: r.url, html, text: s => $(s)?.textContent.trim(), snap(n) { if (OUT) { for (const e of w.document.querySelectorAll('input')) e.setAttribute('value', e.value); fs.writeFileSync(`${OUT}/${n}.html`, '<!doctype html>' + w.document.documentElement.outerHTML); } } };
}
const page = async u => wrap(await http(B + u));
const send = async (u, f) => { const p = await page(u); return wrap(await http(p.url, { method: 'POST', body: new URLSearchParams({ csrf: p.$('main [name=csrf]')?.value ?? '', ...f }) })); };
const type = (p, sel, v) => { const i = p.$(sel); i.value = v; i.dispatchEvent(new p.w.Event('input', { bubbles: true })); return i.value; };
(async () => {
  for (const f of fs.readdirSync(require('os').tmpdir())) if (f.startsWith('lc_login_')) fs.unlinkSync(path.join(require('os').tmpdir(), f)); // 清掉上次測試的錯誤次數
  let p = await page('');
  const links = [...p.w.document.querySelectorAll('#nav nav a')];
  ok('選單由上往下是會員、菜單、聯絡方式', links.map(a => a.textContent).join() === '會員,菜單,聯絡方式', links.map(a => a.textContent));
  ok('目前這一頁反灰', p.text('#nav [aria-current]') === '菜單');
  p.$('#nav').open = true; links[0].addEventListener('click', e => e.preventDefault()); links[0].click(); ok('按下後反灰', links[0].classList.contains('on')); p.snap('web-nav');
  p.$('main').click(); ok('點旁邊會收起來', !p.$('#nav').open);
  ok('網頁導覽列出各頁和分類', ['會員', '咖啡', '聯絡方式'].every(t => p.text('.map').includes(t)) && [...p.w.document.querySelectorAll('.map a[href^="#"]')].every(a => p.$(a.hash)), p.text('.map'));
  for (const u of ['?seat=A1', '?mode=takeout']) ok('點餐頁沒有選單 ' + u, !(await page(u)).$('#nav'));
  p = await page('contact.php'); ok('聯絡方式有地址和電話', /咖啡路 1 號[\s\S]*0000-0000/.test(p.text('main'))); p.snap('web-contact');
  p = await page('member.php'); ok('會員頁要先登入', p.text('main h2') === '會員登入'); ok('有加入會員的連結', p.text('.ask') === '還沒有加入會員嗎？ 點擊加入！' && p.$('.ask a').getAttribute('href') === 'member.php?join', p.text('.ask')); p.snap('web-login');
  const member = (phone, password) => send('member.php', { do: 'login', phone, password });
  p = await member('0900000002', 'test12345'); ok('密碼不對不能登入', p.text('.flash.err') === '密碼錯誤' && p.$('[name=phone]').value === '0900000002' && !p.$('[name=password]').value, p.text('main'));
  p = await member('0900000003', ''); ok('沒設過密碼的會員，空白密碼也不能登入', p.text('.flash.err') === '密碼錯誤');
  p = await member('0977777777', 'test1234'); ok('不是會員，訊息和密碼錯一樣', p.text('.flash.err') === '密碼錯誤');
  p = await member('abc', 'x'); ok('手機亂填也只顯示密碼錯誤', p.text('.flash.err') === '密碼錯誤');
  p = await send('member.php', { do: 'login', phone: '0900000002', password: 'test1234', csrf: 'x' }); ok('擋下錯誤 CSRF', /過期/.test(p.text('.flash.err')));
  p = await member('0900000002', 'test1234'); ok('登入後看到自己的資料', /測試會員乙，您好/.test(p.text('main')) && p.text('main').includes('0900000002'), p.text('main')); p.snap('web-member');
  ok('登入會員不能進 POS 和後台', /pos\/login/.test((await page('pos/index.php')).url) && /admin\/login/.test((await page('admin/index.php')).url));
  p = await send('member.php', { do: 'logout' }); ok('登出', p.text('main h2') === '會員登入');
  p = await page('member.php?join'); ok('姓名欄擋下字元並列出來', type(p, '[name=name]', '王1@明1') === '王明' && p.text('.oops') === '非合法字元：1　@', [p.$('[name=name]').value, p.text('.oops')]); p.snap('web-join');
  ok('開頭的符號也列出來', type(p, '[name=name]', ' 王') === '王' && p.text('.oops').includes('空格'), p.text('.oops'));
  const join = f => send('member.php?join', { do: 'join', phone: '0912345678', name: '王小明', birthday: '', password: 'coffee-88', again: 'coffee-88', ...f });
  for (const [n, f, r] of [['姓名夾數字', { name: '王1#' }, /非合法字元：1　#/], ['姓名放程式碼', { name: '<b>x' }, /非合法字元：<　>/], ['沒有姓名', { name: '' }, /填寫姓名/], ['手機格式', { phone: '12345' }, /09 開頭/], ['密碼太短', { password: '1234567', again: '1234567' }, /8 到 72/], ['兩次密碼不同', { again: 'coffee-89' }, /不一樣/], ['未來的生日', { birthday: '2999-01-01' }, /生日格式/], ['已經是會員', { phone: '0900000001' }, /直接登入/]]) { p = await join(f); ok('加入會員擋下：' + n, r.test(p.text('.flash.err')) && /join/.test(p.url), p.text('main')); }
  p = await join({}); ok('加入後直接登入', /王小明，您好/.test(p.text('main')) && /沒有可用的優惠券/.test(p.text('main')), p.text('main'));
  await send('member.php', { do: 'logout' }); p = await member('0912345678', 'coffee-88'); ok('加入後用密碼登入', /王小明，您好/.test(p.text('main'))); await send('member.php', { do: 'logout' }); for (let i = 0; i < 5; i++) await member('0912345678', 'wrong-pass'); p = await member('0912345678', 'coffee-88'); ok('連續錯 5 次就鎖住，也只顯示密碼錯誤', p.text('.flash.err') === '密碼錯誤', p.text('main'));
  // 加密連線：不是 https 也不是本機，就不出現登入表單，直接送出也會被擋
  { const plain = { headers: { 'X-Forwarded-Proto': 'http' } }; p = await wrap(await http(B + 'member.php', plain)); ok('沒有加密就不給登入', /https/.test(p.text('main')) && !p.$('[name=password]'), p.text('main'));
    const c = (await page('member.php')).$('main [name=csrf]').value, r = await http(B + 'member.php', { method: 'POST', body: new URLSearchParams({ csrf: c, do: 'login', phone: '0900000002', password: 'test1234' }), headers: plain.headers }); ok('沒有加密時直接送出也擋下', !/您好/.test(await r.text()) && (await page('member.php')).text('main h2') === '會員登入');
    const s = await fetch(B + 'member.php', { headers: { 'X-Forwarded-Proto': 'https' } }); ok('https 時 cookie 只走加密連線', /secure/i.test(s.headers.getSetCookie().find(x => /^lc_caffee=/.test(x))), s.headers.getSetCookie()); }
  // 外帶線上結帳的姓氏欄
  p = await page('?mode=takeout'); const LC = p.w.LC, day = p.$('#pday').options[p.$('#pday').options.length - 1];
  const r = await (await http(B + 'submit.php', { method: 'POST', body: JSON.stringify({ csrf: LC.csrf, key: LC.key, seat: null, note: '', pickup: day.value + ' ' + day.dataset.times.split(',')[0], items: [{ item_id: 2, quantity: 1, customization: '' }] }) })).json();
  const pay = r.url?.replace('detail', 'checkout') + '&via=online'; p = await page(pay); const go = p.$('#payform .btn');
  p.$('[name=method]').checked = true; type(p, '[name=sex]', 'F'); type(p, '[name=phone3]', '123'); ok('姓氏空白不能結帳', go.disabled);
  ok('姓氏只有符號也不能結帳', type(p, '[name=surname]', '12-') === '' && go.disabled && p.text('.oops') === '非合法字元：1　2　-', p.text('.oops'));
  ok('姓氏正確就能結帳', type(p, '[name=surname]', '王9') === '王' && !go.disabled); p.snap('web-checkout');
  p = await send(pay, { method: 3, surname: '王9', sex: 'F', phone3: '123' }); ok('伺服器也列出非合法字元', /非合法字元：9/.test(p.text('.flash.err')), p.text('main'));
  // 英文版
  for (const u of ['', 'member.php', 'member.php?join', 'contact.php']) { p = await page(u + (u.includes('?') ? '&' : '?') + 'lang=en'); for (const e of p.w.document.querySelectorAll('script,style,#lang,title')) e.remove(); const zh = p.w.document.body.innerHTML.match(/[\u4e00-\u9fff]+/g); ok('英文沒有漏翻 ' + (u || '菜單'), !zh, zh); }
  jar = new CookieJar(); await http(B + 'member.php?lang=en'); p = await member('0900000001', 'test1234'); { const t = p.text('main').replace(/測試會員甲/, ''); ok('英文會員頁', /Hello/.test(t), t); }
  console.log('失敗數', bad); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
