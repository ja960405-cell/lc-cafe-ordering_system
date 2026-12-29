# L & C Caffee 點餐系統

> **這是「資料庫系統與實習」的期末作業。**

>  **開始的ER圖和DB建立，到初始的PHP架構與編寫皆為人工，僅後續的美化與檢核加上GIT的部分建立上傳是由AI輔助完成。**

## 系統介紹

咖啡廳的點餐系統，菜單、訂單、付款和會員資料都存在 MySQL，再用 PHP 網頁操作。

- **顧客：** 掃桌上的 QR code 點餐，或預訂外帶。可以選溫度和甜度、看過敏原、切換中英文。
- **店員：** 用櫃台 POS 點餐、接單、收款，並查看每一桌的狀況。
- **店長：** 用後台看帳務，管理菜單、優惠券、會員、員工和桌子。

線上付款只做到選擇付款方式，不會真的扣款。

## 範例網頁

> **這是範例。** 範例用的是模擬資料，沒有連接資料庫。操作僅存於瀏覽器，隨時可以重設。

### ▶ [資料庫預覽](https://ja960405-cell.github.io/lc-caffee-ordering/demo/database.html)

不用安裝就能看 13 張表的欄位、關聯和測試資料，只能看，不能修改。

### ▶ [開啟範例網頁](https://ja960405-cell.github.io/lc-caffee-ordering/demo/)

| 直接前往 | 內容 |
|---|---|
| [內用點餐](https://ja960405-cell.github.io/lc-caffee-ordering/demo/menu.html?seat=C1) | 選餐點、送出訂單、看明細、結帳 |
| [外帶點餐](https://ja960405-cell.github.io/lc-caffee-ordering/demo/menu.html?mode=takeout) | 選取餐時間、填取餐人 |
| [網頁菜單](https://ja960405-cell.github.io/lc-caffee-ordering/demo/menu.html) | 只能看菜單，另有會員和聯絡方式 |
| [櫃台 POS](https://ja960405-cell.github.io/lc-caffee-ordering/demo/pos/index.html) | 點餐收款、訂單、座位，請用電腦或平板開 |
| [店家後台](https://ja960405-cell.github.io/lc-caffee-ordering/demo/admin/index.html) | 帳務、菜單、優惠券、會員、員工、設定，請用電腦或平板開 |

## 安裝

### ⬇ [安裝檔下載 lc-caffee-install.zip](packages/lc-caffee-install.zip?raw=true)

| 檔案 | 內容 |
|---|---|
| `安裝說明.txt` | 每一步的完整指令、備份方法和常見問題 |
| `sql.zip` | 建立資料庫和測試資料的 SQL |
| `web.zip` | 網頁檔 |

### 安裝前請注意：會不會蓋掉原本的檔案

| 你的情況 | 會發生什麼事 | 怎麼做 |
|---|---|---|
| 第一次安裝，MySQL 裡沒有叫 `lc_caffee` 的資料庫 | 不會動到你原有的資料 | 直接照下面的步驟做 |
| 以前裝過，或剛好有同名的 `lc_caffee` 資料庫 | `01_schema.sql` 會**刪除整個 `lc_caffee`** 再重新建立，裡面的資料無法復原 | 要保留的話，**先備份再匯入** |
| 電腦裡已經有舊的 `lc-caffee` 網頁資料夾 | 解壓縮到同一個位置，同名的檔案會被取代 | 先把舊資料夾改名，或解壓縮到新的空資料夾 |

其他名稱的資料庫不受影響。不確定有沒有同名資料庫時，用 root 登入 MySQL 執行 `SHOW DATABASES LIKE 'lc_caffee';`，沒有列出任何名稱就是沒有。

備份指令（在命令提示字元執行，會產生 `lc_caffee_backup.sql`）：

```
mysqldump -u root -p --databases lc_caffee --result-file=lc_caffee_backup.sql
```

### 安裝步驟

以 Windows 為例。

1. **準備 MySQL 和 PHP。** 安裝 MySQL 8.0 以上和 PHP 8.2 以上。PHP 可以用 XAMPP 內附的，但資料庫不行：XAMPP 內附的是 MariaDB，匯入會失敗，請另外安裝 MySQL。
2. **匯入資料庫。** 解壓縮 `sql.zip`，用 MySQL Workbench 先執行 `01_schema.sql`，再執行 `02_seed.sql`。完成後會多一個 `lc_caffee` 資料庫，裡面有 13 張表和測試資料。
3. **建立網頁要用的資料庫帳號。** 照 `安裝說明.txt` 第四步執行兩行 SQL，密碼自己取。
4. **設定網頁。** 解壓縮 `web.zip`，會得到 `lc-caffee` 資料夾，把它移到 `C:\`。複製裡面的 `config.local.example.php`，改名為 `config.local.php`，填入上一步的密碼。
5. **啟動。** 在命令提示字元進入 `lc-caffee` 資料夾，執行 `C:\xampp\php\php.exe -S localhost:8000 -t public`，視窗不要關掉。
6. **打開網頁。** 用瀏覽器開啟 `http://localhost:8000`，看到菜單就是安裝成功。POS 在 `/pos/`，後台在 `/admin/`，測試帳號寫在 `安裝說明.txt`。

## ER 圖

資料庫總共 13 張表，以「點餐」（`orders`）為中心。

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

**餐點照片來自免費圖庫，出處寫在[照片來源](public/img/照片來源.md)。字型是源泉圓體，採 SIL OFL 1.1 授權。店名、地址、電話、會員和員工都是虛構的。**
