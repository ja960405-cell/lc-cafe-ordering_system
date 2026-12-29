<?php
// 會員：查詢、新增、修改、發券、消費紀錄
require __DIR__ . '/../../src/admin.php';
require_admin();
$find = is_string($_GET['q'] ?? null) ? trim($_GET['q']) : '';
$id = (int)($_GET['id'] ?? 0); $new = isset($_GET['new']);
$input = fn() => member_in(post('phone'), post('name'), post('birthday'));
handle_post($id ? "members.php?id=$id" : 'members.php', function ($do) use ($id, $input) {
    if ($do === 'add') { guard('這支手機已經是會員', fn() => q('INSERT INTO members (phone,name,birthday,password_hash) VALUES (?,?,?,?)', [...$input(), password_in($_POST['password'] ?? '', false)])); return '已新增會員'; }
    if ($do === 'edit') { guard('這支手機已經是別的會員', fn() => q('UPDATE members SET phone=?, name=?, birthday=?, password_hash=COALESCE(?, password_hash) WHERE member_id=?', [...$input(), password_in($_POST['password'] ?? '', false), $id])); return '會員資料已更新'; }
    if ($do !== 'issue') throw new UserError('不支援的操作');
    $x = post('expires'); $d = DateTime::createFromFormat('!Y-m-d', $x);
    if (!$d || $d->format('Y-m-d') !== $x || $x < date('Y-m-d')) throw new UserError('到期日不能早於今天');
    guard('找不到會員或優惠券', fn() => q('INSERT INTO member_coupons (member_id,coupon_id,expires_on) VALUES (?,?,?)', [int_in(post('member'), '會員', 1), int_in(post('coupon'), '優惠券', 1), $x]));
    return '已發券';
});
$m = $id ? q('SELECT * FROM members WHERE member_id=?', [$id])->fetch() : null;
admin_top('會員', 'members');
$fields = fn(array $v) => '<label class="field">手機<input name="phone" inputmode="tel" pattern="09[0-9]{8}" title="09 開頭的 10 位數字" required value="' . h($v['phone'] ?? '') . '"></label><label class="field">姓名<input name="name" required maxlength="50" value="' . h($v['name'] ?? '') . '"></label><label class="field">生日（可不填）<input name="birthday" type="date" max="' . date('Y-m-d') . '" value="' . h($v['birthday'] ?? '') . '"></label><label class="field">網頁登入密碼（' . (isset($v['password_hash']) ? '不改就留空' : '可不填') . '）<input name="password" type="password" minlength="8" maxlength="72" autocomplete="new-password"></label>';
if ($m):
    $mine = q('SELECT mc.*, c.name, c.discount_type, c.discount_value, c.min_spend, o.order_id FROM member_coupons mc JOIN coupons c USING (coupon_id) LEFT JOIN orders o ON o.member_coupon_id=mc.member_coupon_id WHERE mc.member_id=? ORDER BY mc.expires_on DESC', [$id])->fetchAll();
    $log = q("SELECT o.*, s.seat_code FROM orders o LEFT JOIN seats s USING (seat_id) WHERE member_id=? ORDER BY order_id DESC LIMIT 50", [$id])->fetchAll();
    $sum = q("SELECT COUNT(*) n, COALESCE(SUM(total),0) t FROM orders WHERE member_id=? AND status='completed'", [$id])->fetch(); ?>
<main><div class="title"><h2><?= h($m['name']) ?></h2><a class="btn plain" href="members.php">回會員清單</a></div>
<div class="stats"><p>手機<b><?= h($m['phone']) ?></b></p><p>生日<b><?= h($m['birthday'] ?? '未填') ?></b></p><p>加入日期<b><?= h(substr($m['created_at'], 0, 10)) ?></b></p><p>完成消費<b><?= $sum['n'] ?> 次　<?= money($sum['t']) ?></b></p></div>
<div class="split"><section class="card scroll"><h2>消費紀錄</h2><table><tr><th>訂單</th><th>時間</th><th>類型</th><th>狀態</th><th class="num">總額</th></tr>
<?php foreach ($log as $o): ?><tr><td><a href="order.php?id=<?= $o['order_id'] ?>">#<?= $o['order_id'] ?></a></td><td><?= h(substr($o['created_at'], 0, 16)) ?></td><td><?= $o['seat_code'] ? '內用 ' . h($o['seat_code']) : '外帶' ?></td><td><?= STATUS_NAMES[$o['status']] ?></td><td class="num"><?= money($o['total']) ?></td></tr><?php endforeach; if (!$log): ?><tr><td colspan="5">還沒有消費</td></tr><?php endif ?></table></section>
<div class="stack"><section class="card"><h2>優惠券</h2><?php if (!$mine): ?><p class="muted">沒有優惠券</p><?php endif ?><table><?php foreach ($mine as $c): $st = $c['order_id'] ? '已用於 #' . $c['order_id'] : ($c['expires_on'] < date('Y-m-d') ? '已過期' : '可使用'); ?><tr<?= $st === '可使用' ? '' : ' class="gone"' ?>><td><?= h($c['name']) ?><small><?= h(coupon_rule($c)) ?>，<?= h($c['expires_on']) ?> 到期</small></td><td class="num"><?= $st ?></td></tr><?php endforeach ?></table>
<details><summary>發一張券</summary><form method="post"><?= csrf_field() ?><input type="hidden" name="do" value="issue"><input type="hidden" name="member" value="<?= $id ?>"><label class="field">優惠券<select name="coupon"><?php foreach (q('SELECT * FROM coupons ORDER BY coupon_id') as $c): ?><option value="<?= $c['coupon_id'] ?>"><?= h($c['name'] . '（' . coupon_rule($c) . '）') ?></option><?php endforeach ?></select></label><label class="field">到期日<input name="expires" type="date" min="<?= date('Y-m-d') ?>" required></label><button class="btn">發券</button></form></details></section>
<section class="card"><details><summary>修改會員資料</summary><form method="post"><?= csrf_field() ?><input type="hidden" name="do" value="edit"><?= $fields($m) ?><button class="btn">儲存</button></form></details></section></div></div></main></body></html>
<?php exit; endif;
$like = '%' . addcslashes($find, '%_\\') . '%';
$members = q("SELECT m.*, (SELECT COUNT(*) FROM member_coupons mc LEFT JOIN orders o ON o.member_coupon_id=mc.member_coupon_id WHERE mc.member_id=m.member_id AND mc.expires_on>=CURDATE() AND o.order_id IS NULL) AS coupons
    FROM members m WHERE phone LIKE ? OR name LIKE ? ORDER BY member_id DESC LIMIT 50", [$like, $like])->fetchAll(); ?>
<main><div class="title"><form class="acts"><label class="field">手機或姓名<input name="q" value="<?= h($find) ?>"></label><button class="btn">查詢</button></form><?php if (!$new): ?><a class="btn plain" href="?new">新增會員</a><?php endif ?></div>
<?php if ($new): ?><form method="post" class="card"><h2>新增會員</h2><?= csrf_field() ?><input type="hidden" name="do" value="add"><div class="form"><?= $fields([]) ?></div><div class="acts"><button class="btn">新增會員</button><a class="btn plain" href="members.php">取消</a></div></form><?php endif ?>
<section class="scroll"><table><tr><th>姓名</th><th>手機</th><th>生日</th><th>加入日期</th><th class="num">可用優惠券</th><th></th></tr>
<?php foreach ($members as $x): ?><tr><td><?= h($x['name']) ?></td><td><?= h($x['phone']) ?></td><td><?= h($x['birthday'] ?? '—') ?></td><td><?= h(substr($x['created_at'], 0, 10)) ?></td><td class="num"><?= $x['coupons'] ?> 張</td><td class="num"><a class="btn plain" href="?id=<?= $x['member_id'] ?>">查看</a></td></tr><?php endforeach; if (!$members): ?><tr><td colspan="6">查無會員</td></tr><?php endif ?></table></section></main></body></html>
