<?php
// 員工帳號。離職就停用，不刪除，舊訂單才查得到是誰點的
require __DIR__ . '/../../src/admin.php';
$me = require_admin();
$id = (int)($_GET['id'] ?? 0);
handle_post('employees.php', function ($do) use ($id, $me) {
    if ($do !== 'save') throw new UserError('不支援的操作');
    $user = post('username'); if (!preg_match('/^[A-Za-z0-9_.-]{3,50}$/D', $user)) throw new UserError('帳號請用 3 到 50 個英文、數字或 _ . -');
    $pw = is_string($_POST['password'] ?? null) ? $_POST['password'] : '';
    if (!$id && $pw === '') throw new UserError('請設定密碼');
    if ($pw !== '' && (strlen($pw) < 8 || strlen($pw) > 72)) throw new UserError('密碼要 8 到 72 個字元');
    $mgr = isset($_POST['is_manager']) ? 1 : 0; $on = isset($_POST['is_active']) ? 1 : 0;
    if ($id === (int)$me['employee_id'] && (!$mgr || !$on)) throw new UserError('不能停用自己，也不能取消自己的管理者權限');
    $v = [$user, text_in(post('name'), '姓名', 50), text_in(post('job_title'), '職稱', 30), $mgr, $on];
    guard('這個帳號已經有人使用', function () use ($id, $v, $pw) {
        $hash = $pw === '' ? null : password_hash($pw, PASSWORD_DEFAULT);
        if ($id) q('UPDATE employees SET username=?, name=?, job_title=?, is_manager=?, is_active=?, password_hash=COALESCE(?, password_hash) WHERE employee_id=?', [...$v, $hash, $id]);
        else q('INSERT INTO employees (username,name,job_title,is_manager,is_active,password_hash) VALUES (?,?,?,?,?,?)', [...$v, $hash]);
    });
    return '員工資料已儲存';
});
$e = $id ? q('SELECT * FROM employees WHERE employee_id=?', [$id])->fetch() : null;
admin_top('員工', 'employees');
?>
<main><div class="title"><h2>員工</h2><?php if (!$e && !isset($_GET['new'])): ?><a class="btn" href="?new">新增員工</a><?php endif ?></div>
<?php if ($e || isset($_GET['new'])): ?><form method="post" class="card"><h2><?= $e ? '修改　' . h($e['name']) : '新增員工' ?></h2><?= csrf_field() ?><input type="hidden" name="do" value="save"><div class="form">
<label class="field">姓名<input name="name" required maxlength="50" value="<?= h($e['name'] ?? '') ?>"></label><label class="field">職稱<input name="job_title" required maxlength="30" value="<?= h($e['job_title'] ?? '') ?>"></label>
<label class="field">帳號<input name="username" required maxlength="50" autocomplete="off" value="<?= h($e['username'] ?? '') ?>"></label><label class="field">密碼<?= $e ? '（不改就留空）' : '' ?><input name="password" type="password" minlength="8" maxlength="72" autocomplete="new-password"<?= $e ? '' : ' required' ?>></label>
<div class="switch all"><label><input type="checkbox" name="is_manager"<?= $e['is_manager'] ?? 0 ? ' checked' : '' ?>>管理者（可以登入後台）</label><label><input type="checkbox" name="is_active"<?= $e['is_active'] ?? 1 ? ' checked' : '' ?>>在職</label></div></div><div class="acts"><button class="btn">儲存</button><a class="btn plain" href="employees.php">取消</a></div></form><?php endif ?>
<section class="scroll"><table><tr><th>姓名</th><th>職稱</th><th>帳號</th><th>權限</th><th>狀態</th><th></th></tr>
<?php foreach (q('SELECT * FROM employees ORDER BY is_active DESC, employee_id') as $x): ?><tr<?= $x['is_active'] ? '' : ' class="gone"' ?>><td><?= h($x['name']) ?></td><td><?= h($x['job_title']) ?></td><td><?= h($x['username']) ?></td><td><?= $x['is_manager'] ? '管理者' : '一般' ?></td><td><?= $x['is_active'] ? '在職' : '停用' ?></td><td class="num"><a class="btn plain" href="?id=<?= $x['employee_id'] ?>">修改</a></td></tr><?php endforeach ?></table></section></main></body></html>
