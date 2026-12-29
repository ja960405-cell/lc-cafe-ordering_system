<?php
// 每一頁共用：連線、session、安全檢查、小工具
declare(strict_types=1);
date_default_timezone_set('Asia/Taipei');

/** 可以直接顯示給使用者看的錯誤 */
class UserError extends RuntimeException {}

const STATUS_NAMES = ['pending' => '待接單', 'preparing' => '製作中', 'ready' => '可取餐', 'completed' => '已完成', 'cancelled' => '已取消'];

ini_set('display_errors', '0'); // 錯誤內容只寫進伺服器紀錄，不顯示在網頁上
ini_set('log_errors', '1');

/** 這台電腦自己的設定（config.local.php，不進 Git） */
function config(): array {
    static $c = null;
    $file = __DIR__ . '/../config.local.php';
    return $c ??= is_file($file) ? require $file : [];
}
function db(): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;
    $c = config();
    $pdo = new PDO(
        getenv('LC_DB_DSN') ?: ($c['dsn'] ?? 'mysql:host=127.0.0.1;dbname=lc_caffee;charset=utf8mb4'),
        getenv('LC_DB_USER') ?: ($c['user'] ?? 'lc_dev'),
        getenv('LC_DB_PASS') ?: ($c['pass'] ?? ''),
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false]
    );
    $pdo->exec("SET time_zone = '+08:00'");
    return $pdo;
}
/** 執行 SQL，參數一律用 ? 綁定，避免 SQL injection */
function q(string $sql, array $args = []): PDOStatement {
    $s = db()->prepare($sql);
    $s->execute($args);
    return $s;
}
/** 在交易內執行；任何一步失敗就全部還原。已經在交易裡時，由最外層決定送出或還原 */
function transaction(callable $fn) {
    if (db()->inTransaction()) return $fn();
    db()->beginTransaction();
    try { $r = $fn(); db()->commit(); return $r; }
    catch (Throwable $e) { if (db()->inTransaction()) db()->rollBack(); throw $e; }
}
function h($v): string { return htmlspecialchars((string)$v, ENT_QUOTES, 'UTF-8'); }
function money($v): string { return '$' . number_format((float)$v); }
function post(string $k): string { $v = $_POST[$k] ?? ''; return is_string($v) ? trim($v) : ''; }
/** 讀取整數欄位，格式或範圍不對就報錯 */
function int_in($v, string $label, int $min, int $max = 1000000): int {
    $n = is_array($v) ? false : filter_var($v, FILTER_VALIDATE_INT, ['options' => ['min_range' => $min, 'max_range' => $max]]);
    if ($n === false) throw new UserError("{$label}要是 {$min} 到 {$max} 的整數");
    return $n;
}
function text_in(string $v, string $label, int $max, bool $required = true): string {
    if ($required && $v === '') throw new UserError("請填寫{$label}");
    if (mb_strlen($v) > $max) throw new UserError("{$label}不能超過 {$max} 個字");
    return $v;
}
function redirect(string $url): never { header("Location: $url"); exit; }
function flash(?string $msg = null, string $type = 'ok'): ?array {
    if ($msg !== null) { $_SESSION['flash'] = [$type, $msg]; return null; }
    $f = $_SESSION['flash'] ?? null; unset($_SESSION['flash']); return $f;
}
function csrf(): string { return $_SESSION['csrf'] ??= bin2hex(random_bytes(16)); }
function csrf_field(): string { return '<input type="hidden" name="csrf" value="' . csrf() . '">'; }
function csrf_ok($t): bool { return is_string($t) && hash_equals(csrf(), $t); }
/** 連線來自這台電腦本身（localhost），資料不會經過網路；經過轉送工具的不算 */
function is_local(): bool { return in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true); }
function is_https(): bool {
    $s = strtolower((string)($_SERVER['HTTPS'] ?? ''));
    return ($s !== '' && $s !== 'off') || (is_local() && ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
}
/** 會員密碼只能走加密連線：要用 https，或在這台電腦上用 localhost 開 */
function safe_to_sign_in(): bool { return is_https() || (is_local() && empty($_SERVER['HTTP_X_FORWARDED_PROTO'])); }
function staff(): ?array {
    if (empty($_SESSION['employee_id'])) return null;
    static $me = false;
    if ($me === false) $me = q('SELECT employee_id, name, job_title, is_manager FROM employees WHERE employee_id=? AND is_active=1', [$_SESSION['employee_id']])->fetch() ?: null;
    return $me;
}
/** 這支手機的識別碼。原始值只放在顧客的 cookie，資料庫存雜湊值 */
function device_hash(bool $create = false): ?string {
    $t = $_COOKIE['lc_device'] ?? null;
    if (!is_string($t) || !preg_match('/^[0-9a-f]{32}$/', $t)) {
        if (!$create) return null;
        $t = $_COOKIE['lc_device'] = bin2hex(random_bytes(16));
    }
    if ($create) setcookie('lc_device', $t, ['expires' => time() + 365 * 86400, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax']);
    return hash('sha256', $t);
}
/** 顧客端語言：zh 或 en。?lang= 切換後記在 cookie；店員代客點餐固定用中文 */
function lang(?string $force = null): string {
    static $l = null;
    if ($force !== null) return $l = $force;
    if ($l !== null) return $l;
    if (isset($_GET['staff']) || preg_match('#/(pos|admin)/#', $_SERVER['SCRIPT_NAME'] ?? '')) return $l = 'zh';
    $l = ($_COOKIE['lc_lang'] ?? '') === 'en' ? 'en' : 'zh';
    $want = $_GET['lang'] ?? null;
    if ($want === 'en' || $want === 'zh') {
        setcookie('lc_lang', $want, ['expires' => time() + 365 * 86400, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax']);
        $q = $_GET; unset($q['lang']); // 切換後轉回同一頁，保留桌號或訂單編號
        redirect(basename($_SERVER['SCRIPT_NAME']) . ($q ? '?' . http_build_query($q) : ''));
    }
    return $l;
}
/** 翻譯介面文字；可帶參數（%s） */
function T(string $zh, ...$args): string {
    static $en = null;
    $s = lang() === 'en' ? (($en ??= require __DIR__ . '/en.php')[$zh] ?? $zh) : $zh;
    return $args ? vsprintf($s, $args) : $s;
}
/** 取資料庫內容的對應語言；英文沒填就用中文 */
function L(array $row, string $col): string { return lang() === 'en' && ($row[$col . '_en'] ?? '') !== '' ? $row[$col . '_en'] : (string)$row[$col]; }
/** 客製化內容固定以中文存檔（廚房看的），顯示時才翻譯 */
function options_text(string $s): string { return lang() === 'en' ? implode(', ', array_map(fn($x) => T($x), explode('、', $s))) : $s; }
/** 店名旁邊的咖啡杯圖示 */
function cup(): string {
    return '<svg viewBox="0 0 32 32" aria-hidden="true"><path class="fill" d="M5 13h18v7a7 7 0 0 1-7 7h-4a7 7 0 0 1-7-7z"/><path d="M23 15h2.5a3.5 3.5 0 0 1 0 7H22.6M10 4.5c-2 2 2 3 0 5M17 4.5c-2 2 2 3 0 5"/></svg>';
}
// 店家的地址與電話（課程範例，虛構的資料）
const SHOP_ADDRESS = '範例市咖啡路 1 號';
const SHOP_PHONE = '(00) 0000-0000';
/** 地址與電話；電腦放在頁首空白處，手機放在菜單頁首下面一行 */
function contact(string $class): string {
    return '<address class="' . $class . '"><span>' . h(T(SHOP_ADDRESS)) . '</span> <span>' . h(T('電話')) . ' ' . SHOP_PHONE . '</span></address>';
}
/** 網頁（菜單、會員、聯絡方式）的頁首，最右邊是三條線選單 */
function web_top(string $place, string $now): void {
    $nav = '<details class="nav" id="nav"><summary aria-label="' . T('選單') . '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18M3 12h18M3 19h18"/></svg></summary><nav>';
    foreach (['member.php' => '會員', 'index.php' => '菜單', 'contact.php' => '聯絡方式'] as $u => $t) $nav .= '<a href="' . $u . '"' . ($u === $now ? ' aria-current="page"' : '') . '>' . T($t) . '</a>';
    shop_top($place, $now === 'contact.php' ? '' : contact('contact'), $nav . '</nav></details><script src="assets/nav.js"></script>');
}
/** 姓名、姓氏只收中文和英文；有其他字元就列出來 */
function name_in(string $v, string $empty, int $max): string {
    if ($v === '') throw new UserError($empty);
    if (preg_match_all('/[^\p{Han}\p{Latin} .\'’-]/u', $v, $m)) throw new UserError(T('非合法字元：%s', implode('　', array_unique($m[0]))));
    if (!preg_match('/^[\p{Han}\p{Latin}]/u', $v) || mb_strlen($v) > $max) throw new UserError(T('姓名只能填中文或英文'));
    return $v;
}
/** 姓名欄上方的小字提示，平常是空的，由 assets/name.js 填 */
function name_hint(string $field): string {
    return '<p class="oops" role="alert" data-hint="' . $field . '" data-text="' . h(T('非合法字元：%s', '')) . '" data-space="' . h(T('空格')) . '"></p>';
}
/** 顧客端頁首 */
function shop_top(string $place, string $right, string $end = ''): void {
    echo '<header class="top bar">' . cup() . '<div><h1>L &amp; C Caffee</h1><p class="place">'
        . h($place) . '</p></div>' . $right . (isset($_GET['staff']) ? '' : lang_button()) . $end . '</header>';
}
function lang_button(): string {
    $to = lang() === 'en' ? 'zh' : 'en'; $q = $_GET; $q['lang'] = $to;
    return '<a class="lang" id="lang" lang="' . ($to === 'en' ? 'en' : 'zh-Hant') . '" href="?' . h(http_build_query($q)) . '" aria-label="' . ($to === 'en' ? 'Switch to English' : '切換成中文') . '">' . ($to === 'en' ? 'EN' : '中') . '</a>';
}
/** 保留桌號或外帶，讓顧客在各頁之間來回時不會遺失 */
function shop_query(?string $seat, bool $takeout): string { return $seat !== null ? '?seat=' . rawurlencode($seat) : ($takeout ? '?mode=takeout' : ''); }
function page_top(string $title, string $root = '', string $class = ''): void {
    echo '<!doctype html><html lang="' . ($root === '' && lang() === 'en' ? 'en' : 'zh-Hant') . '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width' . ($root === '' ? ',initial-scale=1' : '') . '"><title>'
        . h($title) . '｜L & C Caffee</title><link rel="preload" href="' . $root . 'assets/fonts/gensen-tw-m-site.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="' . $root . 'assets/fonts.css"><link rel="stylesheet" href="' . $root . 'assets/style.css">' . ($root === '' ? '' : '<link rel="stylesheet" href="' . $root . 'assets/pos.css">') . '</head><body class="' . $class . '">';
}
function show_flash(): void {
    if ($f = flash()) echo '<p class="flash ' . $f[0] . '" role="status">' . h($f[1]) . '</p>';
}
session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax', 'secure' => is_https()]); // 用 https 時，cookie 也只走加密連線
session_name('lc_caffee');
session_start();
set_exception_handler(function (Throwable $e) {
    error_log((string)$e);
    if (!headers_sent()) http_response_code(500);
    echo '<p style="font:16px sans-serif;padding:2rem">系統忙碌，請稍後再試。</p>';
});
