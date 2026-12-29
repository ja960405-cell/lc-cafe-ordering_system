# L & C Caffee 點餐系統

> **這是「資料庫系統與實習」的期末作業。**

## 系統介紹

咖啡廳的點餐系統，菜單、訂單、付款和會員資料都存在 MySQL，再用 PHP 網頁操作。

- **顧客：** 掃桌上的 QR code 點餐，或預訂外帶。可以選溫度和甜度、看過敏原、切換中英文。
- **店員：** 用櫃台 POS 點餐、接單、收款，並查看每一桌的狀況。
- **店長：** 用後台看帳務，管理菜單、優惠券、會員、員工和桌子。

線上付款只做到選擇付款方式，不會真的扣款。

## 範例網頁

> **這是範例。** 範例用的是模擬資料，沒有連接資料庫。你的操作只存在自己的瀏覽器，別人看不到，隨時可以重設。

### ▶ [開啟範例網頁](https://ja960405-cell.github.io/lc-caffee-ordering/demo/)

| 直接前往 | 內容 |
|---|---|
| [內用點餐](https://ja960405-cell.github.io/lc-caffee-ordering/demo/menu.html?seat=C1) | 選餐點、送出訂單、看明細、結帳 |
| [外帶點餐](https://ja960405-cell.github.io/lc-caffee-ordering/demo/menu.html?mode=takeout) | 選取餐時間、填取餐人 |
| [網頁菜單](https://ja960405-cell.github.io/lc-caffee-ordering/demo/menu.html) | 只能看菜單，另有會員和聯絡方式 |
| [櫃台 POS](https://ja960405-cell.github.io/lc-caffee-ordering/demo/pos/index.html) | 點餐收款、訂單、座位，請用電腦或平板開 |
| [店家後台](https://ja960405-cell.github.io/lc-caffee-ordering/demo/admin/index.html) | 帳務、菜單、優惠券、會員、員工、設定，請用電腦或平板開 |

登入帳號都已經填好，直接按登入即可。

## 安裝

### ⬇ [下載安裝檔 lc-caffee-install.zip](packages/lc-caffee-install.zip?raw=true)

| 檔案 | 內容 |
|---|---|
| `安裝說明.txt` | 詳細的安裝步驟和常見問題 |
| `sql.zip` | 建立資料表和測試資料的 SQL |
| `web.zip` | 網頁檔 |

1. 準備 MySQL 8.0 以上和 PHP 8.2 以上（可以用 XAMPP 內附的 PHP）。
2. 依序匯入 `01_schema.sql` 和 `02_seed.sql`。第一個檔案會先刪除舊的 `lc_caffee` 資料庫。
3. 建立資料庫帳號，填進 `config.local.php`。
4. 啟動 PHP，開啟 `http://localhost:8000`。

XAMPP 內附的資料庫是 MariaDB，匯入會失敗，請用 MySQL。每一步的指令都寫在 `安裝說明.txt`。

## ER 圖

資料庫共 13 張表，以「點餐」（`orders`）為中心。

[![ER 圖](docs/ER圖.png)](docs/ER圖.png)

| 資料 | 資料表 | 說明 |
|---|---|---|
| 點餐 | `orders`、`order_items` | 一張訂單有多筆明細，同一個餐點可以有不同的客製化 |
| 菜單 | `menu_items`、`menu_categories`、`allergens`、`menu_item_allergens` | 餐點和過敏原是多對多，用 `menu_item_allergens` 連接 |
| 付款 | `payments`、`payment_methods` | 一張訂單可以分多次付款，每筆都有不重複的交易序號 |
| 會員 | `members`、`coupons`、`member_coupons` | `coupons` 是優惠券的種類，`member_coupons` 是會員手上的每一張券 |
| 店內 | `seats`、`employees` | 訂單沒有座位就是外帶；員工的密碼只存雜湊值 |

13 張表中有 12 張符合 BCNF。`orders` 同時存會員和優惠券，是為了讓資料庫直接擋下別人的券而刻意保留的例外。詳細說明在[資料表設計](資料表設計.md)。

## 專案內容

| 位置 | 內容 |
|---|---|
| [`db/`](db) | 建表和測試資料的 SQL |
| [`public/`](public)、[`src/`](src) | 正式的 PHP 網頁和共用程式 |
| [`demo/`](demo) | 範例網頁，不需要資料庫 |
| [`packages/`](packages) | 安裝檔和安裝說明 |
| [`docs/報告/`](docs/報告) | 期末報告的 Word 和 PDF |
| [`docs/開發說明.md`](docs/開發說明.md) | 檔案說明、HTTPS 和測試方法 |

餐點照片來自免費圖庫，出處寫在[照片來源](public/img/照片來源.md)。字型是源泉圓體，採 SIL OFL 1.1 授權。店名、地址、電話、會員和員工都是虛構的。
