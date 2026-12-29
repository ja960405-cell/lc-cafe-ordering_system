<?php
// 帳務：某一天的收款總額、逐筆付款紀錄、當天成立的訂單
require __DIR__ . '/../../src/admin.php';
require_admin();
$day = is_string($_GET['day'] ?? null) ? $_GET['day'] : ''; $d = DateTime::createFromFormat('!Y-m-d', $day);
if (!$d || $d->format('Y-m-d') !== $day) $day = date('Y-m-d');
$rows = q('SELECT o.*, s.seat_code, m.name AS member_name, e.name AS employee_name FROM orders o LEFT JOIN seats s USING (seat_id) LEFT JOIN members m USING (member_id) LEFT JOIN employees e USING (employee_id)
    WHERE o.created_at>=? AND o.created_at<? + INTERVAL 1 DAY ORDER BY order_id DESC', [$day, $day])->fetchAll();
// 付款要逐筆列出：訂單可能是前幾天成立的，只看當天的訂單會對不上
$log = q('SELECT p.*, pm.name FROM payments p JOIN payment_methods pm USING (payment_method_id) WHERE p.paid_at>=? AND p.paid_at<? + INTERVAL 1 DAY ORDER BY p.payment_id DESC', [$day, $day])->fetchAll();
$by = []; foreach ($log as $p) if ($p['status'] === 'paid') $by[$p['name']] = ($by[$p['name']] ?? 0) + $p['amount'];
admin_top('帳務', 'index');
?>
<main><div class="title"><form class="acts"><label class="field">日期<input type="date" name="day" value="<?= h($day) ?>"></label><button class="btn">查詢</button></form></div>
<div class="stats"><p>當日收款<b><?= money(array_sum($by)) ?></b></p><?php foreach ($by as $n => $a): ?><p><?= h($n) ?><b><?= money($a) ?></b></p><?php endforeach ?></div>
<section class="scroll"><h2>付款紀錄</h2><table><tr><th>交易序號</th><th>時間</th><th>訂單</th><th>付款方式</th><th>狀態</th><th class="num">金額</th></tr>
<?php foreach ($log as $p): ?><tr<?= $p['status'] === 'refunded' ? ' class="gone"' : '' ?>><td><?= h($p['transaction_no']) ?></td><td><?= substr($p['paid_at'], 11, 5) ?></td><td><a href="order.php?id=<?= $p['order_id'] ?>">#<?= $p['order_id'] ?></a></td><td><?= h($p['name']) ?></td><td><?= $p['status'] === 'refunded' ? '已退款' : '已付款' ?></td><td class="num"><?= money($p['amount']) ?></td></tr><?php endforeach; if (!$log): ?><tr><td colspan="6">這天沒有收款</td></tr><?php endif ?></table></section>
<section class="scroll"><h2>當天的訂單</h2><table><tr><th>訂單</th><th>時間</th><th>類型</th><th>會員</th><th>點餐員工</th><th>狀態</th><th class="num">總額</th></tr>
<?php foreach ($rows as $o): ?><tr<?= $o['status'] === 'cancelled' ? ' class="gone"' : '' ?>><td><a href="order.php?id=<?= $o['order_id'] ?>">#<?= $o['order_id'] ?></a></td><td><?= substr($o['created_at'], 11, 5) ?></td><td><?= $o['seat_code'] ? '內用 ' . h($o['seat_code']) : '外帶' ?></td><td><?= h($o['member_name'] ?? '—') ?></td><td><?= h($o['employee_name'] ?? '—') ?></td><td><?= STATUS_NAMES[$o['status']] ?></td><td class="num"><?= money($o['total']) ?></td></tr><?php endforeach; if (!$rows): ?><tr><td colspan="7">這天沒有訂單</td></tr><?php endif ?></table></section></main></body></html>
