// 顧客端的範例頁：點餐、點餐明細、訂單、結帳、網頁菜單、會員、聯絡方式
{
  const X = Demo, { GET, h, cash, each, T, L, get, no, redirect } = X, ADDRESS = '範例市咖啡路 1 號', PHONE = '(00) 0000-0000';
  if (GET.get('lang')) { // 切換語言後轉回同一頁
    const to = GET.get('lang') === 'en' ? 'en' : 'zh'; GET.delete('lang'); window.setLang = to;
  }
  const lang = () => { const q = new URLSearchParams(GET), to = X.en() ? 'zh' : 'en'; q.set('lang', to); return `<a class="lang" id="lang" href="?${h(q)}" aria-label="${to === 'en' ? 'Switch to English' : '切換成中文'}">${to === 'en' ? 'EN' : '中'}</a>`; };
  const top = (place, right = '', end = '') => `<header class="top bar">${X.CUP}<div><h1>L &amp; C Caffee</h1><p class="place">${h(place)}</p></div>${right}${lang()}${end}</header>`;
  const contact = c => `<address class="${c}"><span>${h(T(ADDRESS))}</span> <span>${T('電話')} ${PHONE}</span></address>`;
  const webTop = (place, now) => top(place, now === 'contact' ? '' : contact('contact'), `<details class="nav" id="nav"><summary aria-label="${T('選單')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18M3 12h18M3 19h18"/></svg></summary><nav>${[['member', '會員'], ['menu', '菜單'], ['contact', '聯絡方式']].map(([u, t]) => `<a href="${u}.html"${u === now ? ' aria-current="page"' : ''}>${T(t)}</a>`).join('')}</nav></details><script src="assets/nav.js"></script>`);
  const hint = f => `<p class="oops" role="alert" data-hint="${f}" data-text="${h(T('非合法字元：%s', ''))}" data-space="${h(T('空格'))}"></p>`;
  const sum = b => `${b.seat !== null ? T('整桌合計') : T('合計')} <b>${cash(b.left)}</b>`;

  function menu() {
    const D = X.D, code = GET.get('seat') || '', seat = D.seats.find(s => s.code === code && s.active), takeout = !code && GET.get('mode') === 'takeout', can = !!seat || takeout;
    const cats = [...D.cats].sort((a, b) => a.sort - b.sort).map(c => ({ ...c, items: D.items.filter(i => i.active && i.cat === c.id) })).filter(c => c.items.length);
    const sent = seat && D.me.sent === code; if (sent) { D.me.sent = null; X.save(); }
    const alg = i => i.checked ? i.allergens.map(a => L(get('allergens', a), 'name')).join(X.en() ? ', ' : '、') || T('無') : T('請洽店員');
    const radios = (name, list) => list.map((o, k) => `<label><input type="radio" name="${name}" value="${o}"${k ? '' : ' checked'}>${T(o)}</label>`).join('');
    const words = ['移除', '「%s」只剩 %s 份，都在購物車裡了', '連線失敗，請再按一次送出', '正常冰', '少冰', '去冰', '熱', '無糖', '微糖', '半糖', '全糖'];
    const LC = { csrf: '', key: '', seat: seat?.code ?? null, staff: false, t: Object.fromEntries(words.map(w => [w, T(w, '{1}', '{2}')])) };
    return X.page(T('菜單'), can ? 'menu ordering' : 'menu browse', `
${can ? top(seat ? T('內用　桌號 %s', code) : T('外帶'), seat ? `<a class="btn" href="detail.html?seat=${encodeURIComponent(code)}">${T('點餐明細')}</a>` : '') : webTop(T('菜單'), 'menu') + contact('contact below')}
${code && !seat ? `<p class="flash err">${h(T('找不到桌號「%s」，請重新掃描桌上的 QR code。', code))}</p>` : ''}
<div class="shop"><nav class="rail" id="rail" aria-label="${T('餐點分類')}"><button class="fold" id="fold" aria-label="${T('收起分類')}"><svg viewBox="0 0 30 26" aria-hidden="true"><path d="M14 4 5 13 14 22M25 4 16 13 25 22"/></svg></button>${cats.map(c => `<a href="#c${c.id}"><span>${h(L(c, 'name'))}</span></a>`).join('')}</nav>
<main>${cats.map(c => `<section id="c${c.id}"><h2>${h(L(c, 'name'))}</h2><div class="list">${c.items.map(i => `<article class="item${i.stock < 1 ? ' out' : ''}">${i.img ? `<img src="${h(i.img)}" alt="" loading="lazy">` : ''}
<div class="body"><h3>${h(L(i, 'name'))}</h3><p>${h(L(i, 'description'))}</p><div class="row${i.allergens.length > 6 ? ' many' : ''}"><b>${cash(i.price)}${i.stock < 1 ? `<small>${T('售完')}</small>` : ''}</b><span class="alg"><i>${T('可能過敏原')}</i>${h(alg(i))}</span>
${can && i.stock > 0 ? `<button class="add" data-id="${i.id}" data-name="${h(L(i, 'name'))}" data-price="${i.price}" data-stock="${i.stock}" data-drink="${i.drink}" aria-label="${h(T('選擇%s', L(i, 'name')))}"></button>` : ''}</div></div></article>`).join('')}</div></section>`).join('')}</main></div>
${can ? '' : `<nav class="map" aria-label="${T('網頁導覽')}"><h2>${T('網頁導覽')}</h2><div><p><a href="member.html">${T('會員')}</a></p><p><b>${T('菜單')}</b>${cats.map(c => `<a href="#c${c.id}">${h(L(c, 'name'))}</a>`).join('')}</p><p><a href="contact.html">${T('聯絡方式')}</a></p></div></nav>`}
<footer class="foot">${T('過敏原僅供參考，廚房可能交叉接觸，對食物過敏請先告知店員。')}${can ? '' : '<br>' + T('內用請掃描桌上的 QR code 點餐，外帶請洽櫃台。圖片僅供參考。')}</footer>
${can ? '' : `<a class="totop" id="totop" href="#" aria-label="${T('回到最上面')}" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 14l7-7 7 7M12 7v13"/></svg><span>${T('回到最上面')}</span></a>`}
<script src="assets/rail.js"></script>
${!can ? '' : `<button id="cartbar" class="cartbar" hidden></button>
<dialog id="pick" class="sheet"><form method="dialog"><h2></h2><div class="drink"><fieldset><legend>${T('溫度')}</legend>${radios('ice', words.slice(3, 7))}</fieldset><fieldset><legend>${T('甜度')}</legend>${radios('sugar', words.slice(7))}</fieldset></div>
<label class="field">${T('其他需求')}<input name="extra" maxlength="60" placeholder="${T('例：不要醬')}"></label>
<div class="qty"><button type="button" data-d="-1" aria-label="${T('減少')}">−</button><output>1</output><button type="button" data-d="1" aria-label="${T('增加')}">＋</button></div>
<div class="row"><button class="btn plain" value="no">${T('取消')}</button><button class="btn" value="ok">${T('加入購物車')}</button></div><p class="tip">${T('（請按空白處回到畫面）')}</p></form></dialog>
<dialog id="cart" class="sheet"><h2>${T('購物車')}</h2><div id="lines"></div><label class="field">${T('整單備註')}<input id="note" maxlength="200"></label>
${takeout ? `<div class="two"><label class="field">${T('取餐日期')}<select id="pday">${X.slots().map(s => `<option value="${s.day}" data-times="${s.times}">${s.day === X.today() ? T('今天') + ' ' : ''}${X.en() ? s.en : s.label}</option>`).join('')}</select></label><label class="field">${T('取餐時間')}<select id="ptime"></select></label></div>` : ''}
<p id="err" class="flash err" role="alert" hidden></p><div class="row"><button class="btn plain" id="close">${T('繼續點餐')}</button><button class="btn" id="send">${T('送出訂單')}</button></div><p class="tip">${T('（請按空白處回到畫面）')}</p></dialog>
${sent ? `<dialog id="sent"><h2>${T('已送出訂單')}</h2><p class="tip">${T('（請按空白處回到畫面）')}</p></dialog>` : ''}
<script>window.LC = ${JSON.stringify(LC).replace(/</g, '\\u003c')};</script><script src="assets/menu.js"></script>`}`);
  }

  function detail() {
    const b = X.bill(); if (!b) redirect('menu.html');
    const one = o => `<${o.mine ? `a href="order.html?id=${o.id}"` : 'div'} class="one"><div class="row"><h3>${o.created.replace(/-/g, '/')}</h3><span class="tag t-${o.status}">${T(X.STATUS[o.status])}</span></div><p>${h(o.lines.map(l => `${L(get('items', l.item), 'name')} × ${l.quantity}`).join(X.en() ? ', ' : '、'))}</p>${o.pickup ? `<p>${T('取餐時間')} ${h(X.pickupText(o.pickup))}</p>` : ''}</${o.mine ? 'a' : 'div'}>`;
    return X.page(T('點餐明細'), 'menu', `${top(b.seat !== null ? T('桌號 %s　點餐明細', b.seat) : T('外帶　點餐明細'), `<a class="btn" href="menu.html${h(b.menu)}">${T('回菜單')}</a>`)}${X.flashed()}
<main class="narrow">${b.live.length || b.past.length ? '' : `<p>${T('這一桌還沒有點餐。')}${T('送出訂單後，會顯示在這裡。')}</p>`}
${b.live.length ? `<section><div class="row pay"><h2>${T('進行中')}</h2><div class="sum"><p>${sum(b)}${b.paid ? `<small>${b.left > 0 ? T('已付 %s', cash(b.paid)) : T('已付清')}</small>` : ''}</p>${b.left > 0 ? `<button class="btn hot" id="checkout">${T('結帳')}</button>` : ''}</div></div><div class="log">${b.live.map(one).join('')}</div></section>` : ''}
${b.past.length ? `<section><h2>${T('過往紀錄')}</h2><div class="log">${b.past.map(one).join('')}</div></section>` : ''}
${b.seat !== null && (b.live.length || b.past.length) ? `<small>${T('同桌其他人的訂單，結束後就不會顯示。')}${T('清除瀏覽器資料或換手機後，就看不到自己之前的紀錄。')}</small>` : ''}</main>
${b.left > 0 ? `<dialog id="how"><h2>${T('要怎麼結帳？')}</h2><div class="two"><a class="btn plain" href="checkout.html${h(b.query)}&amp;via=counter">${T('櫃台結帳')}</a><a class="btn plain" href="checkout.html${h(b.query)}&amp;via=online">${T('線上結帳')}</a></div><form method="dialog"><button class="btn link">${T('取消')}</button></form></dialog><script>document.getElementById('checkout').onclick = () => document.getElementById('how').showModal();</script>` : ''}
${b.live.length ? `<script>setInterval(() => { if (!document.querySelector('dialog[open]')) location.reload(); }, 15000);</script>` : ''}`);
  }

  function order() {
    const o = get('orders', GET.get('id'));
    if (!o?.mine) return X.page(T('找不到訂單'), 'menu', `<main><p class="flash err">${T('找不到這張訂單，請洽櫃台。')}</p><a class="btn" href="menu.html">${T('回菜單')}</a></main>`);
    const code = X.seatCode(o), q = code ? '?seat=' + encodeURIComponent(code) : '?mode=takeout', s = X.subtotal(o);
    return X.page(T('訂單 #%s', o.id), 'menu', `${X.live(o) ? '<script>setTimeout(() => location.reload(), 10000)</script>' : ''}${top(code ? T('內用　桌號 %s', code) : T('外帶'), `<a class="btn" href="detail.html${code ? h(q) : '?order=' + o.id}">${T('點餐明細')}</a>`)}
<main class="narrow"><div><h2>${T('訂單 #%s', o.id)} <small style="display:inline">${o.created}</small></h2><p class="status s-${o.status}">${T(X.STATUS[o.status])}</p></div>
${o.status === 'pending' ? `<p>${T('訂單已送出，等店員接單。這一頁會自動更新。')}</p>` : ''}${o.pickup ? `<p class="pickup">${T('取餐時間')} <b>${h(X.pickupText(o.pickup))}</b></p>` : ''}
<table>${o.lines.map(l => `<tr><td>${h(L(get('items', l.item), 'name'))} × ${l.quantity}<small>${h(X.options(l.custom))}</small></td><td class="num">${cash(l.quantity * l.price)}</td></tr>`).join('')}
${s !== o.total ? `<tr><td>${T('折扣')}</td><td class="num">−${cash(s - o.total)}</td></tr>` : ''}<tr class="total"><td>${T('應付')}</td><td class="num">${cash(o.total)}</td></tr></table>${o.note ? `<p>${h(T('備註：%s', o.note))}</p>` : ''}
<a class="btn" href="menu.html${h(q)}">${T('繼續點餐')}</a></main>`);
  }

  const checkout = {
    view() {
      const b = X.bill(); if (!b) redirect('menu.html');
      const back = 'detail.html' + b.query, via = GET.get('via'); if (b.left <= 0 || !['counter', 'online', 'demo'].includes(via)) redirect(back);
      const take = b.seat === null ? b.live[0] : null; if (take && via === 'demo' && take.surname === null) redirect('checkout.html' + b.query + '&via=online');
      const ways = X.D.methods.filter(m => m.active && m.channel !== 'cash').map(m => `<label><input type="radio" name="method" value="${m.id}" required><span>${h(L(m, 'name'))}${m.channel === 'card' ? `<small>${T('含 Apple Pay、Samsung Pay、Google Pay')}</small>` : ''}</span></label>`).join('');
      return X.page(T('結帳'), 'menu', `${top((b.seat !== null ? T('桌號 %s', b.seat) : T('外帶')) + '　' + T('結帳'), via === 'online' ? `<a class="btn" href="${h(back)}">${T('點餐明細')}</a>` : '')}${X.flashed()}<main class="narrow${via === 'online' ? '' : ' done'}">
${via === 'counter' ? `<svg class="tick" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54"/><path d="M35 62l17 17 34-37"/></svg><h2>${T('已完成')}</h2><p class="big">${T('請至櫃台結帳')}</p><p>${sum(b)}</p><p class="muted">${T('會員請報手機號碼，可使用優惠券。')}</p>`
        : via === 'demo' ? `<p class="notice">${T('因為這是課程期末作業，無法真正連結至付款系統')}</p>`
        : `<div class="row"><h2>${take ? T('線上結帳') : T('選擇付款方式')}</h2><p>${sum(b)}</p></div>
<form id="payform" action="checkout.html"${take ? ' method="post"' : ''}>${take ? `<section class="who"><h2>${T('取餐人')}</h2>${hint('surname')}<div class="two"><label class="field">${T('姓氏')}<input name="surname" data-name required maxlength="20" autocomplete="off" value="${h(take.surname)}"></label><label class="field">${T('性別')}<select name="sex" required><option value="">${T('請選擇')}</option>${[['M', '男'], ['F', '女']].map(([v, t]) => `<option value="${v}"${take.sex === v ? ' selected' : ''}>${T(t)}</option>`).join('')}</select></label></div>
<label class="field">${T('電話末三碼')}<input name="phone3" required inputmode="numeric" pattern="[0-9]{3}" maxlength="3" autocomplete="off" value="${h(take.phone3)}"></label></section><h2>${T('付款方式')}</h2>` : `<input type="hidden" name="seat" value="${h(b.seat)}"><input type="hidden" name="via" value="demo">`}
<fieldset class="ways"><legend class="sr">${T('選擇付款方式')}</legend>${ways}</fieldset><button class="btn hot wide">${T('結帳')}　${cash(b.left)}</button></form><script src="assets/name.js"></script>
<script>{ const f = document.getElementById('payform'), b = f.querySelector('button'), check = () => { b.disabled = !f.checkValidity(); };
  f.addEventListener('input', () => { if (f.phone3) f.phone3.value = f.phone3.value.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/[^0-9]/g, ''); check(); });
  f.addEventListener('change', check); addEventListener('pageshow', check); check(); }</script>`}</main>`);
    },
    post(_, d) {
      const b = X.bill(), o = b?.live[0]; if (!o) redirect('menu.html');
      if (!get('methods', d.get('method'))) no(T('選擇付款方式'));
      const surname = X.nameIn(d.get('surname'), T('請填寫姓氏'), 20); if (!['M', 'F'].includes(d.get('sex'))) no(T('請選擇性別')); if (!/^\d{3}$/.test(d.get('phone3'))) no(T('電話末三碼要是 3 個數字'));
      Object.assign(o, { surname, sex: d.get('sex'), phone3: d.get('phone3') }); redirect('checkout.html' + b.query + '&via=demo');
    },
  };

  const member = {
    view() {
      const m = X.D.me.member && get('members', X.D.me.member), join = GET.has('join'), list = m ? X.usable(m.id) : [];
      return X.page(T('會員'), 'menu browse', `${webTop(T('會員'), 'member')}<main class="narrow member">${X.flashed()}
${m ? `<section><h2>${h(T('%s，您好', m.name))}</h2><dl><dt>${T('手機')}</dt><dd>${h(m.phone)}</dd>${m.birthday ? `<dt>${T('生日')}</dt><dd>${h(m.birthday)}</dd>` : ''}</dl></section>
<section><h2>${T('可用的優惠券')}</h2>${list.length ? `<ul class="coupons">${list.map(c => `<li><b>${h(c.name)}</b><span>${h(X.rule(c))}</span><small>${T('%s 到期', c.expires)}</small></li>`).join('')}</ul>` : `<p class="muted">${T('目前沒有可用的優惠券。')}</p>`}<p class="muted">${T('在櫃台結帳時報手機號碼，就可以使用。')}</p></section>
<form method="post"><input type="hidden" name="do" value="logout"><button class="btn plain wide">${T('登出')}</button></form>`
        : `<form method="post"><h2>${join ? T('加入會員') : T('會員登入')}</h2><p class="flash">${join ? '這是範例，請不要填真實的個人資料或常用的密碼。' : '範例帳號已經填好，直接按登入就可以。'}</p><input type="hidden" name="do" value="${join ? 'join' : 'login'}">
${join ? `${hint('name')}<label class="field">${T('姓名')}<input name="name" data-name required maxlength="50" autocomplete="off"></label>` : ''}<label class="field">${T('手機')}<input name="phone" type="tel" inputmode="numeric" required pattern="09[0-9]{8}" maxlength="10" title="${T('手機請輸入 09 開頭的 10 位數字')}" autocomplete="off" value="${join ? '' : '0900000001'}"></label>
${join ? `<label class="field">${T('生日（可不填）')}<input name="birthday" type="date" max="${X.today()}" autocomplete="off"></label>` : ''}<label class="field">${join ? T('密碼（至少 8 個字）') : T('密碼')}<input name="password" type="password" required${join ? ' minlength="8"' : ' value="test1234"'} maxlength="72" autocomplete="off"></label>
${join ? `<label class="field">${T('再輸入一次密碼')}<input name="again" type="password" required minlength="8" maxlength="72" autocomplete="off"></label>` : ''}<button class="btn hot wide">${join ? T('加入會員') : T('登入')}</button></form>
<p class="ask">${join ? `${T('已經是會員了嗎？')} <a href="member.html">${T('回去登入')}</a>` : `${T('還沒有加入會員嗎？')} <a href="member.html?join">${T('點擊加入！')}</a>`}</p>`}</main>${!m && join ? '<script src="assets/name.js"></script>' : ''}`);
    },
    post(what, d) {
      const D = X.D;
      if (what === 'logout') D.me.member = null;
      else if (what === 'join') {
        const phone = X.phoneIn(d.get('phone')), name = X.nameIn(d.get('name'), T('請填寫姓名'), 50), pw = X.pwIn(d.get('password'));
        if (d.get('password') !== d.get('again')) no(T('兩次輸入的密碼不一樣')); if (D.members.some(m => m.phone === phone)) no(T('這支手機已經是會員，請直接登入'));
        const id = Math.max(...D.members.map(m => m.id)) + 1; D.members.push({ id, phone, name, birthday: d.get('birthday') || null, created: X.today() + ' 00:00', pw }); D.me.member = id;
      } else { const m = D.members.find(m => m.phone === d.get('phone')); if (!m?.pw || m.pw !== X.scramble(d.get('password'))) no(T('密碼錯誤')); D.me.member = m.id; }
      redirect('member.html');
    },
  };
  const contactPage = () => X.page(T('聯絡方式'), 'menu browse', `${webTop(T('聯絡方式'), 'contact')}<main class="narrow member"><section><h2>${T('聯絡方式')}</h2><dl><dt>${T('地址')}</dt><dd>${h(T(ADDRESS))}</dd><dt>${T('電話')}</dt><dd>${PHONE}</dd></dl></section></main>`);

  const wrap = p => { const view = p.view; p.view = () => { if (window.setLang) { X.D.me.lang = window.setLang; X.save(); redirect(location.pathname.split('/').pop() + (GET.size ?? [...GET].length ? '?' + GET : '')); } return view(); }; return p; };
  X.start(Object.fromEntries(Object.entries({ menu: { view: menu }, detail: { view: detail }, order: { view: order }, checkout, member, contact: { view: contactPage } }).map(([k, p]) => [k, wrap(p)])), {
    'submit.html'(b) {
      const seat = b.seat === null ? null : X.D.seats.find(s => s.code === b.seat && s.active)?.id ?? no(T('找不到這個桌號'));
      const o = X.create(seat, b.items, b.note, null, seat ? null : X.pickupIn(b.pickup));
      if (seat) { X.D.me.sent = b.seat; return { stay: true }; }
      X.flash(T('訂單已送出，等店員接單。')); return { url: 'detail.html?order=' + o.id };
    },
  });
}
