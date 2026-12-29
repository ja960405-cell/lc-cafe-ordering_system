<?php
// 訂單的所有規則都集中在這裡，顧客端和 POS 端共用
declare(strict_types=1);

// 外帶取餐：營業時間、最快幾分鐘後可取、每幾分鐘一格、最多預訂到幾天後（要改就改這裡）
const PICKUP_OPEN = '08:00', PICKUP_CLOSE = '20:00', PICKUP_PREP = 15, PICKUP_STEP = 10, PICKUP_DAYS = 2;
/** 可選的取餐時間：['2026-12-26' => ['08:00', '08:10', ...], ...]；當天已打烊就從隔天開始 */
function pickup_slots(?int $now = null): array {
    $now ??= time(); $out = []; $step = PICKUP_STEP * 60;
    for ($d = 0; $d <= PICKUP_DAYS; $d++) {
        $day = date('Y-m-d', strtotime("+$d day", $now));
        $from = max(strtotime("$day " . PICKUP_OPEN), (int)ceil(($now + PICKUP_PREP * 60) / $step) * $step);
        for ($t = $from; $t <= strtotime("$day " . PICKUP_CLOSE); $t += $step) $out[$day][] = date('H:i', $t);
    }
    return $out;
}
/** 檢查顧客選的取餐時間；多給 5 分鐘寬限，避免選完再送出就過期 */
function pickup_in($v): string {
    if (!is_string($v) || !preg_match('/^(\d{4}-\d\d-\d\d) (\d\d:\d\d)$/', $v, $m)) throw new UserError(T('請選擇取餐時間'));
    foreach ([0, 300] as $late) if (in_array($m[2], pickup_slots(time() - $late)[$m[1]] ?? [], true)) return $v;
    throw new UserError(T('這個取餐時間已經不能選了，請重新整理後再選一次'));
}
/** 12/26（六）08:10 */
function pickup_text(string $at): string {
    $t = strtotime($at);
    return lang() === 'en' ? date('D n/j, H:i', $t) : date('n/j', $t) . '（' . ['日', '一', '二', '三', '四', '五', '六'][(int)date('w', $t)] . '）' . date('H:i', $t);
}
/** 儲存外帶取餐人，取餐時核對用 */
function set_pickup_person(int $oid, string $surname, string $sex, string $phone3): void {
    $surname = name_in($surname, T('請填寫姓氏'), 20);
    if (!in_array($sex, ['M', 'F'], true)) throw new UserError(T('請選擇性別'));
    if (!preg_match('/^[0-9]{3}$/D', $phone3)) throw new UserError(T('電話末三碼要是 3 個數字'));
    q('UPDATE orders SET pickup_surname=?, pickup_sex=?, pickup_phone3=? WHERE order_id=? AND seat_id IS NULL', [$surname, $sex, $phone3, $oid]);
}
/** POS 顯示用：王（男）末三碼 123 */
function pickup_person(array $o): string { return $o['pickup_surname'] === null ? '' : "{$o['pickup_surname']}（" . ($o['pickup_sex'] === 'M' ? '男' : '女') . "）末三碼 {$o['pickup_phone3']}"; }
/** 顧客端「點餐明細」的對象：?seat=A1 是整桌；?order=5 是外帶的單張訂單（只有送單的手機能看）。找不到就回傳 null */
function bill(?string $me): ?array {
    if (is_string($_GET['seat'] ?? null)) {
        if (!q('SELECT 1 FROM seats WHERE seat_code=?', [$_GET['seat']])->fetch()) return null;
        // 同桌所有人「還沒結束」的訂單，加上這支手機在這一桌的舊訂單（別人的舊訂單不顯示，以免看到上一組客人的）
        $all = q("SELECT o.*, s.seat_code FROM orders o JOIN seats s USING (seat_id)
            WHERE s.seat_code=? AND (o.device_hash=? OR o.status IN ('pending','preparing','ready')) ORDER BY o.order_id DESC LIMIT 50", [$_GET['seat'], $me ?? ''])->fetchAll();
        $b = ['seat' => $_GET['seat'], 'query' => '?seat=' . rawurlencode($_GET['seat']), 'menu' => '?seat=' . rawurlencode($_GET['seat'])];
    } else {
        $all = q('SELECT o.*, NULL AS seat_code FROM orders o WHERE order_id=? AND device_hash=? AND seat_id IS NULL', [(int)($_GET['order'] ?? 0), $me ?? ''])->fetchAll();
        if (!$all) return null;
        $b = ['seat' => null, 'query' => '?order=' . $all[0]['order_id'], 'menu' => '?mode=takeout'];
    }
    $live = array_values(array_filter($all, fn($o) => in_array($o['status'], ['pending', 'preparing', 'ready'], true)));
    $total = (int)array_sum(array_column($live, 'total')); $paid = array_sum(array_map(fn($o) => paid((int)$o['order_id']), $live));
    return $b + ['live' => $live, 'past' => array_values(array_filter($all, fn($o) => !in_array($o, $live, true))), 'paid' => $paid, 'left' => $total - $paid];
}
/** 建立訂單。$items = [['item_id'=>, 'quantity'=>, 'customization'=>], ...]；價格一律以資料庫為準 */
function create_order(?int $seatId, array $items, string $note, ?int $employeeId = null, ?string $deviceHash = null, ?string $pickupAt = null): int {
    if (!$items) throw new UserError(T('購物車是空的'));
    if (count($items) > 50) throw new UserError(T('一次最多 50 列餐點'));
    $rows = []; $need = [];
    foreach ($items as $it) {
        if (!is_array($it)) throw new UserError(T('餐點資料格式錯誤'));
        $id = int_in($it['item_id'] ?? null, '餐點編號', 1);
        $n = int_in($it['quantity'] ?? null, '數量', 1, 99);
        $c = $it['customization'] ?? '';
        // 單價一律用資料庫的定價；只有店員（POS）可以逐列改價
        $p = $employeeId !== null && isset($it['unit_price']) ? int_in($it['unit_price'], '單價', 0, 99999) : null;
        $rows[] = [$id, $n, text_in(is_string($c) ? trim($c) : '', '客製化內容', 100, false), $p];
        $need[$id] = ($need[$id] ?? 0) + $n;
    }
    $note = text_in($note, '備註', 200, false);
    ksort($need); // 固定鎖定順序，避免兩張單互相等待
    return transaction(function () use ($seatId, $rows, $need, $note, $employeeId, $deviceHash, $pickupAt) {
        $price = [];
        foreach ($need as $id => $n) {
            $m = q('SELECT name, name_en, price, stock, is_active FROM menu_items WHERE item_id=? FOR UPDATE', [$id])->fetch();
            if (!$m || !$m['is_active']) throw new UserError(T('有餐點已下架，請重新整理菜單'));
            if ($m['stock'] < $n) throw new UserError(T('「%s」只剩 %s 份', L($m, 'name'), $m['stock']));
            q('UPDATE menu_items SET stock=stock-? WHERE item_id=?', [$n, $id]);
            $price[$id] = $m['price'];
        }
        q('INSERT INTO orders (seat_id, employee_id, status, note, device_hash, pickup_at) VALUES (?,?,?,?,?,?)', [$seatId, $employeeId, $employeeId ? 'preparing' : 'pending', $note, $deviceHash, $seatId === null ? $pickupAt : null]);
        $oid = (int)db()->lastInsertId();
        foreach ($rows as [$id, $n, $c, $p])
            q('INSERT INTO order_items (order_id,item_id,quantity,unit_price,customization) VALUES (?,?,?,?,?)', [$oid, $id, $n, $p ?? $price[$id], $c]);
        recalc_total($oid);
        return $oid;
    });
}
function subtotal(int $oid): int {
    return (int)q('SELECT COALESCE(SUM(quantity*unit_price),0) FROM order_items WHERE order_id=?', [$oid])->fetchColumn();
}
function discount(int $subtotal, ?array $c): int {
    if (!$c) return 0;
    return $c['discount_type'] === 'amount' ? min($subtotal, (int)$c['discount_value']) : (int)round($subtotal * $c['discount_value'] / 100);
}
function order_coupon(int $oid): ?array {
    return q('SELECT c.*, mc.member_coupon_id, mc.expires_on FROM orders o JOIN member_coupons mc ON mc.member_coupon_id=o.member_coupon_id
        JOIN coupons c ON c.coupon_id=mc.coupon_id WHERE o.order_id=?', [$oid])->fetch() ?: null;
}
/** orders.total 是衍生資料：明細、單價或用券有變動時都要呼叫 */
function recalc_total(int $oid): void {
    $sum = subtotal($oid); $c = order_coupon($oid);
    if ($c && $sum < $c['min_spend']) throw new UserError("未達「{$c['name']}」的最低消費 " . money($c['min_spend']) . '，請先取消用券');
    q('UPDATE orders SET total=? WHERE order_id=?', [$sum - discount($sum, $c), $oid]);
}
function paid(int $oid): int {
    return (int)q('SELECT COALESCE(SUM(amount),0) FROM payments WHERE order_id=? AND status=\'paid\'', [$oid])->fetchColumn();
}
/** 鎖定訂單後再修改，避免兩位店員同時操作 */
function lock_order(int $oid): array {
    return q('SELECT * FROM orders WHERE order_id=? FOR UPDATE', [$oid])->fetch() ?: throw new UserError('找不到這張訂單');
}
function lock_editable(int $oid): array {
    $o = lock_order($oid);
    if (in_array($o['status'], ['completed', 'cancelled'], true)) throw new UserError('這張訂單已結束，不能修改');
    if (paid($oid) > 0) throw new UserError('這張訂單已開始付款，不能再修改金額或會員');
    return $o;
}
function advance_order(int $oid, string $to, int $employeeId): void {
    transaction(function () use ($oid, $to, $employeeId) {
        $o = lock_order($oid);
        $from = ['preparing' => 'pending', 'ready' => 'preparing', 'completed' => 'ready'][$to] ?? null;
        if ($from === null || $o['status'] !== $from) throw new UserError('訂單狀態已被更新，請重新確認');
        if ($to === 'completed' && paid($oid) < $o['total']) throw new UserError('還沒付清，不能完成訂單');
        q('UPDATE orders SET status=?, employee_id=COALESCE(employee_id,?) WHERE order_id=?', [$to, $employeeId, $oid]);
    });
}
function cancel_order(int $oid): void {
    transaction(function () use ($oid) {
        $o = lock_order($oid);
        if (in_array($o['status'], ['completed', 'cancelled'], true)) throw new UserError('這張訂單已結束，不能取消');
        q("UPDATE payments SET status='refunded' WHERE order_id=? AND status='paid'", [$oid]); // 已收的錢標成已退款，紀錄保留供對帳
        // 退回庫存；券改回 NULL 就能再用
        q('UPDATE menu_items m JOIN (SELECT item_id, SUM(quantity) n FROM order_items WHERE order_id=? GROUP BY item_id) x USING (item_id) SET m.stock=m.stock+x.n', [$oid]);
        q("UPDATE orders SET status='cancelled', member_coupon_id=NULL WHERE order_id=?", [$oid]);
        recalc_total($oid);
    });
}
function set_price(int $oid, int $lineId, int $price): void {
    transaction(function () use ($oid, $lineId, $price) {
        lock_editable($oid);
        if (!q('SELECT 1 FROM order_items WHERE order_item_id=? AND order_id=?', [$lineId, $oid])->fetch()) throw new UserError('找不到這列餐點');
        q('UPDATE order_items SET unit_price=? WHERE order_item_id=?', [$price, $lineId]);
        recalc_total($oid);
    });
}
function set_member(int $oid, ?string $phone): void {
    transaction(function () use ($oid, $phone) {
        lock_editable($oid);
        $id = null;
        if ($phone !== null) {
            $id = q('SELECT member_id FROM members WHERE phone=?', [$phone])->fetchColumn();
            if (!$id) throw new UserError('查無這支手機的會員');
        }
        q('UPDATE orders SET member_id=?, member_coupon_id=NULL WHERE order_id=?', [$id, $oid]);
        recalc_total($oid);
    });
}
function usable_coupons(int $memberId): array {
    return q('SELECT mc.member_coupon_id, mc.expires_on, c.* FROM member_coupons mc JOIN coupons c USING (coupon_id)
        LEFT JOIN orders o ON o.member_coupon_id=mc.member_coupon_id
        WHERE mc.member_id=? AND mc.expires_on>=CURDATE() AND o.order_id IS NULL ORDER BY mc.expires_on', [$memberId])->fetchAll();
}
function set_coupon(int $oid, ?int $mcId): void {
    transaction(function () use ($oid, $mcId) {
        $o = lock_editable($oid);
        if ($mcId !== null) {
            if (!$o['member_id']) throw new UserError('請先帶入會員');
            if (!in_array($mcId, array_column(usable_coupons((int)$o['member_id']), 'member_coupon_id'), false))
                throw new UserError('這張券不屬於這位會員、已過期或已使用');
        }
        try { q('UPDATE orders SET member_coupon_id=? WHERE order_id=?', [$mcId, $oid]); }
        catch (PDOException $e) { if ($e->getCode() === '23000') throw new UserError('這張券剛剛已被使用'); throw $e; }
        recalc_total($oid);
    });
}
function add_payment(int $oid, int $methodId, int $amount): void {
    transaction(function () use ($oid, $methodId, $amount) {
        $o = lock_order($oid);
        if (!in_array($o['status'], ['preparing', 'ready'], true)) throw new UserError('接單後才能收款');
        $left = $o['total'] - paid($oid);
        if ($amount > $left) throw new UserError('收款金額超過未付的 ' . money($left));
        if (!q('SELECT 1 FROM payment_methods WHERE payment_method_id=? AND is_active=1', [$methodId])->fetch()) throw new UserError('請選擇付款方式');
        q('INSERT INTO payments (order_id,payment_method_id,amount,transaction_no) VALUES (?,?,?,?)', [$oid, $methodId, $amount, bin2hex(random_bytes(8))]);
        $pid = (int)db()->lastInsertId(); // 交易序號＝日期＋付款流水號，不會重複
        q('UPDATE payments SET transaction_no=? WHERE payment_id=?', [date('Ymd') . '-' . str_pad((string)$pid, 6, '0', STR_PAD_LEFT), $pid]);
    });
}
function order_lines(int $oid): array {
    return q('SELECT oi.*, m.name, m.name_en, m.price AS list_price FROM order_items oi JOIN menu_items m USING (item_id) WHERE order_id=? ORDER BY order_item_id', [$oid])->fetchAll();
}

// ── POS 收銀 ──────────────────────────────────────────────
const OPEN_STATUS = "('pending','preparing','ready')";
/** 一桌還沒結束的訂單編號（由小到大） */
function open_order_ids(int $seatId, bool $lock = false): array {
    return array_map('intval', q('SELECT order_id FROM orders WHERE seat_id=? AND status IN ' . OPEN_STATUS . ' ORDER BY order_id' . ($lock ? ' FOR UPDATE' : ''), [$seatId])->fetchAll(PDO::FETCH_COLUMN));
}
function member_info(?int $id): ?array {
    $m = $id ? q('SELECT member_id, name, phone FROM members WHERE member_id=?', [$id])->fetch() : null;
    return $m ? ['id' => (int)$m['member_id'], 'name' => $m['name'], 'phone' => $m['phone']] : null;
}
/** 收銀畫面左側「點餐總覽」要的資料。已開始付款的訂單會鎖住，不能再改價或換會員 */
function pos_bill(array $ids): array {
    $orders = []; $member = null; $coupon = null; $coupons = [];
    foreach ($ids as $id) {
        $o = q('SELECT * FROM orders WHERE order_id=?', [$id])->fetch(); $paid = paid($id);
        $orders[] = ['id' => $id, 'status' => STATUS_NAMES[$o['status']], 'note' => $o['note'], 'pickup' => $o['pickup_at'] ? pickup_text($o['pickup_at']) : '', 'person' => pickup_person($o),
            'subtotal' => subtotal($id), 'total' => (int)$o['total'], 'paid' => $paid, 'locked' => $paid > 0,
            'lines' => array_map(fn($l) => ['id' => (int)$l['order_item_id'], 'name' => $l['name'], 'quantity' => (int)$l['quantity'], 'price' => (int)$l['unit_price'], 'list' => (int)$l['list_price'], 'customization' => $l['customization']], order_lines($id))];
        $member ??= member_info($o['member_id'] === null ? null : (int)$o['member_id']);
        if ($paid === 0 && ($c = order_coupon($id))) { $coupon = (int)$c['member_coupon_id']; $coupons[] = $c; } // 這張單正在用的券也要能重選
    }
    return ['orders' => $orders, 'member' => $member, 'coupon' => $coupon, 'coupons' => coupon_list($member['id'] ?? null, $coupons)];
}
function coupon_list(?int $memberId, array $using = []): array {
    return array_map(fn($c) => ['id' => (int)$c['member_coupon_id'], 'name' => $c['name'], 'type' => $c['discount_type'], 'value' => (int)$c['discount_value'], 'min' => (int)$c['min_spend'], 'expires' => $c['expires_on']],
        [...$using, ...($memberId ? usable_coupons($memberId) : [])]);
}
/**
 * 送單或收款，全部在同一個交易完成，任何一步不行就整筆不算。
 * $x：seat 桌號或 null、orders 畫面上看到的訂單、items 新加的餐點、note、pickup、member、coupon、
 *     expect 畫面上的應收金額、pay 為 null（只送單）或 ['method' => 付款方式, 'amount' => 這次收多少]
 */
function pos_save(array $x, int $emp): array {
    return transaction(function () use ($x, $emp) {
        $seatId = null;
        if ($x['seat'] !== null) {
            $seatId = q('SELECT seat_id FROM seats WHERE seat_code=? AND is_active=1', [$x['seat']])->fetchColumn();
            if (!$seatId) throw new UserError('找不到這個桌號，或這一桌已停用');
            $seatId = (int)$seatId;
            // 整桌一起結：畫面打開後客人又加點，就要先讓店員看到
            if ($x['orders'] && open_order_ids($seatId, true) !== $x['orders']) throw new UserError('這一桌剛剛有新的點餐或變動，請再確認一次');
        }
        $all = [];
        foreach ($x['orders'] as $id) {
            $o = lock_order($id);
            if (in_array($o['status'], ['completed', 'cancelled'], true)) throw new UserError("訂單 #{$id} 已結束，請重新確認");
            $all[] = $id;
        }
        if ($x['items']) $all[] = create_order($seatId, $x['items'], $x['note'], $emp, null, $x['pickup']);
        if (!$all) throw new UserError('還沒有點餐');
        // 會員記在這次所有還沒付款的訂單上；一張券只能用在一張訂單，選折最多的那張
        $edit = array_values(array_filter($all, fn($id) => paid($id) === 0));
        if ($x['member'] !== null && !member_info($x['member'])) throw new UserError('找不到這位會員');
        foreach ($edit as $id) { q('UPDATE orders SET member_id=?, member_coupon_id=NULL WHERE order_id=?', [$x['member'], $id]); recalc_total($id); }
        if ($x['coupon'] !== null) {
            $c = q('SELECT c.* FROM member_coupons mc JOIN coupons c USING (coupon_id) WHERE mc.member_coupon_id=?', [$x['coupon']])->fetch() ?: throw new UserError('找不到這張優惠券');
            $best = null; $max = 0;
            foreach ($edit as $id) { $s = subtotal($id); if ($s >= $c['min_spend'] && ($d = discount($s, $c)) > $max) { $max = $d; $best = $id; } }
            if ($best === null) throw new UserError("未達「{$c['name']}」的最低消費 " . money($c['min_spend']) . '（單張訂單計算）');
            set_coupon($best, $x['coupon']);
        }
        $due = fn() => array_sum(array_map(fn($id) => (int)q('SELECT total FROM orders WHERE order_id=?', [$id])->fetchColumn() - paid($id), $all));
        $left = $due();
        if ($left !== $x['expect']) throw new UserError('金額剛剛有變動（現在是 ' . money($left) . '），請再確認一次');
        if ($x['pay'] !== null) {
            $rest = $x['pay']['amount'];
            if ($rest > $left) throw new UserError('收款金額超過應收的 ' . money($left));
            if ($rest < 1 && $left > 0) throw new UserError('請輸入收款金額');
            foreach ($all as $id) {
                $o = lock_order($id);
                if ($o['status'] === 'pending') advance_order($id, 'preparing', $emp); // 收了款就等於接單
                $a = min($rest, (int)$o['total'] - paid($id));
                if ($a > 0) { add_payment($id, $x['pay']['method'], $a); $rest -= $a; }
                // 餐點都給了、錢也付清，就直接結束，桌子才會變回空位
                if ($o['status'] === 'ready' && paid($id) >= $o['total']) advance_order($id, 'completed', $emp);
            }
            $left = $due();
        }
        return ['orders' => $all, 'left' => $left];
    });
}
