<?php
// 查一張訂單的紀錄（只能看）。接單、收款、取消都在 POS
require __DIR__ . '/../../src/admin.php';
require_admin();
$id = (int)($_GET['id'] ?? 0); $o = order_find($id);
admin_top($o ? "訂單 #$id" : '找不到訂單', 'index');
if (!$o) { echo '<main><p>找不到這張訂單。</p></main></body></html>'; exit; }
?>
<main><div class="title"><h2>訂單 #<?= $id ?>　<span class="status s-<?= $o['status'] ?>"><?= STATUS_NAMES[$o['status']] ?></span></h2></div>
<?php order_view($o) ?></main></body></html>
