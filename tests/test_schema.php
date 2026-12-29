<?php
// 驗證資料庫限制。每個案例都在交易內執行並還原，不會改到資料。
// 用環境變數 LC_DB_DSN / LC_DB_USER / LC_DB_PASS 指定連線。
$db = new PDO(getenv('LC_DB_DSN') ?: 'mysql:host=127.0.0.1;dbname=lc_caffee;charset=utf8mb4',
    getenv('LC_DB_USER') ?: 'lc_dev', getenv('LC_DB_PASS') ?: '', [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$fail = 0; $n = 0;
function report(string $name, bool $ok, string $info = ''): void {
    global $fail, $n; $n++; if (!$ok) $fail++;
    echo ($ok ? '通過' : '失敗') . "  $name" . ($info !== '' ? "  [$info]" : '') . "\n";
}
// $expect：限制名稱（應被該限制擋下）；null 表示應該成功
function attempt(string $name, string $sql, ?string $expect): void {
    global $db; $err = null;
    $db->beginTransaction();
    // 逐句執行：一次送多句時，PDO 不會回報第二句以後的錯誤
    try { foreach (explode('; ', $sql) as $q) $db->exec($q); } catch (PDOException $e) { $err = $e->getMessage(); }
    $db->rollBack();
    $ok = $expect === null ? $err === null : ($err !== null && str_contains($err, $expect));
    report($name, $ok, $ok ? (string)$expect : ($err ?? '沒有被擋下'));
}
function same(string $name, string $sql, $want): void {
    global $db; $got = $db->query($sql)->fetchColumn();
    report($name, (string)$got === (string)$want, "結果 $got");
}
$o = 'INSERT INTO orders (seat_id, member_id, member_coupon_id) VALUES ';
attempt('外帶非會員可以點餐', "$o (NULL,NULL,NULL)", null);
attempt('會員可以用自己的券', "$o (NULL,1,2)", null);
attempt('不能用別人的券', "$o (NULL,2,2)", 'fk_orders_coupon');
attempt('非會員不能用券', "$o (NULL,NULL,2)", 'ck_orders_coupon_member');
attempt('同一張券不能用兩次', "$o (NULL,1,1)", 'uq_orders_coupon');
attempt('取消訂單後券可再用', "UPDATE orders SET status='cancelled', member_coupon_id=NULL WHERE order_id=1; $o (NULL,1,1)", null);
attempt('內用不能有取餐時間', "UPDATE orders SET pickup_at='2027-01-01 10:00' WHERE order_id=3", 'ck_orders_pickup');
attempt('取餐人不能只填一半', "UPDATE orders SET pickup_surname='王' WHERE order_id=4", 'ck_orders_person');
attempt('內用不能有取餐人', "UPDATE orders SET pickup_surname='王', pickup_sex='M', pickup_phone3='123' WHERE order_id=3", 'ck_orders_person');
attempt('末三碼要是數字', "UPDATE orders SET pickup_surname='王', pickup_sex='M', pickup_phone3='12a' WHERE order_id=4", 'ck_orders_phone3');
attempt('交易序號不能重複', 'INSERT INTO payments (order_id,payment_method_id,amount,transaction_no) VALUES (4,1,60,"20261220-000001")', 'uq_payments_no');
attempt('不存在的座位', "$o (999,NULL,NULL)", 'fk_orders_seat');
attempt('不存在的會員', "$o (NULL,999,NULL)", 'fk_orders_member');
attempt('不存在的員工', 'UPDATE orders SET employee_id=999 WHERE order_id=4', 'fk_orders_employee');
attempt('總額不能是負數', 'UPDATE orders SET total=-1 WHERE order_id=4', 'ck_orders_total');
attempt('不存在的訂單狀態', "UPDATE orders SET status='abc' WHERE order_id=4", 'status');
$i = 'INSERT INTO order_items (order_id,item_id,quantity,unit_price,customization) VALUES ';
attempt('同品項不同客製可分列', "$i (4,2,1,100,'少冰'),(4,2,1,100,'熱')", null);
attempt('店員可以調整單價', 'UPDATE order_items SET unit_price=80 WHERE order_item_id=1', null);
attempt('數量不能是 0', "$i (4,2,0,100,'')", 'ck_oi_quantity');
attempt('單價不能是負數', "$i (4,2,1,-1,'')", 'ck_oi_price');
attempt('不存在的品項', "$i (4,999,1,100,'')", 'fk_oi_item');
attempt('不存在的訂單', "$i (999,2,1,100,'')", 'fk_oi_order');
attempt('庫存不能扣到負數', 'UPDATE menu_items SET stock=stock-1 WHERE item_id=9', 'ck_menu_stock');
attempt('定價不能是負數', 'UPDATE menu_items SET price=-1 WHERE item_id=1', 'ck_menu_price');
attempt('賣過的品項不能刪除', 'DELETE FROM menu_items WHERE item_id=2', 'fk_oi_item');
attempt('有品項的分類不能刪除', 'DELETE FROM menu_categories WHERE category_id=1', 'fk_menu_category');
attempt('付過款的訂單不能刪除', 'DELETE FROM orders WHERE order_id=1', 'fk_payments_order');
attempt('付款金額要大於 0', 'INSERT INTO payments (order_id,payment_method_id,amount,transaction_no) VALUES (4,1,0,"x")', 'ck_payments_amount');
attempt('不存在的付款方式', 'INSERT INTO payments (order_id,payment_method_id,amount,transaction_no) VALUES (4,99,60,"x")', 'fk_payments_method');
attempt('折扣不能超過 100%', "INSERT INTO coupons (name,discount_type,discount_value) VALUES ('x','percent',101)", 'ck_coupons_value');
attempt('最低消費不能是負數', "INSERT INTO coupons (name,discount_type,discount_value,min_spend) VALUES ('x','amount',10,-1)", 'ck_coupons_min');
attempt('券要發給存在的會員', "INSERT INTO member_coupons (member_id,coupon_id,expires_on) VALUES (999,1,'2027-01-01')", 'fk_mc_member');
attempt('只能發存在的券', "INSERT INTO member_coupons (member_id,coupon_id,expires_on) VALUES (1,999,'2027-01-01')", 'fk_mc_coupon');
attempt('座位人數要大於 0', "INSERT INTO seats (seat_code,capacity) VALUES ('Z9',0)", 'ck_seats_capacity');
attempt('會員手機不能重複', "INSERT INTO members (phone,name) VALUES ('0900000001','x')", 'uq_members_phone');
attempt('員工帳號不能重複', "INSERT INTO employees (username,password_hash,name,job_title) VALUES ('staff1','x','x','x')", 'uq_employees_username');
attempt('桌號不能重複', "INSERT INTO seats (seat_code,capacity) VALUES ('A1',2)", 'uq_seats_code');

attempt('同一品項不能重複標同一過敏原', 'INSERT INTO menu_item_allergens VALUES (2,2)', 'PRIMARY');
attempt('不存在的過敏原', 'INSERT INTO menu_item_allergens VALUES (2,99)', 'fk_mia_allergen');
attempt('使用中的過敏原不能刪除', 'DELETE FROM allergens WHERE allergen_id=2', 'fk_mia_allergen');
same('組合有包含單點的所有過敏原（缺少筆數）', "SELECT COUNT(*) FROM menu_item_allergens a WHERE (a.item_id IN (1,8) AND NOT EXISTS (SELECT 1 FROM menu_item_allergens b WHERE b.item_id=11 AND b.allergen_id=a.allergen_id)) OR (a.item_id IN (2,6) AND NOT EXISTS (SELECT 1 FROM menu_item_allergens b WHERE b.item_id=12 AND b.allergen_id=a.allergen_id))", 0);
same('共有 13 張表', "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()", 13);
same('總額與明細、折扣相符（不符筆數）', "SELECT COUNT(*) FROM orders o
  JOIN (SELECT order_id, SUM(quantity*unit_price) s FROM order_items GROUP BY order_id) x USING (order_id)
  LEFT JOIN member_coupons mc ON mc.member_coupon_id=o.member_coupon_id
  LEFT JOIN coupons c ON c.coupon_id=mc.coupon_id
  WHERE o.total <> x.s - CASE WHEN c.coupon_id IS NULL THEN 0
    WHEN c.discount_type='amount' THEN LEAST(c.discount_value,x.s) ELSE ROUND(x.s*c.discount_value/100) END", 0);
same('已完成訂單都已付清（不符筆數）', "SELECT COUNT(*) FROM orders o WHERE status='completed'
  AND total <> (SELECT COALESCE(SUM(amount),0) FROM payments p WHERE p.order_id=o.order_id AND p.status='paid')", 0);
$h = $db->query("SELECT password_hash FROM employees WHERE username='staff1'")->fetchColumn();
report('測試帳號密碼可登入', password_verify('test1234', $h));
echo "\n共 $n 項，失敗 $fail 項\n";
exit($fail ? 1 : 0);
