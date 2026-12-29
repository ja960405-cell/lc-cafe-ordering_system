<?php
// 收銀規則：整桌結帳、分次收款、優惠券、改價、重複與過期的操作。會建立資料，跑完請重新匯入測試資料。
require __DIR__ . '/../src/bootstrap.php';
require __DIR__ . '/../src/orders.php';
$bad = 0;
function ok(string $n, bool $v, $info = ''): void { global $bad; if (!$v) $bad++; echo $v ? '通過' : '失敗', "  $n", $v ? '' : '  ' . json_encode($info, JSON_UNESCAPED_UNICODE), "\n"; }
function no(string $n, string $want, callable $f): void { try { $f(); ok($n, false, '沒有擋下'); } catch (UserError $e) { ok($n, str_contains($e->getMessage(), $want), $e->getMessage()); } }
function save(array $x): array { return pos_save($x + ['seat' => null, 'orders' => [], 'items' => [], 'note' => '', 'pickup' => null, 'member' => null, 'coupon' => null, 'pay' => null], 2); }
$one = fn(string $sql, ...$a) => q($sql, $a)->fetchColumn();
$item = fn(int $id, int $n = 1, array $x = []) => ['item_id' => $id, 'quantity' => $n, 'customization' => ''] + $x;
$cash = fn(int $n) => ['method' => 1, 'amount' => $n];

// 外帶：點餐、改價、會員、用券、收款一次完成
$r = save(['items' => [$item(2, 2, ['unit_price' => 90]), $item(8)], 'member' => 1, 'coupon' => 2, 'expect' => 279, 'pay' => $cash(279)]); $id = $r['orders'][0];
$o = q('SELECT * FROM orders WHERE order_id=?', [$id])->fetch();
ok('改價加九折：310 折 31', (int)$o['total'] === 279 && $r['left'] === 0 && $o['member_coupon_id'] == 2 && $o['employee_id'] == 2 && $o['status'] === 'preparing', [$o, $r]);
no('同一張券不能再用', '已使用', fn() => save(['items' => [$item(2)], 'member' => 1, 'coupon' => 2, 'expect' => 90]));
no('別人的券', '不屬於', fn() => save(['items' => [$item(2, 3)], 'member' => 1, 'coupon' => 3, 'expect' => 270]));
$n = $one('SELECT COUNT(*) FROM orders'); $s = $one('SELECT stock FROM menu_items WHERE item_id=2');
no('未達最低消費', '最低消費', fn() => save(['items' => [$item(2)], 'member' => 2, 'coupon' => 3, 'expect' => 70]));
no('金額和畫面不同', '變動', fn() => save(['items' => [$item(2)], 'expect' => 95, 'pay' => $cash(95)]));
no('超收', '超過', fn() => save(['items' => [$item(2)], 'expect' => 100, 'pay' => $cash(101)]));
no('沒有這種付款方式', '付款方式', fn() => save(['items' => [$item(2)], 'expect' => 100, 'pay' => ['method' => 99, 'amount' => 100]]));
no('沒有點餐', '還沒有點餐', fn() => save(['expect' => 0]));
no('售完', '只剩 0 份', fn() => save(['items' => [$item(9)], 'expect' => 120]));
ok('失敗的操作不留下訂單，也不扣庫存', $n == $one('SELECT COUNT(*) FROM orders') && $s == $one('SELECT stock FROM menu_items WHERE item_id=2'));
$c = create_order(null, [$item(2, 1, ['unit_price' => 1])], '');
ok('顧客自己送的單價不算數', (int)$one('SELECT total FROM orders WHERE order_id=?', $c) === 100);

// 內用：同桌兩張手機訂單，加點後整桌一起結
$a = create_order(2, [$item(2)], ''); $b = create_order(2, [$item(8, 2)], '');
advance_order($a, 'preparing', 2); advance_order($a, 'ready', 2);
$bill = pos_bill([$a, $b]); ok('整桌總覽', array_column($bill['orders'], 'total') === [100, 260], $bill);
no('畫面少一張新訂單就先擋下', '新的點餐', fn() => save(['seat' => 'A2', 'orders' => [$a], 'expect' => 100, 'pay' => $cash(100)]));
// 滿 200 折 30 要用在 260 那張：100+260+60-30=390
$r = save(['seat' => 'A2', 'orders' => [$a, $b], 'items' => [$item(4)], 'member' => 2, 'coupon' => 3, 'expect' => 390, 'pay' => $cash(150)]);
$row = fn($i) => q('SELECT status, total, member_id, member_coupon_id FROM orders WHERE order_id=?', [$i])->fetch(); [$x, $y, $z] = array_map($row, $r['orders']);
ok('分次收款：先收 150', $r['left'] === 240 && paid($a) === 100 && paid($b) === 50, [$r, paid($a), paid($b)]);
ok('券用在折得到的那張，會員記在整桌', $y['member_coupon_id'] == 3 && (int)$y['total'] === 230 && [$x['member_id'], $y['member_id'], $z['member_id']] == [2, 2, 2], [$x, $y, $z]);
ok('可取餐又付清就結束，收款等於接單', $x['status'] === 'completed' && $y['status'] === 'preparing', [$x, $y]);
no('結束的訂單不能再送', '新的點餐', fn() => save(['seat' => 'A2', 'orders' => [$a, $b], 'expect' => 0]));
$left = open_order_ids(2); $r = save(['seat' => 'A2', 'orders' => $left, 'member' => null, 'expect' => 240, 'pay' => ['method' => 3, 'amount' => 240]]);
ok('剩下的用 LINE Pay 收完', $r['left'] === 0); ok('已開始付款的訂單，會員和券不會被改掉', $row($b)['member_id'] == 2 && $row($b)['member_coupon_id'] == 3, $row($b));
foreach ($left as $i) { advance_order($i, 'ready', 2); advance_order($i, 'completed', 2); }
ok('全部完成後變回空桌', open_order_ids(2) === []);
ok('每筆付款的交易序號都不同', $one('SELECT COUNT(*)-COUNT(DISTINCT transaction_no) FROM payments') == 0);

$r = save(['seat' => 'A1', 'items' => [$item(10)], 'expect' => 0, 'pay' => $cash(0)]); ok('$0 的訂單也能送', $r['left'] === 0 && (int)$one('SELECT COUNT(*) FROM payments WHERE order_id=?', $r['orders'][0]) === 0);
q('UPDATE seats SET is_active=0 WHERE seat_id=5'); no('停用的桌子', '停用', fn() => save(['seat' => 'C1', 'items' => [$item(2)], 'expect' => 100]));
$sum = q('SELECT o.order_id FROM orders o JOIN (SELECT order_id, SUM(quantity*unit_price) s FROM order_items GROUP BY order_id) x USING (order_id) WHERE o.member_coupon_id IS NULL AND o.total<>x.s')->fetchAll();
ok('沒用券的訂單，總額都等於明細加總', !$sum, $sum);
echo "失敗數 $bad\n"; exit($bad ? 1 : 0);
