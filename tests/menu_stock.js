// 店長修改菜單時剛好有人點餐：庫存不能被改回舊值，其他欄位也要存對
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), B = process.env.LC_URL || 'http://127.0.0.1:8000/'; let bad = 0;
  const ok = (n, v, i = '') => { if (!v) bad++; console.log(v ? '通過' : '失敗', n, v ? '' : i); };
  const s = await (await b.newContext()).newPage(), p = await (await b.newContext()).newPage();
  await s.goto(B + 'admin/login.php'); await s.fill('[name=username]', 'manager'); await s.fill('[name=password]', 'test1234'); await s.click('main button'); await s.waitForURL(/admin\/index/);
  const F = ['name', 'description', 'name_en', 'description_en', 'image_path', 'price', 'stock'];
  const edit = async () => { await s.goto(B + 'admin/menu.php'); await s.locator('tr', { hasText: '拿鐵' }).filter({ hasNotText: '抹茶' }).locator('a').click(); await s.waitForURL(/id=/); };
  const read = async () => { await edit(); const o = {}; for (const f of F) o[f] = await s.inputValue(`[name=${f}]`); o.alg = await s.locator('[name="allergens[]"]:checked').count(); o.drink = await s.isChecked('[name=is_drink]'); o.chk = await s.isChecked('[name=allergens_checked]'); return o; };
  const buy = async () => { await p.goto(B + '?seat=A2'); await p.click('[aria-label="選擇拿鐵"]'); await p.click('text=加入購物車'); await p.click('#cartbar'); await p.click('#send'); await p.waitForSelector('#sent[open]'); };
  const save = async () => { await s.click('form.card button.btn'); await s.waitForLoadState(); return s.innerText('.flash'); };
  const a = await read(), n = +a.stock;
  await buy(); await s.fill('[name=price]', String(+a.price + 5)); let m = await save(), c = await read();
  ok('沒改庫存：價格存進去、庫存保留最新值', m.includes('已儲存') && +c.price === +a.price + 5 && +c.stock === n - 1, m + JSON.stringify(c));
  ok('其他欄位都沒變', JSON.stringify({ ...c, price: 0, stock: 0 }) === JSON.stringify({ ...a, price: 0, stock: 0 }), JSON.stringify([a, c]));
  await buy(); await s.fill('[name=stock]', '50'); await s.fill('[name=price]', '1'); m = await save(); c = await read();
  ok('改庫存時剛好有人點餐：擋下且全部不儲存', m.includes(`從 ${n - 1} 變成 ${n - 2}`) && +c.stock === n - 2 && +c.price === +a.price + 5, m + JSON.stringify(c));
  await s.fill('[name=stock]', '50'); m = await save(); c = await read(); ok('沒人點餐時可以正常改庫存', m.includes('已儲存') && +c.stock === 50, m);
  await s.goto(B + 'admin/menu.php?new'); await s.fill('[name=name]', '測試新品'); await s.fill('[name=price]', '10'); await s.fill('[name=stock]', '7'); m = await save();
  ok('新增餐點正常', m.includes('已儲存') && (await s.locator('tr', { hasText: '測試新品' }).innerText()).includes('7'), m);
  console.log('失敗數', bad); await b.close(); process.exit(bad ? 1 : 0);
})();
