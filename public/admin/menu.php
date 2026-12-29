<?php
// 菜單：餐點的新增、修改、庫存、上下架，以及分類
require __DIR__ . '/../../src/admin.php';
require_admin();
$id = (int)($_GET['id'] ?? 0);
handle_post('menu.php', function ($do) use ($id) {
    if ($do === 'cat') { // 分類：編號空白就是新增
        $c = [text_in(post('name'), '分類名稱', 30), text_in(post('name_en'), '英文名稱', 60, false), int_in(post('sort_order'), '順序', 0, 999)]; $cid = post('category');
        guard('分類名稱重複', fn() => $cid === '' ? q('INSERT INTO menu_categories (name,name_en,sort_order) VALUES (?,?,?)', $c) : q('UPDATE menu_categories SET name=?, name_en=?, sort_order=? WHERE category_id=?', [...$c, int_in($cid, '分類', 1)]));
        return '分類已儲存';
    }
    if ($do !== 'save') throw new UserError('不支援的操作');
    $img = text_in(post('image_path'), '圖片路徑', 255, false);
    if ($img !== '' && !preg_match('#^(img/[\w.\-]+|https://\S+)$#u', $img)) throw new UserError('圖片路徑請用 img/檔名 或 https:// 網址');
    $v = [int_in(post('category_id'), '分類', 1), text_in(post('name'), '名稱', 50), text_in(post('description'), '描述', 255, false), text_in(post('name_en'), '英文名稱', 100, false), text_in(post('description_en'), '英文描述', 255, false), $img === '' ? null : $img,
        int_in(post('price'), '定價', 0, 99999), int_in(post('stock'), '庫存', 0, 99999), isset($_POST['is_active']) ? 1 : 0, isset($_POST['is_drink']) ? 1 : 0, isset($_POST['allergens_checked']) ? 1 : 0];
    $alg = array_map(fn($a) => int_in($a, '過敏原', 1), array_unique(is_array($_POST['allergens'] ?? null) ? array_filter($_POST['allergens'], 'is_string') : []));
    $stock = 7; // $v 裡庫存的位置
    $old = $id ? int_in(post('old_stock'), '原庫存', 0) : 0;
    guard('餐點名稱重複，或分類、過敏原不存在', fn() => transaction(function () use ($id, $v, $alg, $stock, $old) {
        if ($id) {
            $now = q('SELECT stock FROM menu_items WHERE item_id=? FOR UPDATE', [$id])->fetchColumn();
            if ($now === false) throw new UserError('找不到這個餐點');
            // 編輯期間可能有人點餐：沒改庫存就保留最新值，有改就請管理者重新確認
            if ($v[$stock] === $old) $v[$stock] = (int)$now;
            elseif ((int)$now !== $old) throw new UserError("編輯期間庫存已從 {$old} 變成 {$now}，這次修改沒有儲存，請重新修改");
        }
        if ($id) q('UPDATE menu_items SET category_id=?, name=?, description=?, name_en=?, description_en=?, image_path=?, price=?, stock=?, is_active=?, is_drink=?, allergens_checked=? WHERE item_id=?', [...$v, $id]);
        else q('INSERT INTO menu_items (category_id,name,description,name_en,description_en,image_path,price,stock,is_active,is_drink,allergens_checked) VALUES (?,?,?,?,?,?,?,?,?,?,?)', $v);
        $item = $id ?: (int)db()->lastInsertId();
        q('DELETE FROM menu_item_allergens WHERE item_id=?', [$item]);
        foreach ($alg as $a) q('INSERT INTO menu_item_allergens (item_id, allergen_id) VALUES (?,?)', [$item, $a]);
    }));
    return '菜單已儲存';
});
$cats = q('SELECT c.*, COUNT(m.item_id) AS n FROM menu_categories c LEFT JOIN menu_items m USING (category_id) GROUP BY c.category_id ORDER BY sort_order')->fetchAll();
$e = $id ? q('SELECT * FROM menu_items WHERE item_id=?', [$id])->fetch() : null;
$form = $e || isset($_GET['new']);
$e = $e ?: ['item_id' => 0, 'category_id' => 0, 'name' => '', 'description' => '', 'name_en' => '', 'description_en' => '', 'image_path' => '', 'price' => '', 'stock' => 0, 'is_active' => 1, 'is_drink' => 0, 'allergens_checked' => 0];
$has = $id ? q('SELECT allergen_id FROM menu_item_allergens WHERE item_id=?', [$id])->fetchAll(PDO::FETCH_COLUMN) : [];
admin_top('菜單', 'menu');
if ($form): ?>
<main><form method="post" class="card"><h2><?= $e['item_id'] ? '修改餐點　' . h($e['name']) : '新增餐點' ?></h2><?= csrf_field() ?><input type="hidden" name="do" value="save"><input type="hidden" name="old_stock" value="<?= h($e['stock']) ?>">
<div class="form"><label class="field">名稱<input name="name" required maxlength="50" value="<?= h($e['name']) ?>"></label>
<label class="field">分類<select name="category_id"><?php foreach ($cats as $c): ?><option value="<?= $c['category_id'] ?>"<?= $c['category_id'] == $e['category_id'] ? ' selected' : '' ?>><?= h($c['name']) ?></option><?php endforeach ?></select></label>
<label class="field">價格<input name="price" type="number" min="0" max="99999" required value="<?= h($e['price'] === '' ? '' : (int)$e['price']) ?>"></label>
<label class="field">庫存<input name="stock" type="number" min="0" max="99999" required value="<?= h($e['stock']) ?>"></label>
<label class="field all">介紹<input name="description" maxlength="255" value="<?= h($e['description']) ?>"></label>
<div class="switch all"><label><input type="checkbox" name="is_active"<?= $e['is_active'] ? ' checked' : '' ?>>上架</label><label><input type="checkbox" name="is_drink"<?= $e['is_drink'] ? ' checked' : '' ?>>含飲料（點餐時選溫度與甜度）</label></div>
<fieldset class="all"><legend>可能過敏原</legend><?php foreach (q('SELECT * FROM allergens ORDER BY sort_order') as $a): ?><label><input type="checkbox" name="allergens[]" value="<?= $a['allergen_id'] ?>"<?= in_array($a['allergen_id'], $has) ? ' checked' : '' ?>><?= h($a['name']) ?></label><?php endforeach ?></fieldset>
<p class="all"><label><input type="checkbox" name="allergens_checked"<?= $e['allergens_checked'] ? ' checked' : '' ?>>已確認過敏原（沒勾的話，菜單會顯示「請洽店員」）</label></p>
<details class="all"<?= $e['item_id'] ? '' : ' open' ?>><summary>英文與圖片</summary><div class="form"><label class="field">英文名稱（沒填就顯示中文）<input name="name_en" maxlength="100" value="<?= h($e['name_en']) ?>"></label>
<label class="field">英文介紹<input name="description_en" maxlength="255" value="<?= h($e['description_en']) ?>"></label>
<label class="field all">圖片（先把檔案放進 public/img，再填 img/檔名）<input name="image_path" maxlength="255" value="<?= h($e['image_path']) ?>"></label></div></details></div>
<div class="acts"><button class="btn">儲存</button><a class="btn plain" href="menu.php">取消</a></div></form></main></body></html>
<?php exit; endif ?>
<main><div class="title"><h2>餐點</h2><a class="btn" href="?new">新增餐點</a></div>
<section class="scroll"><table><tr><th>餐點</th><th>分類</th><th class="num">價格</th><th class="num">庫存</th><th>狀態</th><th></th></tr>
<?php foreach (q('SELECT m.*, c.name AS cat FROM menu_items m JOIN menu_categories c USING (category_id) ORDER BY c.sort_order, m.item_id') as $m): ?><tr<?= $m['is_active'] ? '' : ' class="gone"' ?>><td><?= h($m['name']) ?></td><td><?= h($m['cat']) ?></td><td class="num"><?= money($m['price']) ?></td><td class="num"><?= $m['stock'] > 0 ? $m['stock'] : '售完' ?></td><td><?= $m['is_active'] ? '上架' : '下架' ?></td><td class="num"><a class="btn plain" href="?id=<?= $m['item_id'] ?>">修改</a></td></tr><?php endforeach ?></table></section>
<section><h2>分類</h2><?php foreach ([...$cats, ['category_id' => '', 'name' => '', 'name_en' => '', 'sort_order' => count($cats), 'n' => 0]] as $c): ?><form method="post" class="acts cat"><?= csrf_field() ?><input type="hidden" name="do" value="cat"><input type="hidden" name="category" value="<?= $c['category_id'] ?>">
<label class="field">順序<input name="sort_order" type="number" min="0" max="999" required value="<?= h($c['sort_order']) ?>"></label><label class="field">名稱<input name="name" required maxlength="30" value="<?= h($c['name']) ?>"></label><label class="field">英文名稱<input name="name_en" maxlength="60" value="<?= h($c['name_en']) ?>"></label><button class="btn plain"><?= $c['category_id'] === '' ? '新增分類' : '儲存' ?></button></form><?php endforeach ?></section></main></body></html>
