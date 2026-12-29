// POS 的範例頁：點餐收銀、座位、訂單、單張訂單。收銀畫面的操作和正式系統用同一支 assets/pos.js
{
  const X = Demo, { h, cash, get, no, redirect, GET, STATUS } = X, { me, posPage, orderView, short, guard } = Staff;
  const NEXT = { pending: ['preparing', '接單'], preparing: ['ready', '製作完成'], ready: ['completed', '完成訂單'] };
  const reload = "<script>{let used=0;for(const e of ['pointerdown','keydown'])addEventListener(e,()=>used=Date.now());setInterval(()=>{if(Date.now()-used>14000)location.reload()},15000)}</script>";
  const coupons = list => list.map(c => ({ id: c.id, name: c.name, type: c.type, value: c.value, min: c.min, expires: c.expires })), who = m => m ? { id: m.id, name: m.name, phone: m.phone } : null;
  function posBill(list) {
    let member = null, coupon = null; const using = [];
    const orders = list.map(o => {
      const done = X.paid(o); member ??= o.member ? get('members', o.member) : null; if (!done && o.coupon) { coupon = o.coupon; using.push(X.held(o.coupon)); }
      return { id: o.id, status: STATUS[o.status], note: o.note, pickup: o.pickup ? X.pickupText(o.pickup) : '', person: X.person(o), subtotal: X.subtotal(o), total: o.total, paid: done, locked: done > 0,
        lines: o.lines.map(l => { const i = get('items', l.item); return { id: l.id, name: i.name, quantity: l.quantity, price: l.price, list: i.price, customization: l.custom }; }) };
    });
    return { orders, member: who(member), coupon, coupons: coupons([...using, ...(member ? X.usable(member.id) : [])]) };
  }
  const seatOf = code => X.D.seats.find(s => s.code === code && s.active);
  /** 送單或收款，任何一步不行就整筆不算（src/orders.php 的 pos_save） */
  function saveOrder(x, emp) {
    let seat = null;
    if (x.seat !== null) { seat = seatOf(x.seat)?.id ?? no('找不到這個桌號，或這一桌已停用'); if (x.orders.length && String(X.openAt(seat).map(o => o.id)) !== String(x.orders)) no('這一桌剛剛有新的點餐或變動，請再確認一次'); }
    const all = x.orders.map(id => { const o = get('orders', id); return o && X.live(o) ? o : no(`訂單 #${id} 已結束，請重新確認`); });
    if (x.items.length) all.push(X.create(seat, x.items, x.note, emp, x.pickup ? X.pickupIn(x.pickup) : null));
    if (!all.length) no('還沒有點餐');
    const edit = all.filter(o => X.paid(o) === 0); for (const o of edit) { o.member = x.member; o.coupon = null; X.recalc(o); }
    if (x.coupon !== null) {
      const c = X.held(x.coupon) ?? no('找不到這張優惠券'); let best = null, max = 0;
      for (const o of edit) { const s = X.subtotal(o), d = X.off(s, c); if (s >= c.min && d > max) { max = d; best = o; } }
      if (!best) no(`未達「${c.name}」的最低消費 ${cash(c.min)}（單張訂單計算）`);
      if (!X.usable(x.member).some(u => u.id === c.id)) no('這張券不屬於這位會員、已過期或已使用'); best.coupon = c.id; X.recalc(best);
    }
    const due = () => X.add(all, o => o.total - X.paid(o)); let left = due(); if (left !== x.expect) no(`金額剛剛有變動（現在是 ${cash(left)}），請再確認一次`);
    if (x.pay) {
      let rest = x.pay.amount; if (rest > left) no('收款金額超過應收的 ' + cash(left)); if (rest < 1 && left > 0) no('請輸入收款金額');
      for (const o of all) {
        if (o.status === 'pending') X.advance(o, 'preparing', emp);
        const a = Math.min(rest, o.total - X.paid(o)); if (a > 0) { X.pay(o, x.pay.method, a); rest -= a; }
        if (o.status === 'ready' && X.paid(o) >= o.total) X.advance(o, 'completed', emp);
      }
      left = due();
    }
    return { orders: all.map(o => o.id), left };
  }

  const till = {
    view() {
      const D = X.D; let seat = null, order = null, list = [];
      if (GET.has('seat')) { const s = seatOf(GET.get('seat')); if (!s) { X.flash('找不到這個桌號，或這一桌已停用', 'err'); redirect('seats.html'); } seat = s.code; list = X.openAt(s.id); }
      else if (GET.has('order')) { const o = get('orders', GET.get('order')); if (!o || !X.live(o)) { X.flash('找不到這張訂單，或訂單已結束', 'err'); redirect('orders.html'); } if (o.seat) redirect('index.html?seat=' + encodeURIComponent(X.seatCode(o))); order = o.id; list = [o]; }
      const items = D.items.filter(i => i.active), data = { csrf: '', seat, order, bill: posBill(list),
        cats: [...D.cats].sort((a, b) => a.sort - b.sort).filter(c => items.some(i => i.cat === c.id)).map(c => ({ id: c.id, name: c.name })),
        items: items.map(i => ({ id: i.id, cat: i.cat, name: i.name, price: i.price, stock: i.stock, drink: !!i.drink, img: i.img ? (i.img.startsWith('http') ? '' : '../') + i.img : '' })),
        seats: D.seats.filter(s => s.active).sort((a, b) => a.code < b.code ? -1 : 1).map(s => ({ code: s.code, capacity: s.capacity, busy: X.openAt(s.id).length > 0 })),
        methods: D.methods.filter(m => m.active).map(m => ({ id: m.id, name: m.name, cash: m.channel === 'cash' })), slots: X.slots() };
      const keys = [['member', '會員'], ['custom', '客製化'], ['qty', '數量'], ['coupon', '優惠券'], ['note', '備註'], ['price', '改價'], ['remove', '刪除'], ['clear', '清空'], ['send', '送單']];
      return posPage('點餐', seat ? '內用　桌號 ' + seat : order ? '外帶　訂單 #' + order : '新的點餐', 'index', `<main class="desk"><section class="left" aria-label="點餐總覽"><div class="info"><p>會員：<b id="who">未登入</b></p><p>交易時間：<b id="clock"></b></p></div><div class="bill" id="bill"></div><div class="sums" id="sums" aria-live="polite"></div>
<div class="keys" id="keys">${keys.map(([k, t]) => `<button type="button" data-key="${k}">${t}</button>`).join('')}</div></section>
<section class="right"><div class="tabs" id="tabs"></div><div class="pane" id="pane"></div><p id="err" class="flash err" role="alert" hidden></p><div class="foot2"><div class="pad"><p class="show"><span id="label"></span><output id="show"></output></p><div class="nums" id="nums">${['7', '8', '9', '⌫', '4', '5', '6', '清除', '1', '2', '3', '00', '0', '確認'].map(n => `<button type="button" data-n="${n}"${n === '確認' ? ' class="ok"' : ''}>${n === '⌫' ? '退格' : n}</button>`).join('')}</div></div><button type="button" class="go" id="go">結帳</button></div></section></main>
<script>window.POS = ${JSON.stringify(data).replace(/</g, '\\u003c')};</script><script src="../assets/pos.js"></script>`, 'till');
    },
  };

  const seats = {
    view() {
      const rows = [...X.D.seats].sort((a, b) => a.code < b.code ? -1 : 1).map(s => ({ ...s, open: X.openAt(s.id) })), on = rows.filter(s => s.active), busy = on.filter(s => s.open.length).length;
      return posPage('座位', '座位', 'seats', `<main><div class="title"><h2>座位狀況</h2><p>空桌 <b>${on.length - busy}</b>　用餐中 <b>${busy}</b></p></div><div class="tables">${rows.map(s => {
        const due = X.add(s.open, o => o.total - X.paid(o));
        return s.active ? `<a class="table${s.open.length ? ' busy' : ''}" href="index.html?seat=${encodeURIComponent(s.code)}"><b>${h(s.code)}</b><span>${s.open.length ? '用餐中' : '空桌'}</span><small>${s.open.length ? `${s.open[0].created.slice(11)} 開始　${due > 0 ? '未收 ' + cash(due) : '已付清'}` : s.capacity + ' 人座'}</small></a>` : `<div class="table shut"><b>${h(s.code)}</b><span>停用</span></div>`;
      }).join('')}</div></main>${reload}`);
    },
  };

  const orders = {
    view() {
      const at = o => o.pickup ?? o.created, card = o => {
        const left = o.total - X.paid(o), [to, label] = NEXT[o.status], d = X.when(o.created);
        return `<article class="card"><div class="row"><h3><a href="order.html?id=${o.id}">#${o.id}</a>　${short(o)}</h3><small>${d.getMonth() + 1}/${d.getDate()} ${X.hm(d)}</small></div>${o.pickup ? `<p><b>取餐 ${h(X.pickupText(o.pickup))}</b></p>` : ''}${o.surname !== null ? `<p>${h(X.person(o))}</p>` : ''}
<ul>${o.lines.map(l => `<li>${h(get('items', l.item).name)} × ${l.quantity}<small>${h(l.custom)}</small></li>`).join('')}</ul>${o.note ? `<p>備註：${h(o.note)}</p>` : ''}<p>${left > 0 ? `<span class="unpaid">未收 ${cash(left)}</span>` : '已付清 ' + cash(o.total)}</p>
<div class="acts">${o.status !== 'ready' || left <= 0 ? X.act(to, label, { id: o.id }) : ''}${left > 0 ? `<a class="btn plain" href="index.html?${o.seat ? 'seat=' + encodeURIComponent(X.seatCode(o)) : 'order=' + o.id}">結帳</a>` : ''}</div></article>`;
      };
      return posPage('訂單', '訂單', 'orders', `<main><div class="board">${Object.keys(NEXT).map(st => { const list = X.D.orders.filter(o => o.status === st).sort((a, b) => at(a) < at(b) ? -1 : at(a) > at(b) ? 1 : a.id - b.id); return `<section${list.length ? '' : ' class="none"'}><h2>${STATUS[st]}　${list.length}</h2>${X.each(list, card, '<p class="muted">目前沒有訂單</p>')}</section>`; }).join('')}</div></main>${reload}`);
    },
    post(to, d) { const o = get('orders', d.get('id')); X.advance(o, to, me().id); return `訂單 #${o.id}：${STATUS[to]}`; },
  };

  const order = {
    view() {
      const o = get('orders', GET.get('id')); if (!o) return posPage('找不到訂單', '訂單', 'order', '<main><p>找不到這張訂單。</p></main>');
      const paid = X.paid(o), left = o.total - paid, open = X.live(o), n = NEXT[o.status];
      return posPage('訂單 #' + o.id, '訂單', 'order', `<main><div class="title"><h2>訂單 #${o.id}　<span class="status s-${o.status}">${STATUS[o.status]}</span></h2><div class="acts">${n && (n[0] !== 'completed' || left <= 0) ? X.act(...n) : ''}${open && left > 0 ? `<a class="btn hot" href="index.html?${o.seat ? 'seat=' + encodeURIComponent(X.seatCode(o)) : 'order=' + o.id}">結帳</a>` : ''}
${open ? X.act('cancel', paid > 0 ? '取消並退款' : '取消訂單', {}, 'danger', paid > 0 ? `這張訂單已收款。確定取消，並把已收的 ${cash(paid)} 標成已退款？` : '確定取消這張訂單？') : ''}</div></div>${orderView(o)}</main>`);
    },
    post(what) { const o = get('orders', GET.get('id')); if (what === 'cancel') { X.cancel(o); return '訂單已取消，庫存和優惠券已退回；已收的款項標為已退款'; } X.advance(o, what, me().id); return '狀態已更新'; },
  };

  X.start(guard({ index: till, seats, orders, order }), {
    'api.html'(b) {
      const now = () => b.seat != null ? posBill(X.openAt(seatOf(b.seat)?.id ?? no('找不到這個桌號'))) : posBill(b.order ? [get('orders', b.order)] : []);
      if (b.do === 'load') return now();
      if (b.do === 'member') { const m = X.D.members.find(m => m.phone === b.phone); return m ? { member: who(m), coupons: coupons(X.usable(m.id)) } : { member: null }; }
      if (b.do === 'price') { const o = X.D.orders.find(o => o.lines.some(l => l.id === b.line)) ?? no('找不到這列餐點'); if (!X.live(o)) no('這張訂單已結束，不能修改'); if (X.paid(o)) no('這張訂單已開始付款，不能再修改金額或會員'); o.lines.find(l => l.id === b.line).price = X.int(b.price, '單價', 0, 99999); X.recalc(o); return now(); }
      if (b.do === 'save') return saveOrder(b, me().id);
      no('不支援的操作');
    },
  });
}
