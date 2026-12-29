<?php
// 電子菜單：?seat=A1 內用、?mode=takeout 外帶、其他為純瀏覽菜單（不能點餐）；店員代客點餐再加 &staff=1
require __DIR__ . '/../src/bootstrap.php';
require __DIR__ . '/../src/orders.php';
$seatCode = is_string($_GET['seat'] ?? null) ? $_GET['seat'] : '';
$seat = $seatCode !== '' ? q('SELECT * FROM seats WHERE seat_code=? AND is_active=1', [$seatCode])->fetch() : null;
$takeout = !$seatCode && ($_GET['mode'] ?? '') === 'takeout';
lang();
$byStaff = isset($_GET['staff']) && staff();
$canOrder = $seat || $takeout;
$cats = q('SELECT * FROM menu_categories ORDER BY sort_order')->fetchAll();
$items = [];
foreach (q("SELECT m.*, (SELECT GROUP_CONCAT(" . (lang() === 'en' ? "COALESCE(NULLIF(a.name_en,''), a.name)" : 'a.name') . " ORDER BY a.sort_order SEPARATOR '" . (lang() === 'en' ? ', ' : '、') . "') FROM menu_item_allergens x JOIN allergens a USING (allergen_id) WHERE x.item_id=m.item_id) AS allergens,
    (SELECT COUNT(*) FROM menu_item_allergens x WHERE x.item_id=m.item_id) AS allergen_count
    FROM menu_items m WHERE m.is_active=1 ORDER BY m.item_id") as $i) $items[$i['category_id']][] = $i;
$cats = array_filter($cats, fn($c) => isset($items[$c['category_id']]));
$_SESSION['submit_key'] = bin2hex(random_bytes(8)); // 防止重複送單
$where = $seat ? T('內用　桌號 %s', $seat['seat_code']) : ($takeout ? T('外帶') : T('菜單'));
$sent = $seat && !$byStaff && ($_SESSION['just_sent'] ?? null) === $seat['seat_code']; // 剛送出訂單，只顯示一次
if ($sent) unset($_SESSION['just_sent']);
page_top(T('菜單'), '', $canOrder ? 'menu ordering' : 'menu browse');
?>
<?php if (!$canOrder) web_top($where, 'index.php');
else shop_top($where . ($byStaff ? '（代客點餐）' : ''), $byStaff ? '<a class="btn" href="pos/">回 POS</a>' : ($seat ? '<a class="btn" href="detail.php' . h(shop_query($seat['seat_code'], false)) . '">' . T('點餐明細') . '</a>' : '')) ?>
<?php if (!$canOrder) echo contact('contact below') ?>
<?php if ($seatCode && !$seat): ?><p class="flash err"><?= h(T('找不到桌號「%s」，請重新掃描桌上的 QR code。', $seatCode)) ?></p><?php endif ?>
<div class="shop">
<nav class="rail" id="rail" aria-label="<?= T('餐點分類') ?>"><button class="fold" id="fold" aria-label="<?= T('收起分類') ?>"><svg viewBox="0 0 30 26" aria-hidden="true"><path d="M14 4 5 13 14 22M25 4 16 13 25 22"/></svg></button>
<?php foreach ($cats as $c): ?><a href="#c<?= $c['category_id'] ?>"><span><?= h(L($c, 'name')) ?></span></a><?php endforeach ?></nav>
<main>
<?php foreach ($cats as $c): ?>
<section id="c<?= $c['category_id'] ?>"><h2><?= h(L($c, 'name')) ?></h2><div class="list">
<?php foreach ($items[$c['category_id']] as $i): $out = $i['stock'] < 1; ?>
<article class="item<?= $out ? ' out' : '' ?>">
<?php if ($i['image_path']): ?><img src="<?= h($i['image_path']) ?>" alt="" loading="lazy"><?php endif ?>
<div class="body"><h3><?= h(L($i, 'name')) ?></h3><p><?= h(L($i, 'description')) ?></p>
<div class="row<?= $i['allergen_count'] > 6 ? ' many' : '' ?>"><b><?= money($i['price']) ?><?php if ($out): ?><small><?= T('售完') ?></small><?php endif ?></b>
<span class="alg"><i><?= T('可能過敏原') ?></i><?= h($i['allergens_checked'] ? ($i['allergens'] ?? T('無')) : T('請洽店員')) ?></span>
<?php if ($canOrder && !$out): ?><button class="add" data-id="<?= $i['item_id'] ?>" data-name="<?= h(L($i, 'name')) ?>" data-price="<?= (int)$i['price'] ?>" data-stock="<?= $i['stock'] ?>" data-drink="<?= (int)$i['is_drink'] ?>" aria-label="<?= h(T('選擇%s', L($i, 'name'))) ?>"></button><?php endif ?>
</div></div></article>
<?php endforeach ?></div></section>
<?php endforeach ?>
</main></div>
<?php if (!$canOrder): ?><nav class="map" aria-label="<?= T('網頁導覽') ?>"><h2><?= T('網頁導覽') ?></h2><div>
<p><a href="member.php"><?= T('會員') ?></a></p>
<p><b><?= T('菜單') ?></b><?php foreach ($cats as $c): ?><a href="#c<?= $c['category_id'] ?>"><?= h(L($c, 'name')) ?></a><?php endforeach ?></p>
<p><a href="contact.php"><?= T('聯絡方式') ?></a></p></div></nav><?php endif ?>
<footer class="foot"><?= T('過敏原僅供參考，廚房可能交叉接觸，對食物過敏請先告知店員。') ?><?php if (!$canOrder): ?><br><?= T('內用請掃描桌上的 QR code 點餐，外帶請洽櫃台。圖片僅供參考。') ?><?php endif ?></footer><?php if (!$canOrder): ?><a class="totop" id="totop" href="#" aria-label="<?= T('回到最上面') ?>" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 14l7-7 7 7M12 7v13"/></svg><span><?= T('回到最上面') ?></span></a><?php endif ?>
<script src="assets/rail.js"></script>
<?php if ($canOrder): ?>
<button id="cartbar" class="cartbar" hidden></button>
<dialog id="pick" class="sheet"><form method="dialog"><h2></h2>
<div class="drink"><fieldset><legend><?= T('溫度') ?></legend><?php foreach (['正常冰', '少冰', '去冰', '熱'] as $k => $o): ?><label><input type="radio" name="ice" value="<?= $o ?>"<?= $k ? '' : ' checked' ?>><?= T($o) ?></label><?php endforeach ?></fieldset>
<fieldset><legend><?= T('甜度') ?></legend><?php foreach (['無糖', '微糖', '半糖', '全糖'] as $k => $o): ?><label><input type="radio" name="sugar" value="<?= $o ?>"<?= $k ? '' : ' checked' ?>><?= T($o) ?></label><?php endforeach ?></fieldset></div>
<label class="field"><?= T('其他需求') ?><input name="extra" maxlength="60" placeholder="<?= T('例：不要醬') ?>"></label>
<div class="qty"><button type="button" data-d="-1" aria-label="<?= T('減少') ?>">−</button><output>1</output><button type="button" data-d="1" aria-label="<?= T('增加') ?>">＋</button></div>
<div class="row"><button class="btn plain" value="no"><?= T('取消') ?></button><button class="btn" value="ok"><?= T('加入購物車') ?></button></div><p class="tip"><?= T('（請按空白處回到畫面）') ?></p></form></dialog>
<dialog id="cart" class="sheet"><h2><?= T('購物車') ?></h2><div id="lines"></div>
<label class="field"><?= T('整單備註') ?><input id="note" maxlength="200"></label><?php if ($takeout): $slots = pickup_slots(); $wk = ['日', '一', '二', '三', '四', '五', '六']; ?>
<div class="two"><label class="field"><?= T('取餐日期') ?><select id="pday"><?php if ($byStaff): ?><option value="">現場等候</option><?php endif ?><?php foreach ($slots as $day => $times): $ts = strtotime($day); ?><option value="<?= $day ?>" data-times="<?= implode(',', $times) ?>"><?= $day === date('Y-m-d') ? T('今天') . ' ' : '' ?><?= lang() === 'en' ? date('D n/j', $ts) : date('n/j', $ts) . '（' . $wk[(int)date('w', $ts)] . '）' ?></option><?php endforeach ?></select></label>
<label class="field"><?= T('取餐時間') ?><select id="ptime"></select></label></div><?php endif ?>
<p id="err" class="flash err" role="alert" hidden></p>
<div class="row"><button class="btn plain" id="close"><?= T('繼續點餐') ?></button><button class="btn" id="send"><?= T('送出訂單') ?></button></div><p class="tip"><?= T('（請按空白處回到畫面）') ?></p></dialog>
<?php if ($sent): ?><dialog id="sent"><h2><?= T('已送出訂單') ?></h2><p class="tip"><?= T('（請按空白處回到畫面）') ?></p></dialog><?php endif ?>
<script>window.LC = <?= json_encode(['csrf' => csrf(), 'key' => $_SESSION['submit_key'], 'seat' => $seat['seat_code'] ?? null, 'staff' => (bool)$byStaff,
    't' => array_combine($w = ['移除', '「%s」只剩 %s 份，都在購物車裡了', '連線失敗，請再按一次送出', '正常冰', '少冰', '去冰', '熱', '無糖', '微糖', '半糖', '全糖'], array_map(fn($x) => str_replace(['%1$s', '%2$s'], ['{1}', '{2}'], lang() === 'en' ? T($x) : preg_replace_callback('/%s/', function () { static $n = 0; return '{' . (++$n % 2 ?: 2) . '}'; }, $x)), $w))], JSON_HEX_TAG | JSON_HEX_AMP) ?>;</script>
<script src="assets/menu.js"></script>
<?php endif ?></body></html>
