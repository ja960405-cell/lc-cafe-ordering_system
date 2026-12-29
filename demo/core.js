// 範例網頁的核心：不連資料庫，用瀏覽器的 localStorage 當資料庫，規則和 src/orders.php、src/members.php 相同
// 資料只存在使用者自己的瀏覽器，不會傳到任何地方
{
  const PAGE = document.documentElement.dataset.page, ROOT = PAGE.includes('/') ? '../' : '', GET = new URLSearchParams(location.search), KEY = 'lc_demo_v1';
  class UserError extends Error {}
  class Redirect { constructor(url) { this.url = url; } }
  const no = m => { throw new UserError(m); }, redirect = u => { throw new Redirect(u); };

  // ── 小工具 ──
  const h = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const cash = n => '$' + Number(n).toLocaleString('en-US'), p2 = n => String(n).padStart(2, '0'), add = (a, f) => a.reduce((s, x) => s + f(x), 0);
  const ymd = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, hm = d => `${p2(d.getHours())}:${p2(d.getMinutes())}`, stamp = d => `${ymd(d)} ${hm(d)}`;
  const today = () => ymd(new Date()), when = s => new Date(s.replace(' ', 'T')), later = days => { const d = new Date(); d.setDate(d.getDate() + days); return ymd(d); };
  const int = (v, label, min, max = 1000000) => { const n = /^\s*-?\d+\s*$/.test(v ?? '') ? +v : NaN; return n >= min && n <= max ? n : no(`${label}要是 ${min} 到 ${max} 的整數`); };
  const text = (v, label, max, need = true) => { v = String(v ?? '').trim(); if (need && !v) no(`請填寫${label}`); if ([...v].length > max) no(`${label}不能超過 ${max} 個字`); return v; };
  // 只用來比對範例裡設定的密碼，不是安全的加密；正式系統用 PHP 的 password_hash
  const scramble = s => [...s].reduce((a, c) => (Math.imul(a, 31) + c.codePointAt(0)) | 0, 7).toString(36);

  // ── 資料 ──
  function seed() {
    const s = JSON.parse(JSON.stringify(SEED)), ago = m => stamp(new Date(Date.now() - m * 60000)), pw = scramble('test1234'), day = today().replace(/-/g, '');
    const line = (id, item, quantity, price, custom = '') => ({ id, item, quantity, price, custom });
    const order = (id, seat, member, emp, status, total, min, lines, more = {}) => ({ id, seat, member, emp, coupon: null, status, total, note: '', created: ago(min), pickup: null, surname: null, sex: null, phone3: null, mine: false, lines, ...more });
    for (const m of s.members) { m.created = later(-30) + ' 10:00'; m.pw = m.id < 3 ? pw : null; } // 丙還沒設定網頁密碼
    for (const e of s.employees) e.pw = pw;
    return { ...s, next: { order: 8, line: 20, pay: 4, coupon: 5 }, me: { emp: null, admin: null, member: null, lang: 'zh' },
      held: [{ id: 1, member: 1, coupon: 1, expires: later(300) }, { id: 2, member: 1, coupon: 2, expires: later(150) }, { id: 3, member: 2, coupon: 1, expires: later(180) }, { id: 4, member: 3, coupon: 1, expires: later(-10) }],
      orders: [
        order(1, 1, 1, 2, 'completed', 240, 150, [line(1, 2, 1, 100, '少冰、無糖'), line(2, 2, 1, 100, '熱、半糖'), line(3, 1, 1, 70, '熱、無糖')], { coupon: 1 }),
        order(2, null, null, 3, 'completed', 70, 120, [line(4, 1, 1, 70, '去冰、無糖')]),
        order(3, 3, 2, 2, 'preparing', 290, 35, [line(5, 5, 1, 110, '正常冰、無糖'), line(6, 8, 1, 130), line(7, 4, 1, 50, '熱、無糖')]),
        order(4, null, null, null, 'pending', 60, 12, [line(8, 4, 1, 60, '熱、微糖')], { pickup: stamp(new Date(Math.ceil((Date.now() + 9e5) / 6e5) * 6e5)) }),
        order(5, 2, null, 2, 'preparing', 220, 25, [line(9, 2, 1, 100, '少冰、半糖'), line(10, 7, 1, 120, '醬另外放')], { note: '餐點一起上' }),
        order(6, 2, null, null, 'pending', 130, 5, [line(11, 8, 1, 130)]),
        order(7, null, null, 3, 'ready', 165, 50, [line(12, 12, 1, 165, '熱、無糖')], { pickup: stamp(new Date(Math.ceil(Date.now() / 6e5) * 6e5)), surname: '王', sex: 'F', phone3: '123' })],
      payments: [[1, 1, 1, 100, 110], [2, 1, 3, 140, 109], [3, 2, 1, 70, 115]].map(([id, order, method, amount, min]) => ({ id, order, method, amount, status: 'paid', no: `${day}-${String(id).padStart(6, '0')}`, at: ago(min) })) };
  }
  let D;
  const load = () => { try { D = JSON.parse(localStorage.getItem(KEY)); } catch { D = null; } if (!D) { D = seed(); save(); } };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch { window.noStore = true; } };
  /** 像資料庫的交易：成功才存檔，有錯就全部還原 */
  const run = fn => { load(); try { const r = fn(); save(); return r; } catch (e) { if (e instanceof Redirect) save(); else load(); throw e; } };
  const reset = () => { try { localStorage.removeItem(KEY); for (const k of Object.keys(sessionStorage)) if (k.startsWith('lc_')) sessionStorage.removeItem(k); } catch {} };
  const flash = (m, type = 'ok') => { try { sessionStorage.setItem('lc_demo_flash', JSON.stringify([type, m])); } catch {} };
  const flashed = () => { let f; try { f = JSON.parse(sessionStorage.getItem('lc_demo_flash')); sessionStorage.removeItem('lc_demo_flash'); } catch {} return f ? `<p class="flash ${f[0]}" role="status">${h(f[1])}</p>` : ''; };
  const get = (t, id) => D[t].find(x => x.id === +id);

  // ── 語言 ──
  const en = () => !ROOT && D.me.lang === 'en';
  const fill = (s, a) => { let i = 0; return s.replace(/%(?:(\d)\$)?s/g, (_, n) => a[n ? n - 1 : i++]); };
  const T = (zh, ...a) => { const s = en() ? EN[zh] ?? zh : zh; return a.length ? fill(s, a) : s; };
  const L = (row, col) => en() && row[col + '_en'] ? row[col + '_en'] : row[col];
  const options = s => en() ? s.split('、').map(x => T(x)).join(', ') : s;

  // ── 訂單規則（src/orders.php） ──
  const STATUS = { pending: '待接單', preparing: '製作中', ready: '可取餐', completed: '已完成', cancelled: '已取消' };
  const live = o => ['pending', 'preparing', 'ready'].includes(o.status), WEEK = '日一二三四五六';
  function slots(now = Date.now()) { // 08:00 到 20:00，最快 15 分鐘後，每 10 分鐘一格，最多到後天
    const out = [];
    for (let i = 0; i < 3; i++) {
      const d = new Date(now); d.setDate(d.getDate() + i); const day = ymd(d), times = [];
      for (let t = Math.max(+when(day + ' 08:00'), Math.ceil((now + 9e5) / 6e5) * 6e5); t <= +when(day + ' 20:00'); t += 6e5) times.push(hm(new Date(t)));
      if (times.length) out.push({ day, label: `${d.getMonth() + 1}/${d.getDate()}（${WEEK[d.getDay()]}）`, en: d.toLocaleDateString('en-US', { weekday: 'short' }) + ` ${d.getMonth() + 1}/${d.getDate()}`, times });
    }
    return out;
  }
  const pickupIn = v => { const [d, t] = String(v ?? '').split(' '); if (!t) no(T('請選擇取餐時間')); return [0, 3e5].some(late => slots(Date.now() - late).find(s => s.day === d)?.times.includes(t)) ? v : no(T('這個取餐時間已經不能選了，請重新整理後再選一次')); };
  const pickupText = s => { const d = when(s), md = `${d.getMonth() + 1}/${d.getDate()}`; return en() ? `${d.toLocaleDateString('en-US', { weekday: 'short' })} ${md}, ${hm(d)}` : `${md}（${WEEK[d.getDay()]}）${hm(d)}`; };
  const person = o => o.surname === null ? '' : `${o.surname}（${o.sex === 'M' ? '男' : '女'}）末三碼 ${o.phone3}`;
  const seatCode = o => o.seat ? get('seats', o.seat).code : null, subtotal = o => add(o.lines, l => l.quantity * l.price), paid = o => add(D.payments.filter(p => p.order === o.id && p.status === 'paid'), p => p.amount);
  const off = (sum, c) => !c ? 0 : c.type === 'amount' ? Math.min(sum, c.value) : Math.round(sum * c.value / 100);
  const held = id => { const x = D.held.find(x => x.id === id); return x && { ...get('coupons', x.coupon), kind: x.coupon, id: x.id, member: x.member, expires: x.expires }; };
  const rule = c => (c.type === 'amount' ? T('折 %s', cash(c.value)) : T('折 %s', c.value + '%')) + (c.min > 0 ? T('，滿 %s', cash(c.min)) : '');
  const usable = m => D.held.filter(x => x.member === m && x.expires >= today() && !D.orders.some(o => o.coupon === x.id)).sort((a, b) => a.expires < b.expires ? -1 : 1).map(x => held(x.id));
  function recalc(o) { const s = subtotal(o), c = o.coupon && held(o.coupon); if (c && s < c.min) no(`未達「${c.name}」的最低消費 ${cash(c.min)}，請先取消用券`); o.total = s - off(s, c); }
  function create(seat, items, note, emp = null, pickup = null) {
    if (!items?.length) no(T('購物車是空的'));
    if (items.length > 50) no(T('一次最多 50 列餐點'));
    const lines = items.map(i => {
      const m = get('items', i.item_id), quantity = int(i.quantity, '數量', 1, 99);
      if (!m?.active) no(T('有餐點已下架，請重新整理菜單'));
      if (m.stock < quantity) no(T('「%s」只剩 %s 份', L(m, 'name'), m.stock));
      m.stock -= quantity;
      return { id: D.next.line++, item: m.id, quantity, price: emp && i.unit_price != null ? int(i.unit_price, '單價', 0, 99999) : m.price, custom: text(i.customization, '客製化內容', 100, false) };
    });
    const o = { id: D.next.order++, seat, member: null, emp, coupon: null, status: emp ? 'preparing' : 'pending', total: 0, note: text(note, '備註', 200, false), created: stamp(new Date()), pickup: seat ? null : pickup, surname: null, sex: null, phone3: null, mine: !emp, lines };
    recalc(o); D.orders.push(o); return o;
  }
  function advance(o, to, emp) {
    if (o?.status !== { preparing: 'pending', ready: 'preparing', completed: 'ready' }[to]) no('訂單狀態已被更新，請重新確認');
    if (to === 'completed' && paid(o) < o.total) no('還沒付清，不能完成訂單');
    o.status = to; o.emp ??= emp;
  }
  function cancel(o) {
    if (!live(o)) no('這張訂單已結束，不能取消');
    for (const p of D.payments) if (p.order === o.id) p.status = 'refunded';
    for (const l of o.lines) get('items', l.item).stock += l.quantity;
    o.status = 'cancelled'; o.coupon = null; recalc(o);
  }
  function pay(o, method, amount) {
    const m = get('methods', method); if (!m?.active) no('請選擇付款方式');
    const id = D.next.pay++; D.payments.push({ id, order: o.id, method: m.id, amount, status: 'paid', no: `${today().replace(/-/g, '')}-${String(id).padStart(6, '0')}`, at: stamp(new Date()) });
  }
  const openAt = seat => D.orders.filter(o => o.seat === seat && live(o));
  /** 顧客的點餐明細：整桌，或外帶的單張 */
  function bill() {
    let all, b; const code = GET.get('seat');
    if (code !== null) {
      const s = D.seats.find(s => s.code === code); if (!s) return null;
      all = D.orders.filter(o => o.seat === s.id && (o.mine || live(o))).reverse(); b = { seat: code, query: '?seat=' + encodeURIComponent(code), menu: '?seat=' + encodeURIComponent(code) };
    } else {
      const o = get('orders', GET.get('order')); if (!o?.mine || o.seat) return null;
      all = [o]; b = { seat: null, query: '?order=' + o.id, menu: '?mode=takeout' };
    }
    const now = all.filter(live), done = add(now, paid); return { ...b, live: now, past: all.filter(o => !live(o)), paid: done, left: add(now, o => o.total) - done };
  }
  const phoneIn = v => { v = String(v ?? '').replace(/[\s-]/g, ''); return /^09\d{8}$/.test(v) ? v : no(T('手機請輸入 09 開頭的 10 位數字')); };
  const nameIn = (v, empty, max) => {
    v = String(v ?? '').trim(); if (!v) no(empty); const bad = v.match(/[^\p{Script=Han}\p{Script=Latin} .'’-]/gu);
    if (bad) no(T('非合法字元：%s', [...new Set(bad)].join('　'))); return /^[\p{Script=Han}\p{Script=Latin}]/u.test(v) && [...v].length <= max ? v : no(T('姓名只能填中文或英文'));
  };
  const pwIn = (v, need = true) => !v && !need ? null : v.length >= 8 && v.length <= 72 ? scramble(v) : no(T('密碼要 8 到 72 個字元'));

  // ── 共用的畫面 ──
  const CUP = '<svg viewBox="0 0 32 32" aria-hidden="true"><path class="fill" d="M5 13h18v7a7 7 0 0 1-7 7h-4a7 7 0 0 1-7-7z"/><path d="M23 15h2.5a3.5 3.5 0 0 1 0 7H22.6M10 4.5c-2 2 2 3 0 5M17 4.5c-2 2 2 3 0 5"/></svg>';
  const strip = () => `<p class="demo-strip"><b>${en() ? 'Demo' : '範例'}</b><span>${en() ? 'Sample data, kept only in your browser' : '模擬資料，只存在你的瀏覽器'}</span><a href="${ROOT}index.html">${en() ? 'All pages' : '回範例首頁'}</a></p>`;
  const act = (what, label, fields = {}, cls = '', confirm = '') => `<form method="post"${confirm ? ` onsubmit="return confirm('${h(confirm)}')"` : ''}><input type="hidden" name="do" value="${what}">${Object.entries(fields).map(([k, v]) => `<input type="hidden" name="${k}" value="${h(v)}">`).join('')}<button class="btn ${cls}">${label}</button></form>`;
  const each = (list, fn, none = '') => list.length ? list.map(fn).join('') : none;
  const page = (title, cls, body) => { document.title = `${title}｜L & C Caffee 範例`; document.documentElement.lang = en() ? 'en' : 'zh-Hant'; document.body.className = cls; return strip() + body; };

  /** 畫出這一頁；pages 是 { 頁名: { view, post } } */
  function start(pages, api) {
    const p = pages[PAGE], go = fn => { try { return fn(); } catch (e) { if (e instanceof Redirect) { location.replace(e.url); return ''; } throw e; } };
    load();
    document.addEventListener('submit', e => {
      const f = e.target; if (e.defaultPrevented || f.getAttribute('method') !== 'post') return;
      e.preventDefault(); const d = new FormData(f), back = p.back?.() ?? location.pathname.split('/').pop() + location.search; let to = back;
      try { flash(run(() => p.post(d.get('do'), d)) ?? '已更新'); } catch (x) { if (x instanceof Redirect) to = x.url; else if (x instanceof UserError) flash(x.message, 'err'); else throw x; }
      location.href = to;
    });
    const real = window.fetch;
    window.fetch = async (url, o) => {
      if (!api?.[url]) return real(url, o);
      await new Promise(r => setTimeout(r, 120));
      try { const d = run(() => api[url](JSON.parse(o.body))); return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(d)) }; }
      catch (e) { if (!(e instanceof UserError)) console.error(e); return { ok: false, status: 422, json: async () => ({ error: e instanceof UserError ? e.message : '範例發生錯誤，請回範例首頁按「重設資料」' }) }; }
    };
    document.write(go(p.view));
    if (window.noStore) document.body.insertAdjacentHTML('afterbegin', '<p class="flash err">這個瀏覽器不允許儲存資料，範例的操作不會保留。請換一般視窗再開。</p>');
  }
  window.Demo = { get D() { return D; }, PAGE, ROOT, GET, no, redirect, h, cash, add, ymd, hm, today, when, int, text, scramble, get, flash, flashed, save, reset, en, T, L, options, STATUS, live, slots, pickupIn, pickupText, person, seatCode, subtotal, paid, off, held, rule, usable, recalc, create, advance, cancel, pay, openAt, bill, phoneIn, nameIn, pwIn, CUP, act, each, page, start };
}
