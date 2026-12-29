<?php
// 收銀畫面用的資料介面：讀取訂單、查會員、改單價、送單與收款（都是 JSON）
require __DIR__ . '/../../src/pos.php';
header('Content-Type: application/json; charset=utf-8');
function reply(int $code, array $d): never { http_response_code($code); echo json_encode($d, JSON_UNESCAPED_UNICODE); exit; }
$me = staff() ?? reply(401, ['error' => '請重新登入 POS']);
$in = json_decode(file_get_contents('php://input'), true);
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !is_array($in)) reply(400, ['error' => '請求格式錯誤']);
if (!csrf_ok($in['csrf'] ?? null)) reply(403, ['error' => '頁面已過期，請重新整理']);
$opt = fn(string $k, string $label) => ($in[$k] ?? null) === null ? null : int_in($in[$k], $label, 1);
$seat = is_string($in['seat'] ?? null) ? $in['seat'] : null;
$bill = function () use ($in, $seat): array {
    if ($seat !== null) {
        $id = q('SELECT seat_id FROM seats WHERE seat_code=?', [$seat])->fetchColumn() ?: throw new UserError('找不到這個桌號');
        return pos_bill(open_order_ids((int)$id));
    }
    return pos_bill(isset($in['order']) ? [int_in($in['order'], '訂單編號', 1)] : []);
};
try {
    switch ($in['do'] ?? '') {
        case 'load': reply(200, $bill());
        case 'member':
            $phone = preg_replace('/\D/', '', is_string($in['phone'] ?? null) ? $in['phone'] : '');
            $id = q('SELECT member_id FROM members WHERE phone=?', [$phone])->fetchColumn();
            reply(200, $id ? ['member' => member_info((int)$id), 'coupons' => coupon_list((int)$id)] : ['member' => null]);
        case 'price':
            $line = int_in($in['line'] ?? null, '明細編號', 1);
            $oid = (int)q('SELECT order_id FROM order_items WHERE order_item_id=?', [$line])->fetchColumn();
            set_price($oid, $line, int_in($in['price'] ?? null, '單價', 0, 99999));
            reply(200, $bill());
        case 'save':
            // 重複按下：同一次操作只算一次，直接回傳上次的結果
            $key = is_string($in['key'] ?? null) ? $in['key'] : '';
            if ($key === '') throw new UserError('請求格式錯誤');
            if (isset($_SESSION['saved'][$key])) reply(200, $_SESSION['saved'][$key]);
            $pay = $in['pay'] ?? null; $at = $in['pickup'] ?? null;
            $r = pos_save([
                'seat' => $seat, 'orders' => array_map(fn($i) => int_in($i, '訂單編號', 1), is_array($in['orders'] ?? null) ? array_values($in['orders']) : []),
                'items' => is_array($in['items'] ?? null) ? $in['items'] : [], 'note' => is_string($in['note'] ?? null) ? trim($in['note']) : '',
                'pickup' => $at === null ? null : pickup_in($at), 'member' => $opt('member', '會員'), 'coupon' => $opt('coupon', '優惠券'), 'expect' => int_in($in['expect'] ?? null, '應收金額', 0, 99999999),
                'pay' => is_array($pay) ? ['method' => int_in($pay['method'] ?? null, '付款方式', 1), 'amount' => int_in($pay['amount'] ?? null, '收款金額', 0, 99999999)] : null,
            ], (int)$me['employee_id']);
            $_SESSION['saved'] = array_slice($_SESSION['saved'] ?? [], -20, null, true) + [$key => $r];
            reply(200, $r);
    }
    throw new UserError('不支援的操作');
} catch (UserError $e) { reply(422, ['error' => $e->getMessage()]); }
catch (Throwable $e) { error_log((string)$e); reply(500, ['error' => '系統忙碌，這次沒有存檔，請再按一次']); }
