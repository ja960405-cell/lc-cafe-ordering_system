-- L & C Caffee 點餐系統：建表檔（13 張表）
-- 注意：會先刪除並重建資料庫 lc_caffee，裡面的舊資料會消失。
SET NAMES utf8mb4;
DROP DATABASE IF EXISTS lc_caffee;
CREATE DATABASE lc_caffee CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE lc_caffee;

-- 1. 會員
CREATE TABLE members (
  member_id  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  phone      VARCHAR(20)  NOT NULL COMMENT '結帳時用手機查會員',
  password_hash VARCHAR(255) NULL COMMENT '網頁登入密碼的雜湊值；沒設定過是 NULL，不能登入網頁',
  name       VARCHAR(50)  NOT NULL,
  birthday   DATE         NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_members_phone UNIQUE (phone)
) COMMENT='會員';

-- 2. 員工（職稱不決定權限，權限另存 is_manager）
CREATE TABLE employees (
  employee_id   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(50)  NOT NULL COMMENT '登入帳號',
  password_hash VARCHAR(255) NOT NULL COMMENT 'PHP password_hash() 的結果，不存明碼',
  name          VARCHAR(50)  NOT NULL,
  job_title     VARCHAR(30)  NOT NULL,
  is_manager    BOOLEAN      NOT NULL DEFAULT FALSE,
  is_active     BOOLEAN      NOT NULL DEFAULT TRUE COMMENT '離職設為 0，不刪除資料',
  CONSTRAINT uq_employees_username UNIQUE (username)
) COMMENT='員工';

-- 3. 座位
CREATE TABLE seats (
  seat_id   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  seat_code VARCHAR(10)      NOT NULL COMMENT '桌號，QR code 會帶這個值',
  capacity  TINYINT UNSIGNED NOT NULL,
  is_active BOOLEAN          NOT NULL DEFAULT TRUE,
  CONSTRAINT uq_seats_code UNIQUE (seat_code),
  CONSTRAINT ck_seats_capacity CHECK (capacity > 0)
) COMMENT='座位';

-- 4. 菜單分類
CREATE TABLE menu_categories (
  category_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(30)       NOT NULL,
  name_en     VARCHAR(60)       NOT NULL DEFAULT '' COMMENT '英文；空白時顯示中文',
  sort_order  SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT uq_categories_name UNIQUE (name)
) COMMENT='菜單分類';

-- 5. 菜單
CREATE TABLE menu_items (
  item_id     INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category_id INT UNSIGNED  NOT NULL,
  name        VARCHAR(50)   NOT NULL,
  description VARCHAR(255)  NOT NULL DEFAULT '',
  name_en     VARCHAR(100)  NOT NULL DEFAULT '' COMMENT '英文；空白時顯示中文',
  description_en VARCHAR(255) NOT NULL DEFAULT '' COMMENT '英文；空白時顯示中文',
  image_path  VARCHAR(255)  NULL,
  price       DECIMAL(8,0)  NOT NULL COMMENT '目前定價（元）',
  stock       INT           NOT NULL DEFAULT 0,
  is_drink    BOOLEAN       NOT NULL DEFAULT FALSE COMMENT '點餐時是否要選溫度與甜度（含飲料的組合也要）',
  is_active   BOOLEAN       NOT NULL DEFAULT TRUE COMMENT '下架設為 0，不刪除資料',
  allergens_checked BOOLEAN NOT NULL DEFAULT FALSE COMMENT '是否已確認過敏原；未確認時顯示「請洽店員」，不可當成沒有',
  CONSTRAINT uq_menu_name UNIQUE (name),
  CONSTRAINT ck_menu_price CHECK (price >= 0),
  CONSTRAINT ck_menu_stock CHECK (stock >= 0),
  CONSTRAINT fk_menu_category FOREIGN KEY (category_id) REFERENCES menu_categories (category_id)
) COMMENT='菜單';

-- 6. 優惠券（券的種類）
CREATE TABLE coupons (
  coupon_id      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(50)              NOT NULL,
  discount_type  ENUM('amount','percent') NOT NULL COMMENT 'amount=折抵元；percent=折掉百分之幾',
  discount_value DECIMAL(8,0)             NOT NULL,
  min_spend      DECIMAL(8,0)             NOT NULL DEFAULT 0,
  CONSTRAINT uq_coupons_name UNIQUE (name),
  CONSTRAINT ck_coupons_value CHECK (discount_value > 0 AND (discount_type = 'amount' OR discount_value <= 100)),
  CONSTRAINT ck_coupons_min CHECK (min_spend >= 0)
) COMMENT='優惠券';

-- 7. 會員持有券（一列是一張券；到期日每張個別指定）
CREATE TABLE member_coupons (
  member_coupon_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  member_id        INT UNSIGNED NOT NULL,
  coupon_id        INT UNSIGNED NOT NULL,
  issued_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_on       DATE         NOT NULL,
  -- 給 orders 的複合外鍵參照用
  CONSTRAINT uq_member_coupons_owner UNIQUE (member_coupon_id, member_id),
  CONSTRAINT fk_mc_member FOREIGN KEY (member_id) REFERENCES members (member_id),
  CONSTRAINT fk_mc_coupon FOREIGN KEY (coupon_id) REFERENCES coupons (coupon_id)
) COMMENT='會員持有券';

-- 8. 付款方式
CREATE TABLE payment_methods (
  payment_method_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name              VARCHAR(30) NOT NULL,
  name_en           VARCHAR(40) NOT NULL DEFAULT '' COMMENT '英文；空白時顯示中文',
  channel           ENUM('cash','card','third_party') NOT NULL COMMENT '管道：現金、信用卡、第三方支付',
  is_active         BOOLEAN     NOT NULL DEFAULT TRUE,
  CONSTRAINT uq_payment_methods_name UNIQUE (name)
) COMMENT='付款方式';

-- 9. 點餐
CREATE TABLE orders (
  order_id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  seat_id          INT UNSIGNED NULL COMMENT 'NULL = 外帶',
  member_id        INT UNSIGNED NULL COMMENT 'NULL = 非會員',
  employee_id      INT UNSIGNED NULL COMMENT 'NULL = 顧客自己送單，店員尚未接單',
  member_coupon_id INT UNSIGNED NULL COMMENT '取消訂單時改回 NULL，券就能再用',
  status           ENUM('pending','preparing','ready','completed','cancelled') NOT NULL DEFAULT 'pending',
  total            DECIMAL(10,0) NOT NULL DEFAULT 0 COMMENT '折扣後應付金額；刻意保留的衍生資料',
  note             VARCHAR(255) NOT NULL DEFAULT '',
  created_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  pickup_at        DATETIME     NULL COMMENT '外帶取餐時間；內用或店員代點現場等候為 NULL',
  pickup_surname   VARCHAR(20)  NULL COMMENT '取餐人姓氏；外帶選線上結帳時填寫',
  pickup_sex       ENUM('M','F') NULL COMMENT '取餐人生理性別：M 男、F 女',
  pickup_phone3    CHAR(3)      NULL COMMENT '取餐人電話末三碼',
  device_hash      CHAR(64)     NULL COMMENT '送單手機的識別碼（SHA-256），給顧客查自己的點餐紀錄；店員代點為 NULL',
  CONSTRAINT uq_orders_coupon UNIQUE (member_coupon_id),
  CONSTRAINT ck_orders_total CHECK (total >= 0),
  CONSTRAINT ck_orders_pickup CHECK (pickup_at IS NULL OR seat_id IS NULL),
  -- 取餐人三項要嘛都填、要嘛都不填，而且只有外帶才有
  CONSTRAINT ck_orders_person CHECK ((pickup_surname IS NULL AND pickup_sex IS NULL AND pickup_phone3 IS NULL)
    OR (pickup_surname IS NOT NULL AND pickup_sex IS NOT NULL AND pickup_phone3 IS NOT NULL AND seat_id IS NULL)),
  CONSTRAINT ck_orders_phone3 CHECK (pickup_phone3 REGEXP '^[0-9]{3}$'),
  -- 複合外鍵遇到 NULL 不檢查，所以要另外規定「用券必須有會員」
  CONSTRAINT ck_orders_coupon_member CHECK (member_coupon_id IS NULL OR member_id IS NOT NULL),
  CONSTRAINT fk_orders_seat     FOREIGN KEY (seat_id)     REFERENCES seats (seat_id),
  CONSTRAINT fk_orders_member   FOREIGN KEY (member_id)   REFERENCES members (member_id),
  CONSTRAINT fk_orders_employee FOREIGN KEY (employee_id) REFERENCES employees (employee_id),
  CONSTRAINT fk_orders_coupon   FOREIGN KEY (member_coupon_id, member_id)
    REFERENCES member_coupons (member_coupon_id, member_id),
  INDEX ix_orders_status (status, created_at),
  INDEX ix_orders_device (device_hash, order_id)
) COMMENT='點餐';

-- 10. 點餐明細（同一品項不同客製化，可以有多列）
CREATE TABLE order_items (
  order_item_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id      INT UNSIGNED      NOT NULL,
  item_id       INT UNSIGNED      NOT NULL,
  quantity      SMALLINT UNSIGNED NOT NULL,
  unit_price    DECIMAL(8,0)      NOT NULL COMMENT '這一列的成交單價，店員可逐列調整',
  customization VARCHAR(255)      NOT NULL DEFAULT '' COMMENT '例：少冰、半糖',
  CONSTRAINT ck_oi_quantity CHECK (quantity > 0),
  CONSTRAINT ck_oi_price CHECK (unit_price >= 0),
  CONSTRAINT fk_oi_order FOREIGN KEY (order_id) REFERENCES orders (order_id) ON DELETE CASCADE,
  CONSTRAINT fk_oi_item  FOREIGN KEY (item_id)  REFERENCES menu_items (item_id)
) COMMENT='點餐明細';

-- 11. 付款紀錄（一筆點餐可分多次付款）
CREATE TABLE payments (
  payment_id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id          INT UNSIGNED  NOT NULL,
  payment_method_id INT UNSIGNED  NOT NULL,
  amount            DECIMAL(10,0) NOT NULL,
  status            ENUM('paid','refunded') NOT NULL DEFAULT 'paid' COMMENT '已付款、已退款',
  transaction_no    VARCHAR(20)   NOT NULL COMMENT '交易序號（日期＋流水號），對帳用',
  paid_at           DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_payments_no UNIQUE (transaction_no),
  CONSTRAINT ck_payments_amount CHECK (amount > 0),
  CONSTRAINT fk_payments_order  FOREIGN KEY (order_id) REFERENCES orders (order_id),
  CONSTRAINT fk_payments_method FOREIGN KEY (payment_method_id) REFERENCES payment_methods (payment_method_id)
) COMMENT='付款紀錄';

-- 12. 過敏原（食藥署規定須標示的 11 類）
CREATE TABLE allergens (
  allergen_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(20)       NOT NULL,
  name_en     VARCHAR(40)       NOT NULL DEFAULT '' COMMENT '英文；空白時顯示中文',
  sort_order  SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT uq_allergens_name UNIQUE (name)
) COMMENT='過敏原';

-- 13. 品項過敏原（菜單與過敏原是多對多；不把多個值塞在同一欄，才符合第一正規化）
CREATE TABLE menu_item_allergens (
  item_id     INT UNSIGNED NOT NULL,
  allergen_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (item_id, allergen_id),
  CONSTRAINT fk_mia_item     FOREIGN KEY (item_id)     REFERENCES menu_items (item_id) ON DELETE CASCADE,
  CONSTRAINT fk_mia_allergen FOREIGN KEY (allergen_id) REFERENCES allergens (allergen_id)
) COMMENT='品項過敏原';
