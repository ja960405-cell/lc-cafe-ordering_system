// POS 與後台的範例頁共用：登入、頁首、單張訂單
{
  const X = Demo, { h, cash, get, no, redirect } = X, side = X.PAGE.split('/')[0], key = side === 'pos' ? 'emp' : 'admin';
  const me = () => { const e = X.D.me[key] && get('employees', X.D.me[key]); return e?.active && (side === 'pos' || e.manager) ? e : redirect('login.html'); };
  const bar = (place, right, brand) => `<header class="top bar">${brand ? `${X.CUP}<div><h1>L &amp; C Caffee</h1><p class="place" id="place">${h(place)}</p></div>` : `<div><h1 id="place">${place === '新的點餐' ? X.CUP + '<span class="sr">新的點餐</span>' : h(place)}</h1></div>`}${right}</header>`;
  const out = t => `<form method="post"><input type="hidden" name="do" value="logout"><button class="btn">${t}</button></form>`;
  const posPage = (title, place, now, body, cls = 'back') => X.page(title, 'pos ' + cls, bar(place, [['index', '點餐'], ['seats', '座位'], ['orders', '訂單']].filter(([k]) => k !== now).map(([k, t]) => `<a class="btn" href="${k}.html">${t}</a>`).join('') + `<p class="op">主機代號：A1<br>操作者：${h(me().name)}</p>${out('換人登入')}`) + X.flashed() + body);
  const adminPage = (title, now, body) => X.page(title + '｜後台', 'pos back admin', bar('店家後台', `<p class="op">${h(me().name)}</p>${out('登出')}`, true) + `<nav class="side" aria-label="後台功能">${[['index', '帳務'], ['menu', '菜單'], ['coupons', '優惠券'], ['members', '會員'], ['employees', '員工'], ['settings', '設定']].map(([k, t]) => `<a href="${k}.html"${k === now ? ' class="on" aria-current="page"' : ''}>${t}</a>`).join('')}</nav>` + X.flashed() + body);
  const login = {
    view() {
      const e = X.D.me[key] && get('employees', X.D.me[key]); if (e?.active && (side === 'pos' || e.manager)) redirect('index.html');
      const title = side === 'pos' ? 'POS 登入' : '後台登入', user = side === 'pos' ? 'staff1' : 'manager';
      return X.page(title, 'pos login', `${bar(side === 'pos' ? 'POS　主機 A1' : '店家後台', '', side !== 'pos')}<main class="narrow"><h2>${title}</h2>${X.flashed()}<p class="muted">範例帳號已經填好，直接按登入就可以。</p>
<form method="post"><label class="field">帳號<input name="username" required autocomplete="off" value="${user}"></label><label class="field">密碼<input name="password" type="password" required autocomplete="off" value="test1234"></label><button class="btn hot wide">登入</button></form></main>`);
    },
    post(_, d) {
      const e = X.D.employees.find(e => e.username === d.get('username') && e.active); if (!e || e.pw !== X.scramble(d.get('password'))) no('帳號或密碼錯誤');
      if (side !== 'pos' && !e.manager) no('後台只有管理者可以登入，點餐收款請用 POS'); X.D.me[key] = e.id; redirect('index.html');
    },
  };
  const kind = o => o.seat ? '內用　桌號 ' + h(X.seatCode(o)) : '外帶', short = o => o.seat ? '內用 ' + h(X.seatCode(o)) : '外帶';
  const orderView = o => {
    const s = X.subtotal(o), c = o.coupon && X.held(o.coupon), m = o.member && get('members', o.member), e = o.emp && get('employees', o.emp);
    return `<div class="split"><section class="card scroll"><h2>點餐明細</h2><table><tr><th>餐點</th><th class="num">數量</th><th class="num">單價</th><th class="num">小計</th></tr>${o.lines.map(l => `<tr><td>${h(get('items', l.item).name)}<small>${h(l.custom)}</small></td><td class="num">${l.quantity}</td><td class="num">${cash(l.price)}</td><td class="num">${cash(l.quantity * l.price)}</td></tr>`).join('')}
${s !== o.total ? `<tr><td colspan="3">合計</td><td class="num">${cash(s)}</td></tr><tr><td colspan="3">${h(c?.name ?? '折扣')}</td><td class="num">−${cash(s - o.total)}</td></tr>` : ''}<tr class="total"><td colspan="3">總額</td><td class="num">${cash(o.total)}</td></tr></table></section>
<div class="stack"><section class="card"><dl class="facts"><dt>類型</dt><dd>${kind(o)}</dd><dt>點餐時間</dt><dd>${o.created}</dd>${o.pickup ? `<dt>取餐時間</dt><dd>${h(X.pickupText(o.pickup))}</dd>` : ''}${o.surname !== null ? `<dt>取餐人</dt><dd>${h(X.person(o))}</dd>` : ''}<dt>會員</dt><dd>${m ? h(m.name + '　' + m.phone) : '非會員'}</dd><dt>點餐員工</dt><dd>${h(e?.name ?? '尚未接單')}</dd>${o.note ? `<dt>備註</dt><dd>${h(o.note)}</dd>` : ''}</dl></section>
<section class="card"><h2>付款</h2><table>${X.D.payments.filter(p => p.order === o.id).map(p => `<tr><td>${h(get('methods', p.method).name)}${p.status === 'refunded' ? '（已退款）' : ''}<small>${p.at}　序號 ${p.no}</small></td><td class="num">${cash(p.amount)}</td></tr>`).join('')}${o.status !== 'cancelled' ? `<tr class="total"><td>未收</td><td class="num">${cash(o.total - X.paid(o))}</td></tr>` : ''}</table></section></div></div>`;
  };
  /** 每一頁都先檢查登入；登出是共用的表單 */
  const guard = pages => Object.fromEntries(Object.entries(pages).map(([k, p]) => [`${side}/${k}`, { ...p, view: () => { me(); return p.view(); }, post(what, d) { if (what === 'logout') { X.D.me[key] = null; redirect('login.html'); } me(); return p.post(what, d); } }]).concat([[`${side}/login`, login]]));
  window.Staff = { me, posPage, adminPage, orderView, short, guard };
}
