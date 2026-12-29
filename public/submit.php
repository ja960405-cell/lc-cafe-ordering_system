<?php
// 接收購物車（JSON），建立訂單
require __DIR__ . '/../src/bootstrap.php';
require __DIR__ . '/../src/orders.php';
header('Content-Type: application/json; charset=utf-8');
function reply(int $code, array $d): never { http_response_code($code); echo json_encode($d, JSON_UNESCAPED_UNICODE); exit; }
$in = json_decode(file_get_contents('php://input'), true);
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !is_array($in)) reply(400, ['error' => T('請求格式錯誤')]);
if (!csrf_ok($in['csrf'] ?? null)) reply(403, ['error' => T('頁面已過期，請重新整理')]);
$key = is_string($in['key'] ?? null) ? $in['key'] : '';
$byStaff = !empty($in['staff']);
if ($byStaff) lang('zh');
if ($byStaff && !staff()) reply(403, ['error' => '請重新登入 POS']);
$stay = !$byStaff && ($in['seat'] ?? null) !== null; // 顧客內用：留在菜單，跳出「已送出訂單」
$go = function (int $id) use ($byStaff, $stay, $in): never {
    if ($stay) { $_SESSION['just_sent'] = $in['seat']; reply(200, ['stay' => true]); }
    reply(200, ['url' => $byStaff ? "pos/order.php?id=$id" : "detail.php?order=$id"]);
};
if ($key !== '' && isset($_SESSION['submitted'][$key])) $go($_SESSION['submitted'][$key]); // 重複送出：回傳同一張單
try {
    $seatId = null;
    if (($in['seat'] ?? null) !== null) {
        $seatId = is_string($in['seat']) ? q('SELECT seat_id FROM seats WHERE seat_code=? AND is_active=1', [$in['seat']])->fetchColumn() : false;
        if (!$seatId) throw new UserError(T('找不到這個桌號'));
    }
    $note = is_string($in['note'] ?? null) ? trim($in['note']) : '';
    // 顧客外帶一定要選取餐時間；店員代點可留空，表示現場等候
    $at = $seatId !== null || ($byStaff && empty($in['pickup'])) ? null : pickup_in($in['pickup'] ?? null);
    $id = create_order($seatId, is_array($in['items'] ?? null) ? $in['items'] : [], $note, $byStaff ? (int)staff()['employee_id'] : null, $byStaff ? null : device_hash(true), $at);
} catch (UserError $e) { reply(422, ['error' => $e->getMessage()]); }
catch (Throwable $e) { error_log((string)$e); reply(500, ['error' => T('系統忙碌，訂單沒有送出，請再試一次')]); }
$_SESSION['submitted'][$key] = $id;
if (!$byStaff && !$stay) flash(T('訂單已送出，等店員接單。'));
$go($id);
