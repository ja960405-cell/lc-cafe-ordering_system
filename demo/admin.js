// 後台的範例頁：帳務、菜單、優惠券、會員、員工、設定、訂單紀錄
{
  const X = Demo, { h, cash, get, no, redirect, GET, STATUS, int, text, each } = X, { me, adminPage, orderView, short, guard } = Staff;
  const id = +GET.get('id') || 0, isNew = GET.has('new'), D = () => X.D, newId = t => Math.max(0, ...D()[t].map(x => x.id)) + 1, on = (d, k) => d.has(k) ? 1 : 0, tick = v => v ? ' checked' : '';
  const unique = (t, k, v, msg) => D()[t].some(x => x.id !== id && x[k] === v) && no(msg);
  const put = (t, row) => id ? Object.assign(get(t, id), row) : D()[t].push({ id: newId(t), ...row });

  const index = {
    view() {
      const day = /^\d{4}-\d\d-\d\d$/.test(GET.get('day') ?? '') ? GET.get('day') : X.today(), log = D().payments.filter(p => p.at.startsWith(day)).reverse(), rows = D().orders.filter(o => o.created.startsWith(day)).reverse(), by = {};
      for (const p of log) if (p.status === 'paid') by[get('methods', p.method).name] = (by[get('methods', p.method).name] ?? 0) + p.amount;
      return adminPage('帳務', 'index', `<main><div class="title"><form class="acts"><label class="field">日期<input type="date" name="day" value="${day}"></label><button class="btn">查詢</button></form></div><div class="stats"><p>當日收款<b>${cash(X.add(Object.values(by), x => x))}</b></p>${Object.entries(by).map(([n, a]) => `<p>${h(n)}<b>${cash(a)}</b></p>`).join('')}</div>
<section class="scroll"><h2>付款紀錄</h2><table><tr><th>交易序號</th><th>時間</th><th>訂單</th><th>付款方式</th><th>狀態</th><th class="num">金額</th></tr>${each(log, p => `<tr${p.status === 'refunded' ? ' class="gone"' : ''}><td>${p.no}</td><td>${p.at.slice(11)}</td><td><a href="order.html?id=${p.order}">#${p.order}</a></td><td>${h(get('methods', p.method).name)}</td><td>${p.status === 'refunded' ? '已退款' : '已付款'}</td><td class="num">${cash(p.amount)}</td></tr>`, '<tr><td colspan="6">這天沒有收款</td></tr>')}</table></section>
<section class="scroll"><h2>當天的訂單</h2><table><tr><th>訂單</th><th>時間</th><th>類型</th><th>會員</th><th>點餐員工</th><th>狀態</th><th class="num">總額</th></tr>${each(rows, o => `<tr${o.status === 'cancelled' ? ' class="gone"' : ''}><td><a href="order.html?id=${o.id}">#${o.id}</a></td><td>${o.created.slice(11)}</td><td>${short(o)}</td><td>${h(o.member ? get('members', o.member).name : '—')}</td><td>${h(o.emp ? get('employees', o.emp).name : '—')}</td><td>${STATUS[o.status]}</td><td class="num">${cash(o.total)}</td></tr>`, '<tr><td colspan="7">這天沒有訂單</td></tr>')}</table></section></main>`);
    },
  };

  const order = { view() { const o = get('orders', id); return adminPage(o ? '訂單 #' + id : '找不到訂單', 'index', o ? `<main><div class="title"><h2>訂單 #${id}　<span class="status s-${o.status}">${STATUS[o.status]}</span></h2></div>${orderView(o)}</main>` : '<main><p>找不到這張訂單。</p></main>'); } };

  const menu = {
    back: () => 'menu.html',
    view() {
      const cats = [...D().cats].sort((a, b) => a.sort - b.sort), e = get('items', id) ?? (isNew ? { id: 0, cat: 0, name: '', description: '', name_en: '', description_en: '', img: '', price: '', stock: 0, active: 1, drink: 0, checked: 0, allergens: [] } : null);
      if (e) return adminPage('菜單', 'menu', `<main><form method="post" class="card"><h2>${e.id ? '修改餐點　' + h(e.name) : '新增餐點'}</h2><input type="hidden" name="do" value="save"><div class="form"><label class="field">名稱<input name="name" required maxlength="50" value="${h(e.name)}"></label><label class="field">分類<select name="category_id">${cats.map(c => `<option value="${c.id}"${c.id === e.cat ? ' selected' : ''}>${h(c.name)}</option>`).join('')}</select></label>
<label class="field">價格<input name="price" type="number" min="0" max="99999" required value="${e.price}"></label><label class="field">庫存<input name="stock" type="number" min="0" max="99999" required value="${e.stock}"></label><label class="field all">介紹<input name="description" maxlength="255" value="${h(e.description)}"></label>
<div class="switch all"><label><input type="checkbox" name="is_active"${tick(e.active)}>上架</label><label><input type="checkbox" name="is_drink"${tick(e.drink)}>含飲料（點餐時選溫度與甜度）</label></div>
<fieldset class="all"><legend>可能過敏原</legend>${D().allergens.map(a => `<label><input type="checkbox" name="allergens" value="${a.id}"${tick(e.allergens.includes(a.id))}>${h(a.name)}</label>`).join('')}</fieldset><p class="all"><label><input type="checkbox" name="allergens_checked"${tick(e.checked)}>已確認過敏原（沒勾的話，菜單會顯示「請洽店員」）</label></p>
<details class="all"${e.id ? '' : ' open'}><summary>英文與圖片</summary><div class="form"><label class="field">英文名稱（沒填就顯示中文）<input name="name_en" maxlength="100" value="${h(e.name_en)}"></label><label class="field">英文介紹<input name="description_en" maxlength="255" value="${h(e.description_en)}"></label><label class="field all">圖片（範例只能用現有的圖，例如 img/latte.jpg）<input name="image_path" maxlength="255" value="${h(e.img)}"></label></div></details></div><div class="acts"><button class="btn">儲存</button><a class="btn plain" href="menu.html">取消</a></div></form></main>`);
      return adminPage('菜單', 'menu', `<main><div class="title"><h2>餐點</h2><a class="btn" href="?new">新增餐點</a></div><section class="scroll"><table><tr><th>餐點</th><th>分類</th><th class="num">價格</th><th class="num">庫存</th><th>狀態</th><th></th></tr>${cats.flatMap(c => D().items.filter(i => i.cat === c.id).map(m => `<tr${m.active ? '' : ' class="gone"'}><td>${h(m.name)}</td><td>${h(c.name)}</td><td class="num">${cash(m.price)}</td><td class="num">${m.stock > 0 ? m.stock : '售完'}</td><td>${m.active ? '上架' : '下架'}</td><td class="num"><a class="btn plain" href="?id=${m.id}">修改</a></td></tr>`)).join('')}</table></section>
<section><h2>分類</h2>${[...cats, { id: '', name: '', name_en: '', sort: cats.length }].map(c => `<form method="post" class="acts cat"><input type="hidden" name="do" value="cat"><input type="hidden" name="category" value="${c.id}"><label class="field">順序<input name="sort_order" type="number" min="0" max="999" required value="${c.sort}"></label><label class="field">名稱<input name="name" required maxlength="30" value="${h(c.name)}"></label><label class="field">英文名稱<input name="name_en" maxlength="60" value="${h(c.name_en)}"></label><button class="btn plain">${c.id === '' ? '新增分類' : '儲存'}</button></form>`).join('')}</section></main>`);
    },
    post(what, d) {
      if (what === 'cat') {
        const cid = +d.get('category') || 0, row = { name: text(d.get('name'), '分類名稱', 30), name_en: text(d.get('name_en'), '英文名稱', 60, false), sort: int(d.get('sort_order'), '順序', 0, 999) };
        if (D().cats.some(c => c.id !== cid && c.name === row.name)) no('分類名稱重複'); cid ? Object.assign(get('cats', cid), row) : D().cats.push({ id: newId('cats'), ...row }); return '分類已儲存';
      }
      const img = text(d.get('image_path'), '圖片路徑', 255, false); if (img && !/^img\/[\w.-]+$/.test(img)) no('圖片路徑請用 img/檔名');
      const row = { cat: +d.get('category_id'), name: text(d.get('name'), '名稱', 50), description: text(d.get('description'), '描述', 255, false), name_en: text(d.get('name_en'), '英文名稱', 100, false), description_en: text(d.get('description_en'), '英文描述', 255, false), img: img || null, price: int(d.get('price'), '定價', 0, 99999), stock: int(d.get('stock'), '庫存', 0, 99999), active: on(d, 'is_active'), drink: on(d, 'is_drink'), checked: on(d, 'allergens_checked'), allergens: d.getAll('allergens').map(Number) };
      unique('items', 'name', row.name, '餐點名稱重複'); put('items', row); return '菜單已儲存';
    },
  };

  const coupons = {
    back: () => 'coupons.html',
    view() {
      const e = get('coupons', id), form = e || isNew;
      return adminPage('優惠券', 'coupons', `<main><div class="title"><h2>優惠券</h2>${form ? '' : '<a class="btn" href="?new">新增優惠券</a>'}</div>${form ? `<form method="post" class="card"><h2>${e ? '修改　' + h(e.name) : '新增優惠券'}</h2><input type="hidden" name="do" value="save"><div class="form"><label class="field">名稱<input name="name" required maxlength="50" value="${h(e?.name)}"></label><label class="field">折扣方式<select name="discount_type"><option value="amount">折抵金額（元）</option><option value="percent"${e?.type === 'percent' ? ' selected' : ''}>折掉百分之幾（九折填 10）</option></select></label>
<label class="field">折扣<input name="discount_value" type="number" min="1" max="99999" required value="${e?.value ?? ''}"></label><label class="field">最低消費（沒有就填 0）<input name="min_spend" type="number" min="0" max="99999" required value="${e?.min ?? 0}"></label></div><div class="acts"><button class="btn">儲存</button><a class="btn plain" href="coupons.html">取消</a></div></form>` : ''}
<section class="scroll"><table><tr><th>名稱</th><th>折扣</th><th class="num">已發</th><th class="num">已使用</th><th></th></tr>${D().coupons.map(c => { const all = D().held.filter(x => x.coupon === c.id); return `<tr><td>${h(c.name)}</td><td>${h(X.rule(c))}</td><td class="num">${all.length} 張</td><td class="num">${all.filter(x => D().orders.some(o => o.coupon === x.id)).length} 張</td><td class="num"><a class="btn plain" href="?id=${c.id}">修改</a></td></tr>`; }).join('')}</table></section><p class="muted">要發券給會員，請到「會員」點選那位會員。</p></main>`);
    },
    post(_, d) {
      const type = d.get('discount_type') === 'percent' ? 'percent' : 'amount', row = { name: text(d.get('name'), '名稱', 50), type, value: int(d.get('discount_value'), '折扣', 1, type === 'percent' ? 100 : 99999), min: int(d.get('min_spend'), '最低消費', 0, 99999) }, e = get('coupons', id);
      if (e && D().held.some(x => x.coupon === id && D().orders.some(o => o.coupon === x.id)) && (e.type !== row.type || e.value !== row.value || e.min !== row.min)) no('這種券已經有人用過，不能改折扣或最低消費，請另外新增一種');
      unique('coupons', 'name', row.name, '優惠券名稱重複'); put('coupons', row); return '優惠券已儲存';
    },
  };

  const fields = v => `<label class="field">手機<input name="phone" inputmode="tel" pattern="09[0-9]{8}" title="09 開頭的 10 位數字" required value="${h(v.phone)}"></label><label class="field">姓名<input name="name" required maxlength="50" value="${h(v.name)}"></label><label class="field">生日（可不填）<input name="birthday" type="date" max="${X.today()}" value="${h(v.birthday)}"></label><label class="field">網頁登入密碼（${v.pw ? '不改就留空' : '可不填'}）<input name="password" type="password" minlength="8" maxlength="72" autocomplete="off"></label>`;
  const members = {
    back: () => id ? 'members.html?id=' + id : 'members.html',
    view() {
      const m = get('members', id);
      if (m) {
        const mine = D().held.filter(x => x.member === id).sort((a, b) => a.expires < b.expires ? 1 : -1), log = D().orders.filter(o => o.member === id).reverse(), done = log.filter(o => o.status === 'completed');
        return adminPage('會員', 'members', `<main><div class="title"><h2>${h(m.name)}</h2><a class="btn plain" href="members.html">回會員清單</a></div><div class="stats"><p>手機<b>${h(m.phone)}</b></p><p>生日<b>${h(m.birthday ?? '未填')}</b></p><p>加入日期<b>${m.created.slice(0, 10)}</b></p><p>完成消費<b>${done.length} 次　${cash(X.add(done, o => o.total))}</b></p></div>
<div class="split"><section class="card scroll"><h2>消費紀錄</h2><table><tr><th>訂單</th><th>時間</th><th>類型</th><th>狀態</th><th class="num">總額</th></tr>${each(log, o => `<tr><td><a href="order.html?id=${o.id}">#${o.id}</a></td><td>${o.created}</td><td>${short(o)}</td><td>${STATUS[o.status]}</td><td class="num">${cash(o.total)}</td></tr>`, '<tr><td colspan="5">還沒有消費</td></tr>')}</table></section>
<div class="stack"><section class="card"><h2>優惠券</h2>${mine.length ? '' : '<p class="muted">沒有優惠券</p>'}<table>${mine.map(x => { const c = X.held(x.id), o = D().orders.find(o => o.coupon === x.id), st = o ? '已用於 #' + o.id : x.expires < X.today() ? '已過期' : '可使用'; return `<tr${st === '可使用' ? '' : ' class="gone"'}><td>${h(c.name)}<small>${h(X.rule(c))}，${x.expires} 到期</small></td><td class="num">${st}</td></tr>`; }).join('')}</table>
<details><summary>發一張券</summary><form method="post"><input type="hidden" name="do" value="issue"><label class="field">優惠券<select name="coupon">${D().coupons.map(c => `<option value="${c.id}">${h(`${c.name}（${X.rule(c)}）`)}</option>`).join('')}</select></label><label class="field">到期日<input name="expires" type="date" min="${X.today()}" required></label><button class="btn">發券</button></form></details></section>
<section class="card"><details><summary>修改會員資料</summary><form method="post"><input type="hidden" name="do" value="edit">${fields(m)}<button class="btn">儲存</button></form></details></section></div></div></main>`);
      }
      const find = (GET.get('q') ?? '').trim(), list = D().members.filter(m => m.phone.includes(find) || m.name.includes(find)).reverse();
      return adminPage('會員', 'members', `<main><div class="title"><form class="acts"><label class="field">手機或姓名<input name="q" value="${h(find)}"></label><button class="btn">查詢</button></form>${isNew ? '' : '<a class="btn plain" href="?new">新增會員</a>'}</div>${isNew ? `<form method="post" class="card"><h2>新增會員</h2><p class="muted">這是範例，請不要填真實的個人資料。</p><input type="hidden" name="do" value="add"><div class="form">${fields({})}</div><div class="acts"><button class="btn">新增會員</button><a class="btn plain" href="members.html">取消</a></div></form>` : ''}
<section class="scroll"><table><tr><th>姓名</th><th>手機</th><th>生日</th><th>加入日期</th><th class="num">可用優惠券</th><th></th></tr>${each(list, x => `<tr><td>${h(x.name)}</td><td>${h(x.phone)}</td><td>${h(x.birthday ?? '—')}</td><td>${x.created.slice(0, 10)}</td><td class="num">${X.usable(x.id).length} 張</td><td class="num"><a class="btn plain" href="?id=${x.id}">查看</a></td></tr>`, '<tr><td colspan="6">查無會員</td></tr>')}</table></section></main>`);
    },
    post(what, d) {
      if (what === 'issue') { const x = d.get('expires'); if (!x || x < X.today()) no('到期日不能早於今天'); D().held.push({ id: D().next.coupon++, member: id, coupon: +d.get('coupon'), expires: x }); return '已發券'; }
      const row = { phone: X.phoneIn(d.get('phone')), name: text(d.get('name'), '姓名', 50), birthday: d.get('birthday') || null }, pw = X.pwIn(d.get('password'), false);
      unique('members', 'phone', row.phone, id ? '這支手機已經是別的會員' : '這支手機已經是會員'); put('members', { ...row, ...(id ? (pw ? { pw } : {}) : { pw, created: X.today() + ' 00:00' }) }); return id ? '會員資料已更新' : '已新增會員';
    },
  };

  const employees = {
    back: () => 'employees.html',
    view() {
      const e = get('employees', id), form = e || isNew;
      return adminPage('員工', 'employees', `<main><div class="title"><h2>員工</h2>${form ? '' : '<a class="btn" href="?new">新增員工</a>'}</div>${form ? `<form method="post" class="card"><h2>${e ? '修改　' + h(e.name) : '新增員工'}</h2><input type="hidden" name="do" value="save"><div class="form"><label class="field">姓名<input name="name" required maxlength="50" value="${h(e?.name)}"></label><label class="field">職稱<input name="job_title" required maxlength="30" value="${h(e?.title)}"></label><label class="field">帳號<input name="username" required maxlength="50" autocomplete="off" value="${h(e?.username)}"></label><label class="field">密碼${e ? '（不改就留空）' : ''}<input name="password" type="password" minlength="8" maxlength="72" autocomplete="off"${e ? '' : ' required'}></label>
<div class="switch all"><label><input type="checkbox" name="is_manager"${tick(e?.manager)}>管理者（可以登入後台）</label><label><input type="checkbox" name="is_active"${tick(e?.active ?? 1)}>在職</label></div></div><div class="acts"><button class="btn">儲存</button><a class="btn plain" href="employees.html">取消</a></div></form>` : ''}
<section class="scroll"><table><tr><th>姓名</th><th>職稱</th><th>帳號</th><th>權限</th><th>狀態</th><th></th></tr>${[...D().employees].sort((a, b) => b.active - a.active || a.id - b.id).map(x => `<tr${x.active ? '' : ' class="gone"'}><td>${h(x.name)}</td><td>${h(x.title)}</td><td>${h(x.username)}</td><td>${x.manager ? '管理者' : '一般'}</td><td>${x.active ? '在職' : '停用'}</td><td class="num"><a class="btn plain" href="?id=${x.id}">修改</a></td></tr>`).join('')}</table></section></main>`);
    },
    post(_, d) {
      const username = String(d.get('username')).trim(); if (!/^[\w.-]{3,50}$/.test(username)) no('帳號請用 3 到 50 個英文、數字或 _ . -'); if (!id && !d.get('password')) no('請設定密碼');
      const pw = X.pwIn(d.get('password'), false), manager = on(d, 'is_manager'), active = on(d, 'is_active'); if (id === me().id && !(manager && active)) no('不能停用自己，也不能取消自己的管理者權限');
      unique('employees', 'username', username, '這個帳號已經有人使用'); put('employees', { username, name: text(d.get('name'), '姓名', 50), title: text(d.get('job_title'), '職稱', 30), manager, active, ...(pw ? { pw } : {}) }); return '員工資料已儲存';
    },
  };

  const settings = {
    view() {
      const base = new URL('../menu.html', location.href).href, qr = (url, label) => `<a class="qr" href="${h(url)}" data-url="${h(url)}" aria-label="${h(label)}"></a>`;
      return adminPage('設定', 'settings', `<main><section class="noprint"><h2>付款方式</h2><table>${D().methods.map(m => `<tr${m.active ? '' : ' class="gone"'}><td>${h(m.name)}</td><td>${{ cash: '現金', card: '信用卡', third_party: '第三方支付' }[m.channel]}</td><td>${m.active ? '使用中' : '停用'}</td><td class="num">${X.act('method', m.active ? '停用' : '啟用', { id: m.id }, 'plain')}</td></tr>`).join('')}</table></section>
<section><div class="title"><h2>桌子與 QR code</h2><form method="post" class="acts noprint"><input type="hidden" name="do" value="add"><label class="field">桌號<input name="code" required maxlength="10" size="6"></label><label class="field">人數<input name="capacity" type="number" min="1" max="50" value="2" required></label><button class="btn">新增座位</button></form></div><p class="muted">用手機掃描會開啟手機上的範例。每台裝置的資料各自獨立，手機送出的訂單不會出現在這台電腦。</p>
<div class="grid">${[['外帶點餐', base + '?mode=takeout', '放在櫃台給外帶客人掃'], ['菜單瀏覽', base, '只能看，不能點餐']].map(([t, u, n]) => `<article class="card"><h2>${t}</h2><p class="muted">${n}</p>${qr(u, t)}</article>`).join('')}${[...D().seats].sort((a, b) => a.code < b.code ? -1 : 1).map(s => `<article class="card"><h2>${h(s.code)}</h2><p class="muted">${s.capacity} 人座${s.active ? '' : '　停用'}</p>${s.active ? qr(`${base}?seat=${encodeURIComponent(s.code)}`, s.code + ' 點餐頁') : ''}<div class="noprint">${X.act('toggle', s.active ? '停用' : '啟用', { id: s.id }, 'plain')}</div></article>`).join('')}</div></section></main>
<script src="../assets/qrcode.js"></script><script>document.querySelectorAll('.qr').forEach(a=>{const c=qrcode(0,'M');c.addData(a.dataset.url);c.make();a.innerHTML=c.createSvgTag({scalable:true,margin:8})})</script>`);
    },
    post(what, d) {
      if (what === 'add') { const code = text(d.get('code'), '桌號', 10); if (D().seats.some(s => s.code === code)) no('桌號已存在'); D().seats.push({ id: newId('seats'), code, capacity: int(d.get('capacity'), '人數', 1, 50), active: 1 }); return '已新增座位'; }
      if (what === 'method') { const m = get('methods', d.get('id')); if (m.active && D().methods.filter(x => x.active).length === 1) no('至少要留一種付款方式'); m.active = 1 - m.active; return '付款方式已更新'; }
      const s = get('seats', d.get('id')); if (s.active && X.openAt(s.id).length) no('這一桌還有未結束的訂單，不能停用'); s.active = 1 - s.active; return '已更新座位';
    },
  };
  X.start(guard({ index, order, menu, coupons, members, employees, settings }));
}
