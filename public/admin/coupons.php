<?php
// 優惠券的種類。發給哪位會員在「會員」頁；這裡看發了幾張、用了幾張
require __DIR__ . '/../../src/admin.php';
require_admin();
$id = (int)($_GET['id'] ?? 0);
handle_post('coupons.php', function ($do) use ($id) {
    if ($do !== 'save') throw new UserError('不支援的操作');
    $t = post('discount_type'); if (!in_array($t, ['amount', 'percent'], true)) throw new UserError('請選擇折扣方式');
    $v = [text_in(post('name'), '名稱', 50), $t, int_in(post('discount_value'), '折扣', 1, $t === 'percent' ? 100 : 99999), int_in(post('min_spend'), '最低消費', 0, 99999)];
    // 已經有訂單用過就不能改折扣，否則舊訂單的金額會對不上
    if ($id && q('SELECT 1 FROM orders o JOIN member_coupons mc USING (member_coupon_id) WHERE mc.coupon_id=? LIMIT 1', [$id])->fetch()) {
        $old = q('SELECT discount_type, discount_value, min_spend FROM coupons WHERE coupon_id=?', [$id])->fetch();
        if ([$old['discount_type'], (int)$old['discount_value'], (int)$old['min_spend']] !== array_slice($v, 1)) throw new UserError('這種券已經有人用過，不能改折扣或最低消費，請另外新增一種');
    }
    guard('優惠券名稱重複', fn() => $id ? q('UPDATE coupons SET name=?, discount_type=?, discount_value=?, min_spend=? WHERE coupon_id=?', [...$v, $id]) : q('INSERT INTO coupons (name,discount_type,discount_value,min_spend) VALUES (?,?,?,?)', $v));
    return '優惠券已儲存';
});
$e = $id ? q('SELECT * FROM coupons WHERE coupon_id=?', [$id])->fetch() : null;
admin_top('優惠券', 'coupons');
?>
<main><div class="title"><h2>優惠券</h2><?php if (!$e && !isset($_GET['new'])): ?><a class="btn" href="?new">新增優惠券</a><?php endif ?></div>
<?php if ($e || isset($_GET['new'])): ?><form method="post" class="card"><h2><?= $e ? '修改　' . h($e['name']) : '新增優惠券' ?></h2><?= csrf_field() ?><input type="hidden" name="do" value="save"><div class="form">
<label class="field">名稱<input name="name" required maxlength="50" value="<?= h($e['name'] ?? '') ?>"></label>
<label class="field">折扣方式<select name="discount_type"><option value="amount">折抵金額（元）</option><option value="percent"<?= ($e['discount_type'] ?? '') === 'percent' ? ' selected' : '' ?>>折掉百分之幾（九折填 10）</option></select></label>
<label class="field">折扣<input name="discount_value" type="number" min="1" max="99999" required value="<?= h($e['discount_value'] ?? '') ?>"></label>
<label class="field">最低消費（沒有就填 0）<input name="min_spend" type="number" min="0" max="99999" required value="<?= h($e['min_spend'] ?? 0) ?>"></label></div><div class="acts"><button class="btn">儲存</button><a class="btn plain" href="coupons.php">取消</a></div></form><?php endif ?>
<section class="scroll"><table><tr><th>名稱</th><th>折扣</th><th class="num">已發</th><th class="num">已使用</th><th></th></tr>
<?php foreach (q('SELECT c.*, COUNT(mc.member_coupon_id) AS n, COUNT(o.order_id) AS used FROM coupons c LEFT JOIN member_coupons mc USING (coupon_id) LEFT JOIN orders o ON o.member_coupon_id=mc.member_coupon_id GROUP BY c.coupon_id ORDER BY c.coupon_id') as $c): ?><tr><td><?= h($c['name']) ?></td><td><?= h(coupon_rule($c)) ?></td><td class="num"><?= $c['n'] ?> 張</td><td class="num"><?= $c['used'] ?> 張</td><td class="num"><a class="btn plain" href="?id=<?= $c['coupon_id'] ?>">修改</a></td></tr><?php endforeach ?></table></section>
<p class="muted">要發券給會員，請到「會員」點選那位會員。</p></main></body></html>
