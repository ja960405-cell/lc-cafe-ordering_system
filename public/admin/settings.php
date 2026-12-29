<?php
// 設定：桌子與 QR code、付款方式
require __DIR__ . '/../../src/admin.php';
require_admin();
handle_post('settings.php', function ($do) {
    if ($do === 'add') { guard('桌號已存在', fn() => q('INSERT INTO seats (seat_code, capacity) VALUES (?,?)', [text_in(post('code'), '桌號', 10), int_in(post('capacity'), '人數', 1, 50)])); return '已新增座位'; }
    $id = int_in(post('id'), '編號', 1);
    if ($do === 'method') {
        transaction(function () use ($id) {
            $on = q('SELECT payment_method_id FROM payment_methods WHERE is_active=1 FOR UPDATE')->fetchAll(PDO::FETCH_COLUMN);
            if ($on === [$id]) throw new UserError('至少要留一種付款方式');
            q('UPDATE payment_methods SET is_active=1-is_active WHERE payment_method_id=?', [$id]);
        });
        return '付款方式已更新';
    }
    if ($do !== 'toggle') throw new UserError('不支援的操作');
    transaction(function () use ($id) {
        $s = q('SELECT is_active FROM seats WHERE seat_id=? FOR UPDATE', [$id])->fetch() ?: throw new UserError('找不到這個座位');
        // 還有客人的桌子不能停用，否則客人不能加點，座位狀態也會顯示錯誤
        if ($s['is_active'] && open_order_ids($id)) throw new UserError('這一桌還有未結束的訂單，不能停用');
        q('UPDATE seats SET is_active=1-is_active WHERE seat_id=?', [$id]);
    });
    return '已更新座位';
});
$base = (is_https() ? 'https' : 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost') . rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'], 2)), '/') . '/index.php';
$qr = fn(string $url, string $label) => '<a class="qr" href="' . h($url) . '" data-url="' . h($url) . '" aria-label="' . h($label) . '"></a>';
admin_top('設定', 'settings');
?>
<main><section class="noprint"><h2>付款方式</h2><table><?php foreach (q('SELECT * FROM payment_methods ORDER BY payment_method_id') as $m): ?><tr<?= $m['is_active'] ? '' : ' class="gone"' ?>><td><?= h($m['name']) ?></td><td><?= ['cash' => '現金', 'card' => '信用卡', 'third_party' => '第三方支付'][$m['channel']] ?></td><td><?= $m['is_active'] ? '使用中' : '停用' ?></td><td class="num"><?= act('method', $m['is_active'] ? '停用' : '啟用', ['id' => $m['payment_method_id']], 'plain') ?></td></tr><?php endforeach ?></table></section>
<section><div class="title"><h2>桌子與 QR code</h2><form method="post" class="acts noprint"><?= csrf_field() ?><input type="hidden" name="do" value="add"><label class="field">桌號<input name="code" required maxlength="10" size="6"></label><label class="field">人數<input name="capacity" type="number" min="1" max="50" value="2" required></label><button class="btn">新增座位</button></form></div>
<?php if (preg_match('/^(localhost|127\.)/', $_SERVER['HTTP_HOST'] ?? '')): ?><p class="flash noprint">目前用 localhost 開啟，手機掃描 QR code 會連不到。請改用這台電腦的區域網路 IP 開啟本頁再列印。</p><?php endif ?><br>
<div class="grid"><?php foreach (['外帶點餐' => [$base . '?mode=takeout', '放在櫃台給外帶客人掃'], '菜單瀏覽' => [$base, '只能看，不能點餐']] as $t => [$url, $note]): ?><article class="card"><h2><?= $t ?></h2><p class="muted"><?= $note ?></p><?= $qr($url, $t) ?></article><?php endforeach ?>
<?php foreach (q('SELECT * FROM seats ORDER BY seat_code') as $s): ?><article class="card"><h2><?= h($s['seat_code']) ?></h2><p class="muted"><?= $s['capacity'] ?> 人座<?= $s['is_active'] ? '' : '　停用' ?></p>
<?php if ($s['is_active']) echo $qr($base . '?seat=' . rawurlencode($s['seat_code']), $s['seat_code'] . ' 點餐頁') ?><div class="noprint"><?= act('toggle', $s['is_active'] ? '停用' : '啟用', ['id' => $s['seat_id']], 'plain') ?></div></article><?php endforeach ?></div></section></main>
<script src="../assets/qrcode.js"></script><script>document.querySelectorAll('.qr').forEach(a=>{const c=qrcode(0,'M');c.addData(a.dataset.url);c.make();a.innerHTML=c.createSvgTag({scalable:true,margin:8})})</script></body></html>
