<?php
// 複製成 config.local.php，再填入自己的帳號密碼（這個檔案不會被 Git 記錄）
return [
    'dsn'  => 'mysql:host=127.0.0.1;port=3306;dbname=lc_caffee;charset=utf8mb4',
    'user' => 'lc_dev',
    'pass' => '你的密碼',
    'pos_host' => 'A1', // 這台收銀機的主機代號，顯示在 POS 右上角
];
