<?php
// 點餐收銀畫面（照手繪圖）：左邊點餐總覽與功能鍵，右邊分類、餐點、鍵盤、結帳
// 沒有參數＝新的點餐；?seat=A1＝整桌；?order=5＝單張訂單（外帶）
require __DIR__ . '/../../src/pos.php';
$me = require_staff();
$seat = null; $order = null; $ids = [];
if (is_string($_GET['seat'] ?? null)) {
    $s = q('SELECT * FROM seats WHERE seat_code=? AND is_active=1', [$_GET['seat']])->fetch();
    if (!$s) { flash('找不到這個桌號，或這一桌已停用', 'err'); redirect('seats.php'); }
    $seat = $s['seat_code']; $ids = open_order_ids((int)$s['seat_id']);
} elseif (isset($_GET['order'])) {
    $o = q('SELECT o.order_id, o.status, s.seat_code FROM orders o LEFT JOIN seats s USING (seat_id) WHERE order_id=?', [(int)$_GET['order']])->fetch();
    if (!$o || in_array($o['status'], ['completed', 'cancelled'], true)) { flash('找不到這張訂單，或訂單已結束', 'err'); redirect('orders.php'); }
    if ($o['seat_code'] !== null) redirect('index.php?seat=' . rawurlencode($o['seat_code'])); // 內用一律整桌一起結
    $order = (int)$o['order_id']; $ids = [$order];
}
$cats = q('SELECT category_id, name FROM menu_categories ORDER BY sort_order')->fetchAll();
$items = q('SELECT item_id, category_id, name, price, stock, is_drink, image_path FROM menu_items WHERE is_active=1 ORDER BY item_id')->fetchAll();
$cats = array_values(array_filter($cats, fn($c) => in_array($c['category_id'], array_column($items, 'category_id'))));
$busy = q('SELECT DISTINCT seat_id FROM orders WHERE seat_id IS NOT NULL AND status IN ' . OPEN_STATUS)->fetchAll(PDO::FETCH_COLUMN);
$week = ['日', '一', '二', '三', '四', '五', '六'];
$data = [
    'csrf' => csrf(), 'seat' => $seat, 'order' => $order, 'bill' => pos_bill($ids),
    'cats' => array_map(fn($c) => ['id' => (int)$c['category_id'], 'name' => $c['name']], $cats),
    'items' => array_map(fn($i) => ['id' => (int)$i['item_id'], 'cat' => (int)$i['category_id'], 'name' => $i['name'], 'price' => (int)$i['price'], 'stock' => (int)$i['stock'], 'drink' => (bool)$i['is_drink'], 'img' => $i['image_path'] === null ? '' : (str_starts_with($i['image_path'], 'http') ? '' : '../') . $i['image_path']], $items),
    'seats' => array_map(fn($s) => ['code' => $s['seat_code'], 'capacity' => (int)$s['capacity'], 'busy' => in_array($s['seat_id'], $busy)], q('SELECT * FROM seats WHERE is_active=1 ORDER BY seat_code')->fetchAll()),
    'methods' => array_map(fn($m) => ['id' => (int)$m['payment_method_id'], 'name' => $m['name'], 'cash' => $m['channel'] === 'cash'], q('SELECT * FROM payment_methods WHERE is_active=1 ORDER BY payment_method_id')->fetchAll()),
    'slots' => array_map(fn($d, $t) => ['day' => $d, 'label' => date('n/j', strtotime($d)) . '（' . $week[(int)date('w', strtotime($d))] . '）', 'times' => $t], array_keys($s = pickup_slots()), $s),
];
pos_top('點餐', $seat !== null ? "內用　桌號 {$seat}" : ($order ? "外帶　訂單 #{$order}" : '新的點餐'), 'index', 'till');
?>
<main class="desk">
<section class="left" aria-label="點餐總覽">
<div class="info"><p>會員：<b id="who">未登入</b></p><p>交易時間：<b id="clock"></b></p></div>
<div class="bill" id="bill"></div>
<div class="sums" id="sums" aria-live="polite"></div>
<div class="keys" id="keys"><?php foreach (['member' => '會員', 'custom' => '客製化', 'qty' => '數量', 'coupon' => '優惠券', 'note' => '備註', 'price' => '改價', 'remove' => '刪除', 'clear' => '清空', 'send' => '送單'] as $k => $t): ?><button type="button" data-key="<?= $k ?>"><?= $t ?></button><?php endforeach ?></div>
</section>
<section class="right">
<div class="tabs" id="tabs"></div>
<div class="pane" id="pane"></div>
<p id="err" class="flash err" role="alert" hidden></p>
<div class="foot2"><div class="pad"><p class="show"><span id="label"></span><output id="show"></output></p>
<div class="nums" id="nums"><?php foreach (['7', '8', '9', '⌫', '4', '5', '6', '清除', '1', '2', '3', '00', '0', '確認'] as $n): ?><button type="button" data-n="<?= $n ?>"<?= $n === '確認' ? ' class="ok"' : '' ?>><?= $n === '⌫' ? '退格' : $n ?></button><?php endforeach ?></div></div>
<button type="button" class="go" id="go">結帳</button></div>
</section></main>
<script>window.POS = <?= json_encode($data, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP) ?>;</script>
<script src="../assets/pos.js"></script></body></html>
