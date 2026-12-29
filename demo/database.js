// 資料庫預覽：左邊選資料表，右邊看欄位、關聯和剛匯入時的測試資料。內容在 database-data.js
(() => {
  const GROUPS = { 點餐: ['orders', 'order_items'], 菜單: ['menu_items', 'menu_categories', 'allergens', 'menu_item_allergens'], 付款: ['payments', 'payment_methods'], 會員: ['members', 'coupons', 'member_coupons'], 店內: ['seats', 'employees'] };
  const $ = id => document.getElementById(id), h = v => String(v).replace(/[&<>"]/g, c => `&#${c.charCodeAt()};`);
  const link = (t, text = t) => `<a href="#${t}">${h(text)}</a>`, uniq = a => [...new Set(a)];
  const cell = v => v === null ? '<i>NULL</i>' : v === '' ? '<i>空白</i>' : /^(已遮住|匯入時間)$/.test(v) ? `<i>${v}</i>` : h(v);

  $('list').innerHTML = Object.entries(GROUPS).map(([g, ts]) => `<div><h2>${g}</h2>${ts.map(t => link(t).replace(/>(\w+)<\/a>/, (_, n) => `>${n.replace(/_/g, '_<wbr>')}<small>${h(TABLES[t].note)}</small></a>`)).join('')}</div>`).join('');

  function show() {
    const id = decodeURIComponent(location.hash.slice(1)), name = Object.hasOwn(TABLES, id) ? id : 'orders', t = TABLES[name];
    const to = uniq(t.cols.flatMap(c => c.fk.map(f => f[0]))), from = Object.keys(TABLES).filter(k => TABLES[k].cols.some(c => c.fk.some(f => f[0] === name)));
    for (const a of $('list').querySelectorAll('a')) a.setAttribute('aria-current', a.hash === '#' + name ? 'page' : 'false');
    $('table').innerHTML = `<h2>${name}<small>${h(t.note)}，${t.cols.length} 個欄位，${t.rows.length} 筆測試資料</small></h2>
<p>參照：${to.length ? to.map(k => link(k)).join('、') : '沒有'}</p><p>被參照：${from.length ? from.map(k => link(k)).join('、') : '沒有'}</p>
<h3>欄位</h3><div class="scroll" tabindex="0"><table id="cols"><thead><tr><th>欄位</th><th>型別</th><th>鍵</th><th>可為 NULL</th><th>說明</th></tr></thead><tbody>${t.cols.map(c => `<tr><td><b>${c.name}</b></td><td><code>${h(c.type).replace(/','/g, "', '")}</code></td><td>${[c.pk && '<span class="key">PK</span>', c.uq && '<span class="key">UQ</span>', c.fk.length && '<span class="key">FK</span>'].filter(Boolean).join(' ')}</td><td>${c.null ? '可以' : ''}</td><td>${[c.fk.length && '參照 ' + c.fk.map(f => link(f[0], f.join('.'))).join('、'), h(c.note), c.auto && '自動編號'].filter(Boolean).join('；')}</td></tr>`).join('')}</tbody></table></div>
<h3>測試資料</h3><div class="scroll" tabindex="0"><table id="rows"><thead><tr>${t.cols.map(c => `<th>${c.name}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr>${r.map(v => `<td>${cell(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
<p class="muted">PK 主鍵、UQ 不能重複、FK 外鍵。這是剛匯入 SQL 時的內容，資料都是虛構的，密碼已遮住。在範例裡點餐不會改變這一頁。</p>`;
  }
  addEventListener('hashchange', () => { show(); $('table').scrollIntoView({ block: 'start' }); }); show();
})();
