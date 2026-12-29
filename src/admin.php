<?php
// 後台（店長管理）的登入檢查與頁首。和 POS 是兩個入口：public/admin/ 與 public/pos/
declare(strict_types=1);
require __DIR__ . '/pos.php';

function admin(): ?array {
    if (empty($_SESSION['admin_id'])) return null;
    static $me = false;
    if ($me === false) $me = q('SELECT employee_id, name FROM employees WHERE employee_id=? AND is_active=1 AND is_manager=1', [$_SESSION['admin_id']])->fetch() ?: null;
    return $me;
}
function require_admin(): array { return admin() ?? redirect('login.php'); }
/** 後台頁首＋左側選單 */
function admin_top(string $title, string $now): void {
    page_top($title . '｜後台', '../', 'pos back admin');
    brand_bar('店家後台', '<p class="op">' . h(admin()['name']) . '</p>' . exit_button('登出'), true);
    echo '<nav class="side" aria-label="後台功能">';
    foreach (['index' => '帳務', 'menu' => '菜單', 'coupons' => '優惠券', 'members' => '會員', 'employees' => '員工', 'settings' => '設定'] as $k => $t) echo '<a href="' . $k . '.php"' . ($k === $now ? ' class="on" aria-current="page"' : '') . '>' . $t . '</a>';
    echo '</nav>';
    show_flash();
}
