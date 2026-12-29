const $ = s => document.querySelector(s), pick = $('#pick'), cartDlg = $('#cart');
const tr = (s, ...a) => (LC.t[s] ?? s).replace(/\{(\d)\}/g, (_, i) => a[i - 1]);
const show = c => c.split('、').map(x => tr(x)).join(document.documentElement.lang === 'en' ? ', ' : '、'); // 送給廚房的客製化一律是中文，只有顯示時翻譯
let cart = [], cur = null, n = 1;
// 購物車暫存在這個分頁：切換語言或去看點餐紀錄再回來，都不會不見
const box = 'lc_cart_' + (LC.staff ? 'staff_' : '') + (LC.seat ?? 'takeout');
const save = () => { try { cart.length || $('#note').value ? sessionStorage.setItem(box, JSON.stringify({ cart, note: $('#note').value })) : sessionStorage.removeItem(box); } catch {} };
const load = () => { try {
  const d = JSON.parse(sessionStorage.getItem(box)); if (!d) return; $('#note').value = d.note;
  for (const c of d.cart) { // 名稱、價格、庫存以現在的菜單為準；已下架或售完的就拿掉
    const b = document.querySelector(`.add[data-id="${+c.item_id}"]`), left = b ? +b.dataset.stock - inCart(+c.item_id) : 0;
    if (left > 0) cart.push({ ...c, name: b.dataset.name, price: +b.dataset.price, quantity: Math.min(c.quantity, left) });
  }
} catch {} };
const inCart = id => cart.filter(c => c.item_id === id).reduce((a, c) => a + c.quantity, 0);
const setQty = v => { n = Math.max(1, Math.min(v, cur.stock - inCart(cur.id), 99)); pick.querySelector('output').textContent = n; };
document.querySelectorAll('.add').forEach(b => b.onclick = () => {
  cur = { id: +b.dataset.id, name: b.dataset.name, price: +b.dataset.price, stock: +b.dataset.stock };
  if (inCart(cur.id) >= cur.stock) { alert(tr('「%s」只剩 %s 份，都在購物車裡了', cur.name, cur.stock)); return; }
  pick.querySelector('form').reset();
  pick.querySelector('h2').textContent = cur.name;
  pick.querySelector('.drink').hidden = b.dataset.drink !== '1';
  setQty(1); pick.returnValue = ''; pick.showModal();
});
pick.querySelectorAll('[data-d]').forEach(b => b.onclick = () => setQty(n + +b.dataset.d));
pick.onclose = () => {
  if (pick.returnValue !== 'ok') return;
  const f = new FormData(pick.querySelector('form'));
  const c = [...(pick.querySelector('.drink').hidden ? [] : [f.get('ice'), f.get('sugar')]), f.get('extra').trim()].filter(Boolean).join('、');
  const same = cart.find(x => x.item_id === cur.id && x.customization === c);
  if (same) same.quantity += n; else cart.push({ item_id: cur.id, name: cur.name, price: cur.price, quantity: n, customization: c });
  draw();
};
function draw() {
  save();
  const count = cart.reduce((a, c) => a + c.quantity, 0), sum = cart.reduce((a, c) => a + c.quantity * c.price, 0);
  $('#cartbar').hidden = !count;
  $('#cartbar').textContent = document.documentElement.lang === 'en' ? `View cart (${count}) · $${sum.toLocaleString()}` : `查看購物車（${count}）　$${sum.toLocaleString()}`;
  $('#lines').replaceChildren(...cart.map((c, i) => {
    const d = document.createElement('div'); d.className = 'line';
    const t = document.createElement('div'); t.textContent = `${c.name} × ${c.quantity}`;
    const s = document.createElement('small'); s.textContent = show(c.customization); t.append(s);
    const p = document.createElement('b'); p.textContent = '$' + (c.quantity * c.price).toLocaleString();
    const x = document.createElement('button'); x.className = 'btn plain'; x.textContent = tr('移除'); x.onclick = () => { cart.splice(i, 1); draw(); if (!cart.length) cartDlg.close(); };
    d.append(t, p, x); return d;
  }));
}
$('#cartbar').onclick = () => { $('#err').hidden = true; cartDlg.showModal(); };
$('#close').onclick = () => cartDlg.close();
$('#send').onclick = async () => {
  const b = $('#send'), fail = m => { $('#err').textContent = m; $('#err').hidden = false; b.disabled = false; };
  b.disabled = true;
  try {
    const r = await fetch('submit.html', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ csrf: LC.csrf, key: LC.key, seat: LC.seat, staff: LC.staff, note: $('#note').value, items: cart, pickup: pday?.value ? pday.value + ' ' + ptime.value : null }) });
    const d = await r.json();
    if (r.ok) { cart = []; $('#note').value = ''; save(); d.stay ? location.reload() : location.href = d.url; } else fail(d.error);
  } catch { fail(tr('連線失敗，請再按一次送出')); }
};
// 外帶取餐時間：換日期時更新可選的時間
const pday = $('#pday'), ptime = $('#ptime');
if (pday) (pday.onchange = () => {
  const times = pday.selectedOptions[0]?.dataset.times?.split(',') ?? [];
  ptime.replaceChildren(...times.map(x => new Option(x, x))); ptime.disabled = !times.length;
})();
// 按視窗以外的空白處就關掉；從視窗裡面拖曳出去的不算
const outside = (d, e) => { const r = d.getBoundingClientRect(); return e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
for (const d of [pick, cartDlg]) { let out = false; d.addEventListener('pointerdown', e => out = outside(d, e)); d.addEventListener('click', e => { if (out && outside(d, e)) d.close(); }); }
const sent = $('#sent'); if (sent) { sent.showModal(); sent.onclick = () => sent.close(); }
$('#note').oninput = save;
load(); draw();
