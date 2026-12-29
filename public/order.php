<?php
// 顧客查看自己的訂單（只能看這支手機送出的）
require __DIR__ . '/../src/bootstrap.php';
require __DIR__ . '/../src/orders.php';
$id = (int)($_GET['id'] ?? 0);
$me = device_hash();
$o = $me ? q('SELECT o.*, s.seat_code FROM orders o LEFT JOIN seats s USING (seat_id) WHERE order_id=? AND device_hash=?', [$id, $me])->fetch() : null;
page_top($o ? T('訂單 #%s', $id) : T('找不到訂單'), '', 'menu');
if (!$o) { http_response_code(404); echo '<main><p class="flash err">' . T('找不到這張訂單，請洽櫃台。') . '</p><a class="btn" href="index.php">' . T('回菜單') . '</a></main></body></html>'; exit; }
$live = in_array($o['status'], ['pending', 'preparing', 'ready'], true);
$sum = subtotal($id);
?>
<?php if ($live): ?><script>setTimeout(() => location.reload(), 10000)</script><?php endif ?>
<?php $back = shop_query($o['seat_code'], $o['seat_code'] === null); shop_top($o['seat_code'] ? T('內用　桌號 %s', $o['seat_code']) : T('外帶'), '<a class="btn" href="detail.php' . h($o['seat_code'] !== null ? $back : "?order=$id") . '">' . T('點餐明細') . '</a>') ?>
<main class="narrow"><div><h2><?= T('訂單 #%s', $id) ?> <small style="display:inline"><?= h(substr($o['created_at'], 0, 16)) ?></small></h2><p class="status s-<?= $o['status'] ?>"><?= T(STATUS_NAMES[$o['status']]) ?></p></div>
<?php if ($o['status'] === 'pending'): ?><p><?= T('訂單已送出，等店員接單。這一頁會自動更新。') ?></p><?php endif ?>
<?php if ($o['pickup_at']): ?><p class="pickup"><?= T('取餐時間') ?> <b><?= h(pickup_text($o['pickup_at'])) ?></b></p><?php endif ?>
<table><?php foreach (order_lines($id) as $l): ?><tr><td><?= h(L($l, 'name')) ?> × <?= $l['quantity'] ?><small><?= h(options_text($l['customization'])) ?></small></td><td class="num"><?= money($l['quantity'] * $l['unit_price']) ?></td></tr><?php endforeach ?>
<?php if ($sum != $o['total']): ?><tr><td><?= T('折扣') ?></td><td class="num">−<?= money($sum - $o['total']) ?></td></tr><?php endif ?>
<tr class="total"><td><?= T('應付') ?></td><td class="num"><?= money($o['total']) ?></td></tr></table>
<?php if ($o['note'] !== ''): ?><p><?= h(T('備註：%s', $o['note'])) ?></p><?php endif ?>
<a class="btn" href="index.php<?= h($back) ?>"><?= T('繼續點餐') ?></a></main></body></html>
