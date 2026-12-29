<?php
// 座位狀況：有未結束訂單就是用餐中，不另外存狀態。點一桌就進收銀畫面
require __DIR__ . '/../../src/pos.php';
require_staff();
$rows = q("SELECT s.*, COUNT(o.order_id) AS n, COALESCE(SUM(o.total - (SELECT COALESCE(SUM(p.amount),0) FROM payments p WHERE p.order_id=o.order_id AND p.status='paid')),0) AS due, MIN(o.created_at) AS since
    FROM seats s LEFT JOIN orders o ON o.seat_id=s.seat_id AND o.status IN " . OPEN_STATUS . ' GROUP BY s.seat_id ORDER BY s.seat_code')->fetchAll();
$on = array_filter($rows, fn($s) => $s['is_active']); $busy = count(array_filter($on, fn($s) => $s['n'] > 0));
pos_top('座位', '座位', 'seats');
?>
<main><div class="title"><h2>座位狀況</h2><p>空桌 <b><?= count($on) - $busy ?></b>　用餐中 <b><?= $busy ?></b></p></div>
<div class="tables"><?php foreach ($rows as $s): if (!$s['is_active']): ?><div class="table shut"><b><?= h($s['seat_code']) ?></b><span>停用</span></div>
<?php else: ?><a class="table<?= $s['n'] ? ' busy' : '' ?>" href="index.php?seat=<?= rawurlencode($s['seat_code']) ?>"><b><?= h($s['seat_code']) ?></b><span><?= $s['n'] ? '用餐中' : '空桌' ?></span><small><?= $s['n'] ? date('H:i', strtotime($s['since'])) . ' 開始　' . ($s['due'] > 0 ? '未收 ' . money($s['due']) : '已付清') : $s['capacity'] . ' 人座' ?></small></a><?php endif; endforeach ?></div></main><?= auto_reload() ?></body></html>
