-- 測試資料（全為虛構）。員工測試密碼都是 test1234，正式使用前請更換。
SET NAMES utf8mb4;
USE lc_caffee;

INSERT INTO members (member_id, phone, name, birthday, password_hash) VALUES -- 甲、乙的網頁密碼是 test1234，丙還沒設定
 (1,'0900000001','測試會員甲','2000-05-10','$2y$10$vYa1eRBpH7B9jt1AgLveAu2HHWclloe/2oeLGOkHsc.2pWdoVHylS'),
 (2,'0900000002','測試會員乙','1998-11-23','$2y$10$vYa1eRBpH7B9jt1AgLveAu2HHWclloe/2oeLGOkHsc.2pWdoVHylS'),
 (3,'0900000003','測試會員丙',NULL,NULL);

INSERT INTO employees (employee_id, username, password_hash, name, job_title, is_manager) VALUES
 (1,'manager','$2y$10$vYa1eRBpH7B9jt1AgLveAu2HHWclloe/2oeLGOkHsc.2pWdoVHylS','測試店長','店長',TRUE),
 (2,'staff1','$2y$10$vYa1eRBpH7B9jt1AgLveAu2HHWclloe/2oeLGOkHsc.2pWdoVHylS','測試店員一','正職',FALSE),
 (3,'staff2','$2y$10$vYa1eRBpH7B9jt1AgLveAu2HHWclloe/2oeLGOkHsc.2pWdoVHylS','測試店員二','工讀',FALSE);

INSERT INTO seats (seat_id, seat_code, capacity) VALUES
 (1,'A1',2),(2,'A2',2),(3,'B1',4),(4,'B2',4),(5,'C1',6);

INSERT INTO menu_categories (category_id, name, name_en, sort_order) VALUES
 (5,'店長推薦','Our Picks',0),(1,'咖啡','Coffee',1),(2,'茶飲','Tea',2),(3,'輕食','Light Bites',3),(4,'甜點','Desserts',4);

INSERT INTO menu_items (item_id, category_id, name, description, name_en, description_en, image_path, price, stock, is_drink, allergens_checked) VALUES
 (1,1,'美式咖啡','單品豆沖煮，可做冰或熱','Americano','Single-origin, served hot or iced','img/americano.jpg',70,100,TRUE,TRUE),
 (2,1,'拿鐵','濃縮咖啡加鮮奶','Latte','Espresso with fresh milk','img/latte.jpg',100,100,TRUE,TRUE),
 (3,1,'卡布奇諾','綿密奶泡','Cappuccino','Silky milk foam','img/cappuccino.jpg',100,100,TRUE,TRUE),
 (4,2,'伯爵紅茶','佛手柑香氣','Earl Grey Tea','With a hint of bergamot','img/earl-grey.jpg',60,80,TRUE,TRUE),
 (5,2,'抹茶拿鐵','抹茶加鮮奶','Matcha Latte','Matcha with fresh milk','img/matcha-latte.jpg',110,60,TRUE,TRUE),
 (6,3,'火腿起司三明治','現烤吐司','Ham & Cheese Sandwich','On freshly toasted bread','img/sandwich.jpg',85,20,FALSE,TRUE),
 (7,3,'凱薩沙拉','附凱薩醬','Caesar Salad','With Caesar dressing','img/salad.jpg',120,15,FALSE,TRUE),
 (8,4,'巴斯克乳酪蛋糕','每日限量','Basque Cheesecake','Limited daily','img/basque.jpg',130,10,FALSE,TRUE),
 (9,4,'提拉米蘇','含咖啡酒','Tiramisu','Contains coffee liqueur','img/tiramisu.jpg',120,0,FALSE,TRUE),
 -- 店長推薦：組合以單一品項販售，庫存與單點分開計算
 (10,5,'店員的微笑','免費供應，點了就有','A Smile from Our Staff','Free, just ask','img/smile.svg',0,999,FALSE,TRUE),
 (11,5,'午後時光','美式咖啡＋巴斯克乳酪蛋糕','Afternoon Break','Americano + Basque cheesecake','img/set-dessert.jpg',180,20,TRUE,TRUE),
 (12,5,'早安美之城','拿鐵＋火腿起司三明治','Good Morning City','Latte + ham & cheese sandwich','img/set-brunch.jpg',165,20,TRUE,TRUE);

INSERT INTO allergens (allergen_id, name, name_en, sort_order) VALUES
 (1,'麩質','Gluten',1),(2,'牛奶','Milk',2),(3,'蛋','Egg',3),(4,'大豆','Soy',4),(5,'堅果','Nuts',5),(6,'花生','Peanuts',6),
 (7,'芝麻','Sesame',7),(8,'魚類','Fish',8),(9,'甲殼類','Crustaceans',9),(10,'芒果','Mango',10),(11,'亞硫酸鹽','Sulfites',11);

-- 依常見做法推估的示範資料，實際營業前必須依真正的食材與配方確認
INSERT INTO menu_item_allergens (item_id, allergen_id) VALUES
 (2,2),(3,2),(5,2),                 -- 拿鐵、卡布奇諾、抹茶拿鐵：牛奶
 (6,1),(6,2),(6,3),(6,4),           -- 火腿起司三明治：麩質、牛奶、蛋、大豆
 (7,1),(7,2),(7,3),(7,8),           -- 凱薩沙拉：麩質、牛奶、蛋、魚類（凱薩醬的鯷魚）
 (8,1),(8,2),(8,3),(9,1),(9,2),(9,3), -- 巴斯克、提拉米蘇：麩質、牛奶、蛋
 (11,1),(11,2),(11,3),              -- 午後時光＝美式＋巴斯克
 (12,1),(12,2),(12,3),(12,4);       -- 早安美之城＝拿鐵＋三明治

INSERT INTO coupons (coupon_id, name, discount_type, discount_value, min_spend) VALUES
 (1,'滿 200 折 30','amount',30,200),
 (2,'生日九折','percent',10,0);

-- 同一種券，到期日可以不同
INSERT INTO member_coupons (member_coupon_id, member_id, coupon_id, issued_at, expires_on) VALUES
 (1,1,1,'2026-12-01 10:00','2027-12-31'),
 (2,1,2,'2026-12-01 10:00','2027-05-31'),
 (3,2,1,'2026-12-05 10:00','2027-06-30'),
 (4,3,1,'2025-01-01 10:00','2025-12-31'); -- 已過期

-- Apple Pay、Samsung Pay、Google Pay 都是綁信用卡付款，歸在「信用卡」
INSERT INTO payment_methods (payment_method_id, name, name_en, channel) VALUES
 (1,'現金','Cash','cash'),(2,'信用卡','Credit card','card'),(3,'LINE Pay','LINE Pay','third_party'),(4,'街口支付','JKOPAY','third_party');

INSERT INTO orders (order_id, seat_id, member_id, employee_id, member_coupon_id, status, total, created_at) VALUES
 (1,1,1,2,1,'completed',240,'2026-12-20 10:15'),    -- 內用、會員、用券：270-30
 (2,NULL,NULL,3,NULL,'completed',70,'2026-12-20 11:00'), -- 外帶、非會員
 (3,3,2,2,NULL,'preparing',290,'2026-12-20 12:30'), -- 內用、有一列調整過單價
 (4,NULL,NULL,NULL,NULL,'pending',60,'2026-12-20 12:40'); -- 顧客送單，尚未接單

INSERT INTO order_items (order_id, item_id, quantity, unit_price, customization) VALUES
 (1,2,1,100,'少冰'),
 (1,2,1,100,'熱、半糖'),
 (1,1,1,70,''),
 (2,1,1,70,'去冰'),
 (3,5,1,110,'無糖'),
 (3,8,1,130,''),
 (3,4,1,50,'店員調整：原價 60'),
 (4,4,1,60,'');

INSERT INTO payments (order_id, payment_method_id, amount, transaction_no, paid_at) VALUES
 (1,1,100,'20261220-000001','2026-12-20 10:50'),
 (1,3,140,'20261220-000002','2026-12-20 10:51'),
 (2,1,70,'20261220-000003','2026-12-20 11:01');
