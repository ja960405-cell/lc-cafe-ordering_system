// 收銀畫面與後台的操作測試，不用開瀏覽器：用 jsdom 執行網頁程式，連到真的 PHP 和資料庫。會建立資料，跑完請重新匯入
// 需要 npm 套件 jsdom；設定 LC_URL（結尾要有 /），設 LC_SNAP 會把每個畫面的 HTML 存到那個資料夾
const {JSDOM,CookieJar,VirtualConsole}=require('jsdom'),fs=require('fs');
const B=process.env.LC_URL,OUT=process.env.LC_SNAP;let bad=0;
const ok=(n,v,i='')=>{if(!v)bad++;console.log(v?'通過':'失敗',n,v?'':JSON.stringify(i))};
const jar=new CookieJar();const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function http(u,o={}){const r=await fetch(u,{redirect:'manual',...o,headers:{...o.headers,cookie:jar.getCookieStringSync(u)}});for(const c of r.headers.getSetCookie())jar.setCookieSync(c,u);if(r.status>=300&&r.status<400)return http(new URL(r.headers.get('location'),u).href);return r}
let st=null; // 同一個分頁的 sessionStorage
async function page(path){const r=await http(B+path),html=await r.text();const vc=new VirtualConsole();let nav=null;vc.on('jsdomError',e=>{if(/navigation/i.test(e.message))nav=true;else ok('JS '+path,false,e.message+(e.detail?.stack||''))});
 const src=html.replace(/<script src="([^"]+)"><\/script>/g,(m,s)=>'<script>'+fs.readFileSync(require('path').join(__dirname+'/../public',path.split('/')[1]===undefined?'':path.split('/')[0],s),'utf8')+'</script>');
 const d=new JSDOM(src,{url:r.url||B+path,runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){w.fetch=(u,o)=>http(new URL(u,B+path).href,o);w.crypto.getRandomValues??=a=>require('crypto').webcrypto.getRandomValues(a);if(st)for(const[k,v]of st)w.sessionStorage.setItem(k,v);w.HTMLElement.prototype.matches??=()=>false}});
 const w=d.window,doc=w.document,$=s=>doc.querySelector(s),$$=s=>[...doc.querySelectorAll(s)];
 const p={w,$,$$,url:r.url,html,nav:()=>nav,text:s=>$(s)?.textContent.trim(),
  click(t,scope='body'){const b=$$(scope+' button,'+scope+' a').find(b=>b.textContent.trim()===t||b.dataset.key===t);if(!b)throw Error('找不到按鈕 '+t+' @'+path);if(b.disabled)throw Error('按鈕反灰 '+t);b.click()},
  dish(t){const b=$$('.dish').find(b=>b.querySelector('b').textContent===t);b.click()},
  keys(s){for(const c of s)$(`#nums [data-n="${c}"]`).click()},enter(){$('#nums .ok').click()},
  off(k){return $(`#keys [data-key="${k}"]`).disabled},
  async wait(){for(let i=0;i<100;i++){await sleep(20);if(!$('#go')||$('#go').textContent!=='處理中')return}},
  keep(){st=Object.entries(w.sessionStorage).map(([k])=>[k,w.sessionStorage.getItem(k)])},
  snap(n){if(!OUT)return;for(const e of $$('input'))if(e.type!=='checkbox')e.setAttribute('value',e.value);for(const e of $$('select'))for(const o of e.options)o.toggleAttribute('selected',o.selected);for(const e of $$('textarea'))e.textContent=e.value;fs.writeFileSync(`${OUT}/${n}.html`,'<!doctype html>'+doc.documentElement.outerHTML)}};return p}
async function form(path,f,btn){const p=await page(path);const b=new URLSearchParams();const F=p.$$('form').find(x=>x.querySelector('[name=do],[name=username]')&&(!btn||[...x.querySelectorAll('button')].some(y=>y.textContent.trim()===btn)));for(const e of F.querySelectorAll('input,select,textarea'))if(e.name&&(!/checkbox/.test(e.type)||e.checked)&&!(e.name in f))b.append(e.name,e.value);for(const[k,v]of Object.entries(f))if(v!==null)for(const x of[v].flat())b.append(k,x);const r=await http(p.url,{method:'POST',body:b});const t=await r.text();return t.match(/class="flash[^>]*>([^<]*)/)?.[1]||''}
(async()=>{
let p=await page('pos/');ok('未登入導向登入頁',/login/.test(p.url));p.snap('login');
ok('密碼錯誤',/錯誤/.test(await form('pos/login.php',{username:'staff1',password:'x'})));
await form('pos/login.php',{username:'staff1',password:'test1234'});
p=await page('pos/index.php');ok('進收銀畫面，左上角是圖案',p.text('#place')==='新的點餐'&&!!p.$('#place svg')&&!!p.$('#place .sr'));
ok('平時優惠券反灰',p.off('coupon')&&p.off('custom')&&p.off('send')&&p.$('#go').disabled);p.snap('till-empty');
p.click('咖啡','#tabs');p.dish('拿鐵');ok('飲料直接問溫度甜度',/客製化/.test(p.text('#pane h2')));
p.click('少冰','#pane');p.click('半糖','#pane');p.snap('till-custom');p.click('完成','#pane');
ok('總覽顯示客製化',/少冰、半糖/.test(p.text('#bill')),p.text('#bill'));
p.keys('2');p.enter();ok('直接按數字改數量',/×2/.test(p.text('#bill'))&&p.text('.due b')==='$200',p.text('.due'));
p.click('甜點','#tabs');p.dish('巴斯克乳酪蛋糕');ok('售完不能點',p.$$('.dish').find(b=>/提拉米蘇/.test(b.textContent)).disabled);
p.click('price','#keys');p.keys('100');p.enter();ok('改價',p.text('.due b')==='$300'&&/原價 \$130/.test(p.text('#bill')),p.text('#sums'));p.snap('till-menu');
p.click('member','#keys');p.keys('0911111111');p.enter();await p.wait();ok('不是會員只顯示未加入會員',/0911-111-111未加入會員/.test(p.text('#pane'))&&!/加入會員$/.test(p.$$('#pane button').map(b=>b.textContent).join())&&p.text('#who')==='未登入',p.text('#pane'));p.snap('till-missing');
p.keys('0900');p.snap('till-member');p.keys('000002');p.enter();await p.wait();ok('會員登入後優惠券可以按',p.text('#who')==='測試會員乙'&&!p.off('coupon'),p.text('#who'));
p.click(p.$$('#pane .opt').find(b=>/滿 200/.test(b.textContent)).textContent.trim(),'#pane');ok('用券折 30',p.text('.due b')==='$270',p.text('#sums'));p.snap('till-coupon');
p.click('note','#keys');const t=p.$('#note');t.value='餐點一起上';t.dispatchEvent(new p.w.Event('input'));ok('備註',/餐點一起上/.test(p.text('#bill')));p.click('完成','#pane');
p.keep();p=await page('pos/index.php');ok('離開再回來，點到一半的還在',p.text('.due b')==='$270',p.text('#sums'));
p.$('#go').click();p.$('#go').click();ok('沒選內用外帶不能收款',/內用或外帶/.test(p.text('#err')),p.text('#err'));
p.click('外帶','#pane');p.keys('500');p.snap('till-pay');p.enter();ok('找零',/找零\$230/.test(p.text('.out')),p.text('.out'));
p.$('#go').click();p.$('#go').click();await p.wait();ok('收款完成',/已收款/.test(p.text('#pane'))&&/找零 \$230/.test(p.text('#pane')),p.text('#pane')+p.text('#err'));p.snap('till-done');const id=p.text('#pane').match(/#(\d+)/)[1];
st=null;p=await page('pos/order.php?id='+id);ok('訂單紀錄正確',/\$270/.test(p.text('.total'))&&/餐點一起上/.test(p.text('.facts'))&&/測試店員一/.test(p.text('.facts'))&&/測試會員乙/.test(p.text('.facts')),p.text('main'));p.snap('order');
// 內用：先送單，再整桌結帳
p=await page('pos/index.php');p.click('輕食','#tabs');p.dish('凱薩沙拉');p.click('send','#keys');p.click('內用','#pane');p.snap('till-send');p.$$('#pane .opt').find(b=>/^A2/.test(b.textContent)).click();p.$('#go').click();await p.wait();ok('先送單',/已送單/.test(p.text('#pane')),p.text('#err'));
// 顧客手機也在 A2 點了一份
const c=await page('?seat=A2');const csrf=c.w.LC.csrf;let r=await http(B+'submit.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({csrf,key:'k1',seat:'A2',items:[{item_id:1,quantity:2,customization:'熱、無糖',unit_price:1}],note:''})});ok('顧客送單',r.status===200,await r.text());
p=await page('pos/seats.php');ok('座位用餐中、未收金額',/A2用餐中/.test(p.text('.table.busy').replace(/\s/g,''))&&/260/.test(p.text('main')),p.text('.tables'));p.snap('seats');
p=await page('pos/orders.php');ok('看板',p.$$('.board section').length===3&&/熱、無糖/.test(p.text('.board')));p.snap('orders');
p=await page('pos/index.php?seat=A2');ok('整桌兩張單一起',p.text('.due b')==='$260'&&p.$$('#bill .cap').length===2,p.text('#bill'));
p.$$('.li')[0].click();ok('已送出的只能改價',!p.off('price')&&p.off('qty')&&p.off('remove')&&p.off('custom'));p.click('price','#keys');p.keys('100');p.enter();await p.wait();ok('改已送出的單價',p.text('.due b')==='$240',p.text('.due b')+p.text('#err'));
p.click('茶飲','#tabs');p.dish('伯爵紅茶');p.click('熱','#pane');p.click('完成','#pane');ok('整桌再加點',/這次加點/.test(p.text('#bill'))&&p.text('.due b')==='$300');p.snap('till-table');
p.$('#go').click();p.click('LINE Pay','#pane');ok('非現金沒有找零',!p.$('.out'));p.$$('.num2')[0].click();p.keys('100');p.enter();p.snap('till-split');p.$('#go').click();await p.wait();ok('分次收款',/已收 \$100/.test(p.text('#pane'))&&/200 未收/.test(p.text('#pane')),p.text('#pane')+p.text('#err'));
p=await page('pos/index.php?seat=A2');ok('還剩 200',p.text('.due b')==='$200',p.text('#sums'));
// 畫面打開後客人又加點
await http(B+'submit.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({csrf,key:'k2',seat:'A2',items:[{item_id:4,quantity:1}],note:''})});
p.$('#go').click();p.$('#go').click();await p.wait();ok('有新點餐先擋下並更新畫面',/新的點餐/.test(p.text('#err'))&&p.text('.due b')==='$260',p.text('#err')+p.text('.due b'));
p.$('#go').click();await p.wait();ok('再按一次就收款',/已收款/.test(p.text('#pane')),p.text('#pane')+p.text('#err'));
const admins=['index','order','members','menu','coupons','employees','settings'];
ok('登入 POS 不等於登入後台',(await Promise.all(admins.map(x=>http(B+`admin/${x}.php`)))).every(r=>/admin\/login/.test(r.url)));
ok('POS 沒有後台的連結',!/admin|後台/.test((await page('pos/orders.php')).html+(await page('pos/seats.php')).html+(await page('pos/index.php')).html));
ok('店員不能登入後台',/只有管理者/.test(await form('admin/login.php',{username:'staff1',password:'test1234'}))&&/admin\/login/.test((await http(B+'admin/index.php')).url));(await page('admin/login.php')).snap('admin-login');
// 後台
await form('admin/login.php',{username:'manager',password:'test1234'});ok('後台登入後，POS 還是原本的店員',/測試店員一/.test((await page('pos/index.php')).text('.op'))&&/測試店長/.test((await page('admin/index.php')).text('.op')));
ok('新增會員',/已新增/.test(await form('admin/members.php?new',{phone:'0912-345-678',name:'新會員'},'新增會員')));ok('手機重複',/已經是會員/.test(await form('admin/members.php?new',{phone:'0912345678',name:'x'},'新增會員')));
ok('發券',/已發券/.test(await form('admin/members.php?id=2',{coupon:2,expires:'2027-12-31'},'發券')));ok('改會員、設定網頁密碼',/已更新/.test(await form('admin/members.php?id=3',{name:'測試會員丙二',password:'cake-2026'},'儲存')));{const c=(await page('member.php')).$('main [name=csrf]').value,r=await http(B+'member.php',{method:'POST',body:new URLSearchParams({csrf:c,do:'login',phone:'0900000003',password:'cake-2026'})});ok('店長設好密碼後會員可以登入',/測試會員丙二，您好/.test(await r.text()))}
ok('新增優惠券',/已儲存/.test(await form('admin/coupons.php?new',{name:'聖誕折 50',discount_type:'amount',discount_value:50,min_spend:300})));ok('百分比不能超過 100',/1 到 100/.test(await form('admin/coupons.php?new',{name:'x',discount_type:'percent',discount_value:150,min_spend:0})));
ok('用過的券不能改折扣',/用過/.test(await form('admin/coupons.php?id=1',{discount_value:99})));ok('用過的券可以改名',/已儲存/.test(await form('admin/coupons.php?id=1',{name:'滿兩百折三十'})));
ok('新增員工',/已儲存/.test(await form('admin/employees.php?new',{name:'新店員',job_title:'工讀',username:'staff3',password:'abcd1234'})));ok('帳號重複',/已經有人/.test(await form('admin/employees.php?new',{name:'y',job_title:'z',username:'staff3',password:'abcd1234'})));ok('不能停用自己',/自己/.test(await form('admin/employees.php?id=1',{is_active:null})));
ok('新增分類',/已儲存/.test(await form('admin/menu.php',{name:'季節限定',name_en:'Seasonal',sort_order:9},'新增分類')));ok('改庫存',/已儲存/.test(await form('admin/menu.php?id=9',{stock:'5'})));
ok('新增餐點',/已儲存/.test(await form('admin/menu.php?new',{name:'測試新品',price:'50',stock:'3','allergens[]':['1','6']})));
ok('停用有客人的桌子',/未結束/.test(await form('admin/settings.php',{do:'toggle',id:3},'停用')));ok('停用付款方式',/已更新/.test(await form('admin/settings.php',{do:'method',id:4},'停用')));
for(const [n,u] of [['members','members.php'],['admin-order','order.php?id='+id],['member','members.php?id=2'],['history','index.php'],['menu','menu.php'],['menu-edit','menu.php?id=2'],['coupons','coupons.php'],['employees','employees.php'],['employee-new','employees.php?new'],['settings','settings.php']]){p=await page('admin/'+u);p.snap(n);ok('頁面沒有 PHP 訊息 '+n,!/Warning|Deprecated|Notice|Fatal/.test(p.html))}
p=await page('pos/index.php');ok('停用的付款方式不出現',!p.w.POS.methods.some(m=>m.name==='街口支付'));
p=await page('admin/index.php');await http(B+'admin/logout.php',{method:'POST',body:new URLSearchParams({csrf:p.$('[name=csrf]').value})});ok('後台登出不影響 POS',/admin\/login/.test((await http(B+'admin/menu.php')).url)&&/pos\/index/.test((await http(B+'pos/index.php')).url));console.log('失敗數',bad);process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(1)});
