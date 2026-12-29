<?php
// 聯絡方式
require __DIR__ . '/../src/bootstrap.php';
lang();
page_top(T('聯絡方式'), '', 'menu browse');
web_top(T('聯絡方式'), 'contact.php');
?>
<main class="narrow member"><section><h2><?= T('聯絡方式') ?></h2><dl><dt><?= T('地址') ?></dt><dd><?= h(T(SHOP_ADDRESS)) ?></dd><dt><?= T('電話') ?></dt><dd><?= SHOP_PHONE ?></dd></dl></section></main></body></html>
