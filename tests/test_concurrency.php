<?php
// 兩類同時操作：20 人搶最後 5 份庫存、10 人同時收同一張單的款。會建立資料，跑完請重新匯入測試資料。
require __DIR__ . '/../src/bootstrap.php';
require __DIR__ . '/../src/orders.php';
if (($argv[1] ?? '') === 'worker') {
    try { $argv[2] === 'order' ? create_order(null, [['item_id' => 9, 'quantity' => 1]], '') : add_payment((int)$argv[3], 1, 60); echo 'OK'; }
    catch (UserError $e) { echo 'NO'; }
    exit;
}
function run(int $n, array $args): int {
    $ps = [];
    for ($i = 0; $i < $n; $i++) { $ps[] = [proc_open([PHP_BINARY, __FILE__, 'worker', ...$args], [1 => ['pipe', 'w']], $pipes), $pipes[1]]; }
    $ok = 0; foreach ($ps as [$p, $o]) { $ok += stream_get_contents($o) === 'OK'; proc_close($p); }
    return $ok;
}
q('UPDATE menu_items SET stock=5 WHERE item_id=9');
$a = run(20, ['order']); $stock = (int)q('SELECT stock FROM menu_items WHERE item_id=9')->fetchColumn();
q("UPDATE orders SET status='preparing' WHERE order_id=4");
$b = run(10, ['pay', '4']);
echo ($a === 5 && $stock === 0 ? '通過' : '失敗') . "  20 人搶 5 份：成功 $a 筆，剩餘庫存 $stock\n" . ($b === 1 && paid(4) === 60 ? '通過' : '失敗') . "  10 人同時收款：成功 $b 筆\n";
exit($a === 5 && $stock === 0 && $b === 1 ? 0 : 1);
