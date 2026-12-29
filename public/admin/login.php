<?php
// 後台登入：只有管理者可以。和 POS 分開登入，互不影響
require __DIR__ . '/../../src/admin.php';
if (admin()) redirect('index.php');
login_page('admin_id', '店家後台', '後台登入', true);
