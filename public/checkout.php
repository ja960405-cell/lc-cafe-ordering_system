<?php
// 顧客結帳：?via=counter 櫃台結帳、?via=online 選線上付款方式、?via=demo 作業說明頁
// 線上付款只做到選擇畫面，不會連到支付公司，也不會寫入付款紀錄；真正收款由店員在 POS 登記
require __DIR__ . '/../src/bootstrap.php';
require __DIR__ . '/../src/orders.php';
lang();
$b = bill(device_hash());
if (!$b) redirect('index.php');
$detail = 'detail.php' . $b['query'];
if ($b['left'] <= 0) redirect($detail); // 已付清或沒有東西要結
$via = $_GET['via'] ?? '';
if (!in_array($via, ['counter', 'online', 'demo'], true)) redirect($detail);
$take = $b['seat'] === null ? $b['live'][0] : null; // 外帶要先填取餐人
if ($take && $_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
        if (!csrf_ok($_POST['csrf'] ?? null)) throw new UserError(T('頁面已過期，請重新整理'));
        if (!q("SELECT 1 FROM payment_methods WHERE payment_method_id=? AND is_active=1 AND channel<>'cash'", [(int)post('method')])->fetch()) throw new UserError(T('選擇付款方式'));
        set_pickup_person((int)$take['order_id'], post('surname'), post('sex'), post('phone3'));
        redirect('checkout.php' . $b['query'] . '&via=demo');
    } catch (UserError $e) { flash($e->getMessage(), 'err'); redirect('checkout.php' . $b['query'] . '&via=online'); }
}
if ($take && $via === 'demo' && $take['pickup_surname'] === null) redirect('checkout.php' . $b['query'] . '&via=online');
page_top(T('結帳'), '', 'menu');
shop_top(($b['seat'] !== null ? T('桌號 %s', $b['seat']) : T('外帶')) . '　' . T('結帳'), $via === 'online' ? '<a class="btn" href="' . h($detail) . '">' . T('點餐明細') . '</a>' : ''); // 結帳完成後不再顯示明細
show_flash();
?>
<main class="narrow<?= $via === 'online' ? '' : ' done' ?>">
<?php if ($via === 'counter'): ?>
<svg class="tick" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54"/><path d="M35 62l17 17 34-37"/></svg>
<h2><?= T('已完成') ?></h2><p class="big"><?= T('請至櫃台結帳') ?></p>
<p><?= $b['seat'] !== null ? T('整桌合計') : T('合計') ?> <b><?= money($b['left']) ?></b></p><p class="muted"><?= T('會員請報手機號碼，可使用優惠券。') ?></p>
<?php elseif ($via === 'online'): ?>
<div class="row"><h2><?= $take ? T('線上結帳') : T('選擇付款方式') ?></h2><p><?= $b['seat'] !== null ? T('整桌合計') : T('合計') ?> <b><?= money($b['left']) ?></b></p></div>
<form id="payform" action="checkout.php<?= $take ? h($b['query']) . '&amp;via=online" method="post' : '' ?>"><?php if (!$take): ?><input type="hidden" name="seat" value="<?= h($b['seat']) ?>"><input type="hidden" name="via" value="demo">
<?php else: echo csrf_field(); ?><section class="who"><h2><?= T('取餐人') ?></h2><?= name_hint('surname') ?>
<div class="two"><label class="field"><?= T('姓氏') ?><input name="surname" data-name required maxlength="20" autocomplete="family-name" value="<?= h($take['pickup_surname'] ?? '') ?>"></label>
<label class="field"><?= T('性別') ?><select name="sex" required><option value=""><?= T('請選擇') ?></option><?php foreach (['M' => '男', 'F' => '女'] as $v => $t): ?><option value="<?= $v ?>"<?= $take['pickup_sex'] === $v ? ' selected' : '' ?>><?= T($t) ?></option><?php endforeach ?></select></label></div>
<label class="field"><?= T('電話末三碼') ?><input name="phone3" required inputmode="numeric" pattern="[0-9]{3}" maxlength="3" autocomplete="off" value="<?= h($take['pickup_phone3'] ?? '') ?>"></label></section>
<h2><?= T('付款方式') ?></h2><?php endif ?>
<fieldset class="ways"><legend class="sr"><?= T('選擇付款方式') ?></legend><?php foreach (q("SELECT * FROM payment_methods WHERE is_active=1 AND channel<>'cash' ORDER BY payment_method_id") as $m): ?><label><input type="radio" name="method" value="<?= $m['payment_method_id'] ?>" required><span><?= h(L($m, 'name')) ?><?php if ($m['channel'] === 'card'): ?><small><?= T('含 Apple Pay、Samsung Pay、Google Pay') ?></small><?php endif ?></span></label><?php endforeach ?></fieldset>
<button class="btn hot wide"><?= T('結帳') ?>　<?= money($b['left']) ?></button></form>
<script src="assets/name.js"></script>
<script>{ // 全部填好才能按結帳
  const f = document.getElementById('payform'), b = f.querySelector('button'), check = () => { b.disabled = !f.checkValidity(); };
  f.addEventListener('input', () => { if (f.phone3) f.phone3.value = f.phone3.value.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/[^0-9]/g, ''); check(); });
  f.addEventListener('change', check); addEventListener('pageshow', check); check();
}</script>
<?php else: ?>
<p class="notice"><?= T('因為這是課程期末作業，無法真正連結至付款系統') ?></p>
<?php endif ?>
</main></body></html>
