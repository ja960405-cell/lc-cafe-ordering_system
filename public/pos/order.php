<?php
// 單張訂單：看內容、改狀態、取消。改價、會員、用券和收款都在點餐畫面
require __DIR__ . '/../../src/pos.php';
$me = require_staff();
$id = (int)($_GET['id'] ?? 0);
handle_post("order.php?id=$id", function ($do) use ($id, $me) {
    switch ($do) {
        case 'cancel': cancel_order($id); return '訂單已取消，庫存和優惠券已退回；已收的款項標為已退款';
        case 'preparing': case 'ready': case 'completed': advance_order($id, $do, (int)$me['employee_id']); return '狀態已更新';
    }
    throw new UserError('不支援的操作');
});
$o = order_find($id);
pos_top($o ? "訂單 #$id" : '找不到訂單', '訂單', 'order');
if (!$o) { echo '<main><p>找不到這張訂單。</p></main></body></html>'; exit; }
$paid = paid($id); $left = $o['total'] - $paid;
$open = !in_array($o['status'], ['completed', 'cancelled'], true);
$next = ['pending' => ['preparing', '接單'], 'preparing' => ['ready', '製作完成'], 'ready' => ['completed', '完成訂單']][$o['status']] ?? null;
?>
<main><div class="title"><h2>訂單 #<?= $id ?>　<span class="status s-<?= $o['status'] ?>"><?= STATUS_NAMES[$o['status']] ?></span></h2>
<div class="acts"><?php if ($next && ($next[0] !== 'completed' || $left <= 0)) echo act($next[0], $next[1]);
if ($open && $left > 0): ?><a class="btn hot" href="index.php?<?= $o['seat_code'] ? 'seat=' . rawurlencode($o['seat_code']) : "order=$id" ?>">結帳</a><?php endif;
if ($open) echo act('cancel', $paid > 0 ? '取消並退款' : '取消訂單', [], 'danger', $paid > 0 ? '這張訂單已收款。確定取消，並把已收的 ' . money($paid) . ' 標成已退款？' : '確定取消這張訂單？'); ?></div></div>
<?php order_view($o) ?></main></body></html>
