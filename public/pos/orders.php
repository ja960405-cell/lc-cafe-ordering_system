<?php
// 訂單：待接單 → 製作中 → 可取餐
require __DIR__ . '/../../src/pos.php';
$me = require_staff();
handle_post('orders.php', function ($do) use ($me) {
    $id = int_in(post('id'), '訂單編號', 1);
    advance_order($id, $do, (int)$me['employee_id']);
    return "訂單 #{$id}：" . STATUS_NAMES[$do];
});
$cols = ['pending' => [], 'preparing' => [], 'ready' => []];
foreach (q("SELECT o.*, s.seat_code, (SELECT COALESCE(SUM(amount),0) FROM payments p WHERE p.order_id=o.order_id AND p.status='paid') AS paid
    FROM orders o LEFT JOIN seats s USING (seat_id) WHERE o.status IN ('pending','preparing','ready') ORDER BY COALESCE(o.pickup_at, o.created_at), o.order_id") as $o) $cols[$o['status']][] = $o;
$next = ['pending' => ['preparing', '接單'], 'preparing' => ['ready', '製作完成'], 'ready' => ['completed', '完成訂單']];
pos_top('訂單', '訂單', 'orders');
?>
<main><div class="board"><?php foreach ($cols as $st => $list): ?><section<?= $list ? '' : ' class="none"' ?>><h2><?= STATUS_NAMES[$st] ?>　<?= count($list) ?></h2>
<?php foreach ($list as $o): $left = $o['total'] - $o['paid']; ?><article class="card">
<div class="row"><h3><a href="order.php?id=<?= $o['order_id'] ?>">#<?= $o['order_id'] ?></a>　<?= $o['seat_code'] ? '內用 ' . h($o['seat_code']) : '外帶' ?></h3><small><?= date('n/j H:i', strtotime($o['created_at'])) ?></small></div>
<?php if ($o['pickup_at']): ?><p><b>取餐 <?= h(pickup_text($o['pickup_at'])) ?></b></p><?php endif ?><?php if ($o['pickup_surname'] !== null): ?><p><?= h(pickup_person($o)) ?></p><?php endif ?>
<ul><?php foreach (order_lines((int)$o['order_id']) as $l): ?><li><?= h($l['name']) ?> × <?= $l['quantity'] ?><small><?= h($l['customization']) ?></small></li><?php endforeach ?></ul>
<?php if ($o['note'] !== ''): ?><p>備註：<?= h($o['note']) ?></p><?php endif ?>
<p><?= $left > 0 ? '<span class="unpaid">未收 ' . money($left) . '</span>' : '已付清 ' . money($o['total']) ?></p>
<div class="acts"><?php if ($st !== 'ready' || $left <= 0) echo act($next[$st][0], $next[$st][1], ['id' => $o['order_id']]);
if ($left > 0): ?><a class="btn plain" href="index.php?<?= $o['seat_code'] ? 'seat=' . rawurlencode($o['seat_code']) : 'order=' . $o['order_id'] ?>">結帳</a><?php endif ?></div></article>
<?php endforeach; if (!$list): ?><p class="muted">目前沒有訂單</p><?php endif ?></section><?php endforeach ?></div></main><?= auto_reload() ?></body></html>
