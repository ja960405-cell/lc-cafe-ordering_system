<?php
// 網頁會員：先登入才看得到自己的資料和優惠券；?join 是加入會員
require __DIR__ . '/../src/bootstrap.php';
require __DIR__ . '/../src/orders.php';
require __DIR__ . '/../src/members.php';
lang();
$join = isset($_GET['join']);
$safe = safe_to_sign_in();
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $do = post('do');
    try {
        if (!csrf_ok($_POST['csrf'] ?? null)) throw new UserError(T('頁面已過期，請重新整理'));
        if ($do === 'logout') unset($_SESSION['web_member_id']);
        elseif (!$safe) throw new UserError(T('為了保護密碼，會員登入只能用 https 開頭的加密網址。'));
        elseif ($do === 'join') web_join(post('phone'), post('name'), post('birthday'), $_POST['password'] ?? '', $_POST['again'] ?? '');
        else web_login(post('phone'), $_POST['password'] ?? '');
    } catch (UserError $e) {
        flash($e->getMessage(), 'err');
        $_SESSION['member_form'] = ['phone' => post('phone'), 'name' => post('name'), 'birthday' => post('birthday')]; // 填過的不用重打，密碼除外
        redirect($do === 'join' ? 'member.php?join' : 'member.php');
    }
    redirect('member.php');
}
$m = web_member();
$old = $_SESSION['member_form'] ?? []; unset($_SESSION['member_form']);
page_top(T('會員'), '', 'menu browse');
web_top(T('會員'), 'member.php');
?>
<main class="narrow member">
<?php show_flash(); if ($m): $coupons = usable_coupons((int)$m['member_id']); ?>
<section><h2><?= h(T('%s，您好', $m['name'])) ?></h2><dl><dt><?= T('手機') ?></dt><dd><?= h($m['phone']) ?></dd><?php if ($m['birthday']): ?><dt><?= T('生日') ?></dt><dd><?= h($m['birthday']) ?></dd><?php endif ?></dl></section>
<section><h2><?= T('可用的優惠券') ?></h2><?php if (!$coupons): ?><p class="muted"><?= T('目前沒有可用的優惠券。') ?></p><?php else: ?><ul class="coupons"><?php foreach ($coupons as $c): ?><li><b><?= h($c['name']) ?></b><span><?= h(coupon_rule($c)) ?></span><small><?= T('%s 到期', h($c['expires_on'])) ?></small></li><?php endforeach ?></ul><?php endif ?>
<p class="muted"><?= T('在櫃台結帳時報手機號碼，就可以使用。') ?></p></section>
<form method="post"><?= csrf_field() ?><input type="hidden" name="do" value="logout"><button class="btn plain wide"><?= T('登出') ?></button></form>
<?php elseif (!$safe): ?><h2><?= T('會員登入') ?></h2><p><?= T('為了保護密碼，會員登入只能用 https 開頭的加密網址。') ?></p>
<?php else: ?>
<form method="post" action="member.php<?= $join ? '?join' : '' ?>"><h2><?= $join ? T('加入會員') : T('會員登入') ?></h2><?= csrf_field() ?><input type="hidden" name="do" value="<?= $join ? 'join' : 'login' ?>">
<?php if ($join): ?><?= name_hint('name') ?><label class="field"><?= T('姓名') ?><input name="name" data-name required maxlength="50" autocomplete="name" value="<?= h($old['name'] ?? '') ?>"></label><?php endif ?>
<label class="field"><?= T('手機') ?><input name="phone" type="tel" inputmode="numeric" required pattern="09[0-9]{8}" maxlength="10" title="<?= T('手機請輸入 09 開頭的 10 位數字') ?>" autocomplete="tel-national" value="<?= h($old['phone'] ?? '') ?>"></label>
<?php if ($join): ?><label class="field"><?= T('生日（可不填）') ?><input name="birthday" type="date" max="<?= date('Y-m-d') ?>" autocomplete="bday" value="<?= h($old['birthday'] ?? '') ?>"></label><?php endif ?>
<label class="field"><?= $join ? T('密碼（至少 8 個字）') : T('密碼') ?><input name="password" type="password" required<?= $join ? ' minlength="8"' : '' ?> maxlength="72" autocomplete="<?= $join ? 'new' : 'current' ?>-password"></label>
<?php if ($join): ?><label class="field"><?= T('再輸入一次密碼') ?><input name="again" type="password" required minlength="8" maxlength="72" autocomplete="new-password"></label><?php endif ?>
<button class="btn hot wide"><?= $join ? T('加入會員') : T('登入') ?></button></form>
<p class="ask"><?php if ($join): ?><?= T('已經是會員了嗎？') ?> <a href="member.php"><?= T('回去登入') ?></a><?php else: ?><?= T('還沒有加入會員嗎？') ?> <a href="member.php?join"><?= T('點擊加入！') ?></a><?php endif ?></p>
<?php endif ?>
</main><?php if (!$m && $join): ?><script src="assets/name.js"></script><?php endif ?></body></html>
