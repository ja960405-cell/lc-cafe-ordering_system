<?php
// POS 登入：在職員工都可以。登入後的訂單會記下是哪位員工接的
require __DIR__ . '/../../src/pos.php';
if (staff()) redirect('index.php');
login_page('employee_id', 'POS　主機 ' . pos_host(), 'POS 登入', false);
