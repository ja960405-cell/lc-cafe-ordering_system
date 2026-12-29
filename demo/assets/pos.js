// 收銀畫面。狀態都放在 S，每次操作後呼叫 draw() 重畫；金額以伺服器再算一次為準
const $ = s => document.querySelector(s), money = n => '$' + n.toLocaleString();
/** 建立元素：el('p.big', '文字', 子元素…)，文字一律當純文字，不會被當成 HTML */
const el = (sel, ...kids) => { const [t, ...c] = sel.split('.'), e = document.createElement(t || 'div'); if (c.length) e.className = c.join(' '); e.append(...kids.filter(k => k != null)); return e; };
const btn = (sel, text, fn, off = false) => { const b = el('button' + sel, ...[text].flat()); b.type = 'button'; b.onclick = fn; b.disabled = off; return b; };
const ICE = ['正常冰', '少冰', '去冰', '熱'], SUGAR = ['無糖', '微糖', '半糖', '全糖'];
const newKey = () => [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, '0')).join('');
const fresh = () => ({ cart: [], note: '', pane: 'menu', cat: POS.cats[0]?.id, pick: null, entry: null, buf: '', way: null, table: null, day: '', time: '', method: POS.methods[0]?.id, amount: null, cash: null, done: null, missing: null, busy: false, key: newKey() });
let S = { ...fresh(), ...POS.bill };

// ── 金額 ──
const sub = () => S.cart.reduce((a, c) => a + c.quantity * c.price, 0);
const off = (n, c) => c.type === 'amount' ? Math.min(n, c.value) : Math.round(n * c.value / 100);
const coupon = () => S.coupons.find(c => c.id === S.coupon);
/** 一張券只能用在一張訂單：從還沒付款的訂單裡選折最多的 */
const best = c => Math.max(0, ...[...S.orders.filter(o => !o.locked).map(o => o.subtotal), ...(S.cart.length ? [sub()] : [])].filter(n => n >= c.min).map(n => off(n, c)));
function sums() {
  const all = S.orders.reduce((a, o) => a + o.subtotal, 0) + sub(), c = coupon();
  const cut = (c ? best(c) : 0) + S.orders.filter(o => o.locked).reduce((a, o) => a + o.subtotal - o.total, 0);
  const paid = S.orders.reduce((a, o) => a + o.paid, 0);
  return { all, cut, paid, due: all - cut - paid };
}
const inCart = id => S.cart.filter(c => c.item_id === id).reduce((a, c) => a + c.quantity, 0);
const line = () => S.pick?.kind === 'new' ? S.cart[S.pick.at] : null;
const sent = () => S.pick?.kind === 'sent' ? S.orders.flatMap(o => o.lines.map(l => ({ ...l, order: o }))).find(l => l.id === S.pick.at) : null;
const open = () => S.cart.length > 0 || S.orders.some(o => !o.locked); // 還有可以改會員、優惠券的訂單
const fixed = () => POS.seat !== null || POS.order !== null; // 已經知道是哪一桌或哪張外帶單
const cash = () => POS.methods.find(m => m.id === S.method)?.cash;

// ── 暫存：去看座位或訂單再回來，還沒送出的餐點不會不見 ──
const box = 'lc_pos_' + (POS.seat ?? POS.order ?? 'new');
const store = () => { try { S.cart.length || S.note ? sessionStorage.setItem(box, JSON.stringify({ cart: S.cart, note: S.note, member: S.member, coupons: S.coupons, coupon: S.coupon })) : sessionStorage.removeItem(box); } catch {} };
try {
  const d = JSON.parse(sessionStorage.getItem(box));
  if (d) {
    for (const c of d.cart) { const i = POS.items.find(i => i.id === c.item_id), left = i ? i.stock - inCart(i.id) : 0; if (left > 0) S.cart.push({ ...c, name: i.name, list: i.price, quantity: Math.min(c.quantity, left) }); }
    S.note = d.note; if (d.member && open()) { S.member = d.member; S.coupons = d.coupons; S.coupon = d.coupon; }
  }
} catch {}

const fail = m => { $('#err').textContent = m; $('#err').hidden = !m; };
async function api(body) {
  let r, d;
  try { r = await fetch('api.html', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ csrf: POS.csrf, seat: POS.seat, order: POS.order, ...body }) }); d = await r.json(); }
  catch { throw new Error('連線失敗，請再按一次'); }
  if (r.status === 401) location.href = 'login.html';
  if (!r.ok) throw new Error(d.error);
  return d;
}
/** 執行一個會連線的動作；進行中不能重複按 */
async function run(fn) { if (S.busy) return; S.busy = true; fail(''); draw(); try { await fn(); } catch (e) { fail(e.message); } S.busy = false; draw(); }

// ── 鍵盤：entry 是目前要輸入的欄位 ──
const ENTRY = {
  qty: { label: () => `數量　${line().name}`, max: 2, ok: v => { const c = line(), i = POS.items.find(i => i.id === c.item_id), left = i.stock - inCart(i.id) + c.quantity; if (v < 1) return '數量至少 1 份'; if (v > left) return `「${c.name}」只剩 ${left} 份`; c.quantity = v; } },
  price: { label: () => `單價　${(line() ?? sent()).name}`, max: 5, ok: v => { const c = line(); if (c) { c.price = v; return; } const id = sent().id; run(async () => take(await api({ do: 'price', line: id, price: v }))); } },
  phone: { label: () => '會員手機', max: 10, text: true, ok: v => { if (!/^09\d{8}$/.test(v)) return '手機請輸入 09 開頭的 10 位數字'; run(async () => { const d = await api({ do: 'member', phone: v }); S.buf = ''; if (d.member) { S.entry = null; signIn(d); S.pane = 'coupon'; } else S.missing = v; }); } },
  cash: { label: () => '實收現金', max: 7, ok: v => { S.cash = v; } },
  amount: { label: () => '這次收款', max: 7, ok: v => { const due = sums().due; if (v < 1 || v > due) return `這次收款要在 $1 到 ${money(due)} 之間`; S.amount = v; } },
};
const tel = v => v.replace(/^(\d{4})(\d{0,3})(\d{0,3}).*/, (_, a, b, c) => [a, b, c].filter(Boolean).join('-'));
const signIn = d => { S.member = d.member; S.coupons = d.coupons; S.coupon = null; S.missing = null; };
const ask = k => { S.entry = k; S.buf = ''; S.missing = null; fail(''); };
function type(n) {
  if (S.busy || S.pane === 'done') return;
  // 剛點的餐點直接按數字，就是改數量
  if (!S.entry) { if (line() && S.pane === 'menu' && /\d/.test(n)) ask('qty'); else return; }
  const e = ENTRY[S.entry];
  if (n === '確認') {
    if (S.buf === '') return;
    const k = S.entry, m = e.ok(e.text ? S.buf : +S.buf);
    if (m) { S.buf = ''; fail(m); } else { fail(''); if (S.entry === k) { S.entry = k === 'phone' ? k : null; S.buf = ''; } }
  } else if (n === '⌫') S.buf = S.buf.slice(0, -1);
  else if (n === '清除') S.buf = '';
  else if ((S.buf + n).length <= e.max) S.buf += n;
  draw();
}
/** 換到別的畫面前，先把同樣的餐點合併 */
function go(pane, entry = null) {
  const keep = line();
  S.cart = S.cart.reduce((a, c) => { const x = a.find(x => x.item_id === c.item_id && x.price === c.price && x.customization === c.customization); if (x) x.quantity += c.quantity; else a.push(c); return a; }, []);
  if (keep) { const at = S.cart.findIndex(x => x.item_id === keep.item_id && x.price === keep.price && x.customization === keep.customization); S.pick = at < 0 ? null : { kind: 'new', at }; }
  S.pane = pane; fail(''); ask(entry); draw();
}
const take = bill => { Object.assign(S, bill); if (S.pick?.kind === 'sent' && !sent()) S.pick = null; };

// ── 左下功能鍵 ──
const KEYS = {
  member: () => go('member', S.member ? null : 'phone'), custom: () => go('custom'), qty: () => { go('menu', 'qty'); },
  coupon: () => go('coupon'), note: () => go('note'), price: () => { go('menu', 'price'); },
  remove: () => { S.cart.splice(S.pick.at, 1); S.pick = S.cart.length ? { kind: 'new', at: S.cart.length - 1 } : null; if (!open()) S.coupon = null; go('menu'); },
  clear: () => { S.cart = []; S.note = ''; S.pick = null; if (!S.orders.length) { S.member = null; S.coupons = []; S.coupon = null; } go('menu'); },
  send: () => fixed() ? save(false) : go('send'),
};
const usable = k => ({ member: open() || !S.orders.length, custom: !!line(), qty: !!line(), coupon: !!S.member && open(), note: S.cart.length > 0, price: !!line() || (!!sent() && !sent().order.locked), remove: !!line(), clear: S.cart.length > 0, send: S.cart.length > 0 })[k] && !S.busy && S.pane !== 'done';

function add(i) {
  if (inCart(i.id) >= i.stock) return fail(`「${i.name}」只剩 ${i.stock} 份，都在總覽裡了`), draw();
  const custom = i.drink ? `${ICE[0]}、${SUGAR[0]}` : '', same = S.cart.findIndex(c => c.item_id === i.id && c.customization === custom && c.price === i.price);
  if (same >= 0 && !i.drink) { S.cart[same].quantity++; S.pick = { kind: 'new', at: same }; }
  else { S.cart.push({ item_id: i.id, name: i.name, price: i.price, list: i.price, quantity: 1, customization: custom }); S.pick = { kind: 'new', at: S.cart.length - 1 }; }
  if (i.drink) { S.pane = 'custom'; ask(null); fail(''); draw(); } else { ask(null); fail(''); draw(); }
}
/** 送單（pay = false）或收款（pay = true） */
function save(pay) {
  const s = sums(), amount = Math.min(S.amount ?? s.due, s.due), given = S.cash;
  if (!fixed() && !S.way) return fail('請選擇內用或外帶');
  if (!fixed() && S.way === 'here' && !S.table) return fail('請選擇桌號');
  if (pay && cash() && given !== null && given < amount) return fail(`實收現金還差 ${money(amount - given)}`);
  run(async () => {
    const old = S.orders.map(o => o.id);
    let r;
    try {
      r = await api({ do: 'save', key: S.key, seat: POS.seat ?? (S.way === 'here' ? S.table : null), orders: old, note: S.note, member: S.member?.id ?? null, coupon: S.coupon, expect: s.due,
        items: S.cart.map(c => ({ item_id: c.item_id, quantity: c.quantity, customization: c.customization, unit_price: c.price })),
        pickup: !fixed() && S.way === 'togo' && S.day ? `${S.day} ${S.time}` : null, pay: pay ? { method: S.method, amount } : null });
    } catch (e) { S.key = newKey(); if (fixed()) try { take(await api({ do: 'load' })); } catch {} throw e; }
    S.cart = []; S.note = ''; store();
    S.done = { pay, amount, left: r.left, orders: r.orders, fresh: r.orders.filter(i => !old.includes(i)), change: pay && cash() && given !== null ? given - amount : 0 };
    S.pane = 'done'; S.pick = null; S.entry = null;
  });
}

// ── 右邊的內容 ──
const head = (t, back = '回菜單') => el('.head', el('h2', t), btn('.btn.plain', back, () => go('menu')));
const choices = (list, on, pick) => el('.opts', ...list.map(([v, t, small, dis]) => { const b = btn('.opt', [t, small ? el('small', small) : null].filter(Boolean), () => { pick(v); draw(); }, dis); b.setAttribute('aria-pressed', v === on); return b; }));
const PANE = {
  menu: () => [el('.items', ...POS.items.filter(i => i.cat === S.cat).map(i => {
    const left = i.stock - inCart(i.id), img = i.img ? el('img') : null; if (img) { img.src = i.img; img.alt = ''; }
    return btn('.dish', [img, el('span', el('b', i.name), el('span', money(i.price)), i.stock < 1 ? el('small', '售完') : left <= 5 ? el('small', `剩 ${left} 份`) : null)].filter(Boolean), () => add(i), i.stock < 1);
  }))],
  custom: () => {
    const c = line(); if (!c) return PANE.menu();
    const drink = POS.items.find(i => i.id === c.item_id)?.drink, parts = c.customization.split('、').filter(Boolean);
    const ice = drink ? parts[0] : null, sugar = drink ? parts[1] : null, extra = parts.slice(drink ? 2 : 0).join('、');
    const set = (a, b, x) => { c.customization = [...(drink ? [a, b] : []), x].filter(Boolean).join('、'); };
    const t = el('input'); t.id = 'extra'; t.maxLength = 60; t.placeholder = '例：不要醬'; t.value = extra; t.oninput = () => { set(ice, sugar, t.value.trim()); drawBill(); store(); };
    return [el('.head', el('h2', `客製化　${c.name}`), btn('.btn', '完成', () => go('menu'))),
      ...(drink ? [el('p.cap', '溫度'), choices(ICE.map(x => [x, x]), ice, v => set(v, sugar, extra)), el('p.cap', '甜度'), choices(SUGAR.map(x => [x, x]), sugar, v => set(ice, v, extra))] : []),
      el('label.field', '其他需求', t)];
  },
  member: () => S.member
    ? [head('會員'), el('p.big', S.member.name), el('p', S.member.phone), el('p.muted', S.coupons.length ? `有 ${S.coupons.length} 張可用的優惠券` : '目前沒有可用的優惠券'), el('.acts', btn('.btn.plain', '移除會員', () => { S.member = null; S.coupons = []; S.coupon = null; go('member', 'phone'); }))]
    : !S.buf && S.missing
      ? [head('會員'), el('p.big.tel', tel(S.missing)), el('p.nomember', '未加入會員')]
      : [head('會員'), el('p.big.tel', S.buf ? tel(S.buf) : '請客人報手機號碼'), el('p.muted', '用下面的數字鍵輸入，再按確認。')],
  coupon: () => [head('優惠券'), S.member && el('p', `${S.member.name}　${S.member.phone}`),
    S.coupons.length ? el('.ways2', ...[null, ...S.coupons].map(c => {
      const cut = c && best(c), b = btn('.opt', c ? [c.name, el('small', cut ? `折 ${money(cut)}，${c.expires} 到期` : `單張訂單要滿 ${money(c.min)}`)] : ['不使用'], () => { S.coupon = c?.id ?? null; draw(); }, !!c && !cut);
      b.setAttribute('aria-pressed', S.coupon === (c?.id ?? null)); return b;
    })) : el('p.muted', '這位會員目前沒有可用的優惠券')],
  note: () => { const t = el('textarea'); t.id = 'note'; t.maxLength = 200; t.rows = 3; t.value = S.note; t.oninput = () => { S.note = t.value; drawBill(); store(); }; return [el('.head', el('h2', '整單備註'), btn('.btn', '完成', () => go('menu'))), t]; },
  send: () => [head('送單，稍後再結帳'), ...where()],
  pay: () => {
    const s = sums(), live = (k, v) => S.entry === k && S.buf ? +S.buf : v; // 還在打的數字也先算給店員看
    const amount = Math.min(live('amount', S.amount) ?? s.due, s.due), given = live('cash', S.cash), cut = given === null ? null : given - amount;
    const field = (k, t, v) => { const b = btn('.num2', [el('small', t), el('b', v)], () => { ask(k); draw(); }); b.setAttribute('aria-pressed', S.entry === k); return b; };
    return [head('結帳'), ...(fixed() ? [] : where()),
      el('p.cap', '付款方式'), choices(POS.methods.map(m => [m.id, m.name]), S.method, v => { S.method = v; S.cash = null; ask(cash() ? 'cash' : null); }),
      s.due > 0 ? el('.nums2', field('amount', amount < s.due ? `這次收款（共 ${money(s.due)}）` : '這次收款', money(amount)), cash() ? field('cash', '實收現金', given === null ? '剛好' : money(given)) : null,
        cash() ? el('.num2.out', el('small', cut < 0 ? '還差' : '找零'), el('b', money(Math.abs(cut ?? 0)))) : null) : el('p.muted', '這次不用收錢，按確認就會送出。')];
  },
  done: () => {
    const d = S.done, svg = '<svg class="tick" viewBox="0 0 132 132" aria-hidden="true"><circle cx="66" cy="66" r="60"/><path d="M38 68l19 19 38-42"/></svg>', box = el('.over'); box.innerHTML = svg;
    box.append(el('h2', d.pay ? (d.left ? `已收 ${money(d.amount)}` : '已收款') : '已送單'), ...(d.change ? [el('p.notice', `找零 ${money(d.change)}`)] : []),
      el('p', d.fresh.length ? `新訂單 #${d.fresh.join('、#')}，已送到廚房` : ''), ...(d.left ? [el('p', `還有 ${money(d.left)} 未收`)] : []));
    return [box];
  },
};
/** 內用或外帶、桌號或取餐時間 */
function where() {
  const day = el('select'), time = el('select'); day.id = 'day'; time.id = 'time'; day.ariaLabel = '取餐日期'; time.ariaLabel = '取餐時間';
  day.append(new Option('現場等候', ''), ...POS.slots.map(d => new Option(d.label, d.day))); day.value = S.day;
  const times = POS.slots.find(d => d.day === S.day)?.times ?? []; time.append(...times.map(t => new Option(t, t))); time.value = S.time; time.hidden = !times.length;
  day.onchange = () => { S.day = day.value; S.time = POS.slots.find(d => d.day === S.day)?.times[0] ?? ''; draw(); }; time.onchange = () => { S.time = time.value; };
  return [choices([['here', '內用'], ['togo', '外帶']], S.way, v => { S.way = v; fail(''); }),
    S.way === 'here' ? choices(POS.seats.map(s => [s.code, s.code, s.busy ? '用餐中' : `${s.capacity} 人`]), S.table, v => { S.table = v; fail(''); }) : null,
    S.way === 'togo' ? el('.acts.when', el('span.cap', '取餐時間'), day, time) : null].filter(Boolean);
}

// ── 畫面 ──
function row(l, on, pick, note) {
  const b = btn('.li', [el('span.n', l.name, l.customization ? el('small', l.customization) : null, l.price !== l.list ? el('small', `原價 ${money(l.list)}`) : null), el('span', `×${l.quantity}`), el('b', money(l.quantity * l.price))], () => { S.pick = pick; ask(null); if (!['pay', 'send'].includes(S.pane)) S.pane = 'menu'; draw(); }, S.pane === 'done');
  b.setAttribute('aria-pressed', on); return b;
}
function drawBill() {
  const is = (k, at) => S.pick?.kind === k && S.pick.at === at;
  $('#bill').replaceChildren(
    ...S.orders.flatMap(o => [el('p.cap', `#${o.id}　${o.status}${o.pickup ? '　取餐 ' + o.pickup : ''}${o.person ? '　' + o.person : ''}`), ...o.lines.map(l => row(l, is('sent', l.id), { kind: 'sent', at: l.id })), ...(o.note ? [el('p.memo', '備註：' + o.note)] : [])]),
    ...(S.orders.length && S.cart.length ? [el('p.cap', '這次加點')] : []),
    ...S.cart.map((c, i) => row(c, is('new', i), { kind: 'new', at: i })), ...(S.note ? [el('p.memo', '備註：' + S.note)] : []),
    ...(!S.orders.length && !S.cart.length ? [el('p.empty', S.pane === 'done' ? '' : '點右邊的餐點，就會列在這裡')] : []));
}
function draw() {
  const s = sums(), done = S.pane === 'done', paying = S.pane === 'pay', c = coupon();
  if (!done) store();
  $('#who').textContent = S.member?.name ?? '未登入';
  drawBill();
  $('#sums').replaceChildren(...(done ? [] : [...(s.cut || s.paid ? [el('p', '合計', el('span', money(s.all)))] : []), ...(s.cut ? [el('p', c ? c.name : '折扣', el('span', '−' + money(s.cut)))] : []), ...(s.paid ? [el('p', '已收', el('span', '−' + money(s.paid)))] : []), el('p.due', '應收', el('b', money(s.due)))]));
  document.querySelectorAll('#keys button').forEach(b => { b.disabled = !usable(b.dataset.key); b.setAttribute('aria-pressed', b.dataset.key === S.entry || b.dataset.key === S.pane); });
  $('#tabs').replaceChildren(...POS.cats.map(x => { const b = btn('', x.name, () => { S.cat = x.id; go('menu'); }, done); if (S.pane === 'menu' && x.id === S.cat) { b.className = 'on'; b.setAttribute('aria-pressed', true); } return b; }));
  const at = document.activeElement?.id; $('#pane').replaceChildren(...PANE[S.pane]().filter(Boolean)); if (['day', 'time'].includes(at)) document.getElementById(at)?.focus();
  $('#label').textContent = S.entry ? ENTRY[S.entry].label() : line() && S.pane === 'menu' ? `數量　${line().name}` : '';
  $('#show').textContent = S.entry ? S.buf : line() && S.pane === 'menu' ? line().quantity : '';
  const pad = S.entry || (line() && S.pane === 'menu'); document.querySelectorAll('#nums button').forEach(b => { b.disabled = !pad || S.busy; });
  const g = $('#go'); g.textContent = S.busy ? '處理中' : done ? (S.done.pay && S.done.left ? '繼續收款' : '下一位') : paying ? '確認收款' : S.pane === 'send' ? '確認送單' : '結帳';
  g.disabled = S.busy || (!done && !S.cart.length && !S.orders.length);
}
$('#go').onclick = () => {
  if (S.pane === 'done') { location.href = S.done.left && S.done.pay ? (POS.seat ? '?seat=' + encodeURIComponent(POS.seat) : S.way === 'here' ? '?seat=' + encodeURIComponent(S.table) : '?order=' + S.done.orders.at(-1)) : 'index.html'; return; }
  if (S.entry && S.buf) { const k = S.entry; type('確認'); if (S.entry === k && S.buf === '' && !$('#err').hidden) return; } // 數字打完直接按結帳也可以
  if (S.pane === 'pay') save(true); else if (S.pane === 'send') save(false); else { S.amount = S.cash = null; go('pay', cash() && sums().due > 0 ? 'cash' : null); }
};
$('#keys').onclick = e => { const k = e.target.closest('button')?.dataset.key; if (k && usable(k)) KEYS[k](); };
$('#nums').onclick = e => { const n = e.target.closest('button')?.dataset.n; if (n) type(n); };
addEventListener('keydown', e => { // 實體鍵盤也能打數字
  if (e.ctrlKey || e.altKey || e.metaKey || e.target.matches?.('input,textarea,select')) return;
  const n = /^\d$/.test(e.key) ? e.key : { Backspace: '⌫', Escape: '清除', Enter: S.entry && S.buf ? '確認' : '' }[e.key];
  if (n) { e.preventDefault(); type(n); }
});
const tick = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); $('#clock').textContent = `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
tick(); setInterval(tick, 10000); draw();
