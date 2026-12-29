<?php
// 點餐明細與結帳入口。內用是整桌一起看、一起結；外帶是剛送出的那張訂單
require __DIR__ . '/../src/bootstrap.php';
require __DIR__ . '/../src/orders.php';
lang();
$me = device_hash();
$b = bill($me);
if (!$b) redirect('index.php'); // 沒有桌號，或不是這支手機的外帶訂單
page_top(T('點餐明細'), '', 'menu');
shop_top($b['seat'] !== null ? T('桌號 %s　點餐明細', $b['seat']) : T('外帶　點餐明細'), '<a class="btn" href="index.php' . h($b['menu']) . '">' . T('回菜單') . '</a>');
show_flash();
$left = $b['left'];
?>
<main class="narrow">
<?php if (!$b['live'] && !$b['past']): ?><p><?= T('這一桌還沒有點餐。') ?><?= T('送出訂單後，會顯示在這裡。') ?></p><?php endif ?>
<?php foreach (['進行中' => $b['live'], '過往紀錄' => $b['past']] as $title => $list): if (!$list) continue; ?><section>
<?php if ($title === '進行中'): ?><div class="row pay"><h2><?= T($title) ?></h2><div class="sum"><p><?= $b['seat'] !== null ? T('整桌合計') : T('合計') ?> <b><?= money($left) ?></b><?php if ($b['paid'] > 0): ?><small><?= $left > 0 ? T('已付 %s', money($b['paid'])) : T('已付清') ?></small><?php endif ?></p>
<?php if ($left > 0): ?><button class="btn hot" id="checkout"><?= T('結帳') ?></button><?php endif ?></div></div>
<?php else: ?><h2><?= T($title) ?></h2><?php endif ?><div class="log">
<?php foreach ($list as $o): $mine = $me !== null && $o['device_hash'] === $me; ?><<?= $mine ? 'a href="order.php?id=' . $o['order_id'] . '"' : 'div' ?> class="one">
<div class="row"><h3><?= date('Y/m/d H:i', strtotime($o['created_at'])) ?></h3><span class="tag t-<?= $o['status'] ?>"><?= T(STATUS_NAMES[$o['status']]) ?></span></div>
<p><?= h(implode(lang() === 'en' ? ', ' : '、', array_map(fn($l) => L($l, 'name') . ' × ' . $l['quantity'], order_lines((int)$o['order_id'])))) ?></p><?php if ($o['pickup_at']): ?><p><?= T('取餐時間') ?> <?= h(pickup_text($o['pickup_at'])) ?></p><?php endif ?></<?= $mine ? 'a' : 'div' ?>>
<?php endforeach ?></div></section><?php endforeach ?>
<?php if ($b['seat'] !== null && ($b['live'] || $b['past'])): ?><small><?= T('同桌其他人的訂單，結束後就不會顯示。') ?><?= T('清除瀏覽器資料或換手機後，就看不到自己之前的紀錄。') ?></small><?php endif ?>
</main>
<?php if ($left > 0): ?><dialog id="how"><h2><?= T('要怎麼結帳？') ?></h2>
<div class="two"><a class="btn plain" href="checkout.php<?= h($b['query']) ?>&amp;via=counter"><?= T('櫃台結帳') ?></a><a class="btn plain" href="checkout.php<?= h($b['query']) ?>&amp;via=online"><?= T('線上結帳') ?></a></div>
<form method="dialog"><button class="btn link"><?= T('取消') ?></button></form></dialog>
<script>document.getElementById('checkout').onclick = () => document.getElementById('how').showModal();</script><?php endif ?>
<?php if ($b['live']): ?><script>setInterval(() => { if (!document.querySelector('dialog[open]')) location.reload(); }, 15000);</script><?php endif ?>
</body></html>
