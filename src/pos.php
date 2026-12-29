<?php
// POS（櫃台）的登入檢查與頁首；登入頁、表單處理也給後台用（見 admin.php）
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';
require __DIR__ . '/orders.php';
require __DIR__ . '/members.php';

/** 主機代號：每台收銀機可以在自己的 config.local.php 設定 'pos_host'，沒設定就是 A1 */
function pos_host(): string {
    return (string)(config()['pos_host'] ?? 'A1');
}
/** POS 的登入檢查：在職員工都可以用 */
function require_staff(): array { return staff() ?? redirect('login.php'); }
/** 咖啡色橫幅。後台有店名和圖案；POS 不放店名，只寫目前在哪一桌、哪一頁；新的點餐用咖啡杯圖案表示 */
function brand_bar(string $place, string $right = '', bool $brand = false): void {
    echo '<header class="top bar">' . ($brand ? cup() . '<div><h1>L &amp; C Caffee</h1><p class="place" id="place">' . h($place) . '</p></div>' : '<div><h1 id="place">' . ($place === '新的點餐' ? cup() . '<span class="sr">新的點餐</span>' : h($place)) . '</h1></div>') . $right . '</header>';
}
function exit_button(string $label): string { return '<form method="post" action="logout.php">' . csrf_field() . '<button class="btn">' . $label . '</button></form>'; }
/** POS 每一頁的頁首。POS 只有三個畫面：點餐、訂單、座位；放另外兩個的按鈕 */
function pos_top(string $title, string $place, string $now, string $class = 'back'): void {
    page_top($title, '../', 'pos ' . $class);
    $s = '';
    foreach (['index' => '點餐', 'seats' => '座位', 'orders' => '訂單'] as $k => $t) if ($k !== $now) $s .= '<a class="btn" href="' . $k . '.php">' . $t . '</a>';
    brand_bar($place, $s . '<p class="op">主機代號：' . h(pos_host()) . '<br>操作者：' . h(staff()['name'] ?? '') . '</p>' . exit_button('換人登入'));
    show_flash();
}
/** 登入頁。POS 和後台各自登入：$key 是 session 的欄位，$manager 表示只收管理者 */
function login_page(string $key, string $place, string $title, bool $manager): never {
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $e = q('SELECT employee_id, password_hash, is_manager FROM employees WHERE username=? AND is_active=1', [post('username')])->fetch();
        $pw = is_string($_POST['password'] ?? null) ? $_POST['password'] : '';
        $ok = csrf_ok($_POST['csrf'] ?? null) && $e && password_verify($pw, $e['password_hash']);
        if ($ok && (!$manager || $e['is_manager'])) {
            session_regenerate_id(true);
            $_SESSION[$key] = (int)$e['employee_id'];
            redirect('index.php');
        }
        flash($ok ? '後台只有管理者可以登入，點餐收款請用 POS' : '帳號或密碼錯誤', 'err');
        redirect('login.php');
    }
    page_top($title, '../', 'pos login');
    brand_bar($place, '', $manager);
    echo '<main class="narrow"><h2>' . h($title) . '</h2>'; show_flash();
    echo '<form method="post">' . csrf_field() . '<label class="field">帳號<input name="username" required autofocus autocomplete="username"></label>
<label class="field">密碼<input name="password" type="password" required autocomplete="current-password"></label>
<button class="btn hot wide">登入</button></form></main></body></html>';
    exit;
}
/** 登出其中一邊，另一邊不受影響 */
function logout(string ...$keys): never {
    if ($_SERVER['REQUEST_METHOD'] === 'POST' && csrf_ok($_POST['csrf'] ?? null)) { foreach ($keys as $k) unset($_SESSION[$k]); session_regenerate_id(true); }
    redirect('login.php');
}
/** 處理表單：檢查 CSRF、執行、顯示結果，再轉址避免重新整理時重複送出 */
function handle_post(string $back, callable $fn): void {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') return;
    if (!csrf_ok($_POST['csrf'] ?? null)) flash('頁面已過期，請再操作一次', 'err');
    else try { flash($fn(post('do')) ?? '已更新'); }
    catch (UserError $e) { flash($e->getMessage(), 'err'); }
    redirect($back);
}
/** 執行寫入；資料重複或參照不存在時，換成看得懂的訊息 */
function act(string $do, string $label, array $fields = [], string $class = '', string $confirm = ''): string {
    $s = '<form method="post"' . ($confirm ? ' onsubmit="return confirm(\'' . h($confirm) . '\')"' : '') . '>' . csrf_field() . '<input type="hidden" name="do" value="' . h($do) . '">';
    foreach ($fields as $k => $v) $s .= '<input type="hidden" name="' . h($k) . '" value="' . h($v) . '">';
    return $s . '<button class="btn ' . $class . '">' . h($label) . '</button></form>';
}
function coupon_text(array $c): string { return $c['name'] . '（' . coupon_rule($c) . '，' . $c['expires_on'] . ' 到期）'; }
/** 每 15 秒更新；店員剛操作過就先等一下，避免打斷 */
function auto_reload(): string {
    return "<script>let used=0;for(const e of ['pointerdown','keydown'])addEventListener(e,()=>used=Date.now());setInterval(()=>{if(Date.now()-used>14000)location.reload()},15000)</script>";
}
/** 單張訂單的內容（POS 和後台共用） */
function order_find(int $id): array|false {
    return q('SELECT o.*, s.seat_code, m.name AS member_name, m.phone, e.name AS employee_name FROM orders o LEFT JOIN seats s USING (seat_id)
        LEFT JOIN members m USING (member_id) LEFT JOIN employees e USING (employee_id) WHERE order_id=?', [$id])->fetch();
}
function order_view(array $o): void {
    $id = (int)$o['order_id']; $sum = subtotal($id); $coupon = order_coupon($id); ?>
<div class="split"><section class="card scroll"><h2>點餐明細</h2><table><tr><th>餐點</th><th class="num">數量</th><th class="num">單價</th><th class="num">小計</th></tr>
<?php foreach (order_lines($id) as $l): ?><tr><td><?= h($l['name']) ?><small><?= h($l['customization']) ?></small></td><td class="num"><?= $l['quantity'] ?></td><td class="num"><?= money($l['unit_price']) ?></td><td class="num"><?= money($l['quantity'] * $l['unit_price']) ?></td></tr><?php endforeach ?>
<?php if ($sum != $o['total']): ?><tr><td colspan="3">合計</td><td class="num"><?= money($sum) ?></td></tr><tr><td colspan="3"><?= h($coupon['name'] ?? '折扣') ?></td><td class="num">−<?= money($sum - $o['total']) ?></td></tr><?php endif ?>
<tr class="total"><td colspan="3">總額</td><td class="num"><?= money($o['total']) ?></td></tr></table></section>
<div class="stack"><section class="card"><dl class="facts">
<dt>類型</dt><dd><?= $o['seat_code'] ? '內用　桌號 ' . h($o['seat_code']) : '外帶' ?></dd>
<dt>點餐時間</dt><dd><?= h(substr($o['created_at'], 0, 16)) ?></dd>
<?php if ($o['pickup_at']): ?><dt>取餐時間</dt><dd><?= h(pickup_text($o['pickup_at'])) ?></dd><?php endif ?><?php if ($o['pickup_surname'] !== null): ?><dt>取餐人</dt><dd><?= h(pickup_person($o)) ?></dd><?php endif ?>
<dt>會員</dt><dd><?= $o['member_id'] ? h($o['member_name'] . '　' . $o['phone']) : '非會員' ?></dd>
<dt>點餐員工</dt><dd><?= h($o['employee_name'] ?? '尚未接單') ?></dd>
<?php if ($o['note'] !== ''): ?><dt>備註</dt><dd><?= h($o['note']) ?></dd><?php endif ?></dl></section>
<section class="card"><h2>付款</h2><table><?php foreach (q('SELECT p.*, pm.name FROM payments p JOIN payment_methods pm USING (payment_method_id) WHERE order_id=? ORDER BY payment_id', [$id]) as $p): ?><tr><td><?= h($p['name']) ?><?= $p['status'] === 'refunded' ? '（已退款）' : '' ?><small><?= h(substr($p['paid_at'], 0, 16)) ?>　序號 <?= h($p['transaction_no']) ?></small></td><td class="num"><?= money($p['amount']) ?></td></tr><?php endforeach ?>
<?php if ($o['status'] !== 'cancelled'): ?><tr class="total"><td>未收</td><td class="num"><?= money($o['total'] - paid($id)) ?></td></tr><?php endif ?></table></section></div></div><?php }
