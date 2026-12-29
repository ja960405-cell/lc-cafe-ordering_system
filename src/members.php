<?php
// 會員：資料檢查、優惠券說明（POS 和後台共用），以及顧客在網頁登入、加入
declare(strict_types=1);

function guard(string $msg, callable $fn): void {
    try { $fn(); } catch (PDOException $e) { if ($e->getCode() === '23000') throw new UserError($msg); throw $e; }
}
/** 會員資料檢查：手機、姓名、生日（可不填） */
function member_in(string $phone, string $name, string $b): array {
    $phone = preg_replace('/[\s-]/u', '', $phone);
    if (!preg_match('/^09\d{8}$/D', $phone)) throw new UserError(T('手機請輸入 09 開頭的 10 位數字'));
    $d = DateTime::createFromFormat('!Y-m-d', $b);
    if ($b !== '' && (!$d || $d->format('Y-m-d') !== $b || $d > new DateTime())) throw new UserError(T('生日格式不正確'));
    return [$phone, text_in($name, '姓名', 50), $b === '' ? null : $b];
}
function coupon_rule(array $c): string {
    $off = $c['discount_type'] === 'amount' ? T('折 %s', money($c['discount_value'])) : T('折 %s', (int)$c['discount_value'] . '%');
    return $off . ($c['min_spend'] > 0 ? T('，滿 %s', money($c['min_spend'])) : '');
}

/** 目前在網頁登入的會員；沒登入是 null */
function web_member(): ?array {
    $id = $_SESSION['web_member_id'] ?? null;
    return $id ? (q('SELECT * FROM members WHERE member_id=?', [$id])->fetch() ?: null) : null;
}
function web_sign_in(int $id): void { session_regenerate_id(true); $_SESSION['web_member_id'] = $id; }
/** 密碼：8 到 72 個字元；選填時留空回傳 null。只存雜湊值 */
function password_in($pw, bool $required = true): ?string {
    $pw = is_string($pw) ? $pw : '';
    if ($pw === '' && !$required) return null;
    if (strlen($pw) < 8 || strlen($pw) > 72) throw new UserError(T('密碼要 8 到 72 個字元'));
    return password_hash($pw, PASSWORD_DEFAULT);
}
/**
 * 用手機和密碼登入。不管哪裡不對，都只顯示「密碼錯誤」，不透露這支手機是不是會員。
 * 同一支手機連續錯 5 次就鎖 10 分鐘，這段時間打對也不能登入
 */
function web_login(string $phone, $pw): void {
    $phone = preg_replace('/[\s-]/u', '', $phone);
    $f = sys_get_temp_dir() . '/lc_login_' . hash('sha256', $phone);
    $n = is_file($f) && filemtime($f) > time() - 600 ? (int)file_get_contents($f) : 0;
    $m = $n < 5 ? q('SELECT member_id, password_hash FROM members WHERE phone=?', [$phone])->fetch() : null;
    if (!$m || $m['password_hash'] === null || !is_string($pw) || !password_verify($pw, $m['password_hash'])) {
        if ($n < 5) file_put_contents($f, $n + 1, LOCK_EX);
        throw new UserError(T('密碼錯誤'));
    }
    if ($n) unlink($f);
    web_sign_in((int)$m['member_id']);
}
/** 在網頁加入會員 */
function web_join(string $phone, string $name, string $birthday, $pw, $again): void {
    $row = member_in($phone, name_in($name, T('請填寫姓名'), 50), $birthday);
    $hash = password_in($pw);
    if ($pw !== $again) throw new UserError(T('兩次輸入的密碼不一樣'));
    guard(T('這支手機已經是會員，請直接登入'), fn() => q('INSERT INTO members (phone,name,birthday,password_hash) VALUES (?,?,?,?)', [...$row, $hash]));
    web_sign_in((int)db()->lastInsertId());
}
