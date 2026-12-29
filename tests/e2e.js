const {chromium,devices}=require('playwright');(async()=>{
const SH=process.env.LC_SHOTS||'docs/screenshots';
const b=await chromium.launch();const B=process.env.LC_URL||'http://127.0.0.1:8000/';let bad=0;
const ok=(n,v,i='')=>{if(!v)bad++;console.log(v?'通過':'失敗',n,v?'':i)};
const watch=p=>{p.on('pageerror',e=>ok('JS',0,e.message));p.on('dialog',d=>d.accept())};
const cust=await(await b.newContext({...devices['iPhone 13']})).newPage();watch(cust);
const add=async(p,n)=>{await p.click(`[aria-label="選擇${n}"]`);await p.click('text=加入購物車')};
await cust.goto(B+'?seat=A2');for(const n of ['拿鐵','抹茶拿鐵','巴斯克乳酪蛋糕'])await add(cust,n);
await cust.click('#cartbar');await cust.click('#send');await cust.waitForSelector('#sent[open]');await cust.goto(B+'detail.php?seat=A2');await cust.locator('.log a').first().click();await cust.waitForURL(/order\.php/);const id=+cust.url().match(/id=(\d+)/)[1];
const ctx=await b.newContext({viewport:{width:1280,height:800},deviceScaleFactor:2});const p=await ctx.newPage();watch(p);
const flash=()=>p.locator('.flash').first().innerText();const due=()=>p.locator('.due b').innerText();const shot=(n,full)=>p.screenshot({path:SH+'/'+n+'.png',fullPage:!!full});
const key=k=>p.click(`#keys [data-key="${k}"]`),num=async s=>{for(const c of s)await p.click(`#nums [data-n="${c}"]`);await p.click('#nums .ok')},opt=t=>p.locator('#pane .opt',{hasText:t}).click();
await p.goto(B+'pos/');ok('未登入導向登入頁',/login/.test(p.url()));
const login=async(u,w,at='pos')=>{await p.goto(B+at+'/login.php');await p.fill('[name=username]',u);await p.fill('[name=password]',w);await p.click('main button')};
await login('staff1','wrong');ok('密碼錯誤',(await flash()).includes('錯誤'));
await login('staff1','test1234');await p.waitForURL(/pos\/index/);
// 收銀畫面要剛好一個螢幕，每個按鈕都看得到、按得到
const fit=n=>p.evaluate(()=>{const v=e=>{const r=e.getBoundingClientRect();return r.width>=40&&r.height>=36&&r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1};return document.documentElement.scrollHeight<=innerHeight+1&&[...document.querySelectorAll('#keys button,#nums button,#go,#tabs button')].every(v)}).then(v=>ok('一個畫面放得下 '+n,v));
for(const [w,h] of [[1280,800],[1366,768],[1024,768],[1920,1080]]){await p.setViewportSize({width:w,height:h});await fit(w+'x'+h)}await p.setViewportSize({width:1280,height:800});
await p.click('#tabs >> text=咖啡');await p.click('.dish:has-text("拿鐵")');await opt('少冰');await opt('半糖');await p.click('#pane >> text=完成');await num('2');await p.click('#tabs >> text=甜點');await p.click('.dish:has-text("巴斯克")');await key('price');await num('100');ok('改價後 300',await due()==='$300',await due());await shot('06-pos-till');
await key('member');await num('0900000002');await p.waitForSelector('#pane .ways2');await opt('滿 200 折 30');ok('折 30 後 270',await due()==='$270',await due());await p.click('#go');await opt('外帶');await num('500');ok('找零',(await p.innerText('.out')).includes('230'));await shot('07-pos-pay');await p.click('#go');await p.waitForSelector('.over');ok('收款',(await p.innerText('.over')).includes('找零 $230'));
await p.goto(B+'pos/orders.php');await shot('05-board');const card=()=>p.locator('.card',{hasText:'#'+id+'　'});await card().getByRole('button',{name:'接單'}).click();ok('接單',(await flash()).includes('製作中'));
await p.goto(B+'pos/seats.php');await shot('10-seats');await p.click('.table:has-text("A2")');ok('整桌 340',await due()==='$340',await due());await p.click('#go');await opt('LINE Pay');await p.click('#go');await p.waitForSelector('.over');
await p.goto(B+'pos/orders.php');await card().getByRole('button',{name:'製作完成'}).click();await card().getByRole('button',{name:'完成訂單'}).click();await cust.reload();ok('顧客看到已完成',(await cust.innerText('.status'))==='已完成');
await p.goto(B+'pos/order.php?id='+(id+1));await shot('07-paid',1);await p.click('text=取消並退款');ok('取消',(await p.innerText('.status'))==='已取消');
await login('staff1','test1234','admin');ok('店員不能登入後台',(await flash()).includes('管理者'));await login('manager','test1234','admin');await p.waitForURL(/admin\/index/);await p.goto(B+'admin/members.php?id=2');ok('取消後券回來',(await p.innerText('main')).includes('可使用'));await shot('08-members',1);
await p.goto(B+'admin/menu.php?id=9');await p.fill('[name=stock]','5');await p.click('text=儲存');ok('改庫存',(await flash()).includes('已儲存'));await shot('09-menu-admin',1);
await p.goto(B+'admin/menu.php?new');await p.fill('[name=name]','測試新品');await p.fill('[name=price]','50');await p.click('text=儲存');const alg=async()=>{await cust.goto(B+'?seat=A2');return (await cust.locator('.item',{hasText:'測試新品'}).locator('.alg').innerText()).replace(/\s+/g,' ')};
r=await alg();ok('新餐點未確認過敏原顯示請洽店員',r.endsWith('請洽店員'),r);await p.locator('tr',{hasText:'測試新品'}).getByRole('link').click();await p.getByLabel('花生').check();await p.getByLabel('芝麻').check();await p.locator('[name=allergens_checked]').check();await p.click('text=儲存');r=await alg();ok('勾選後顯示過敏原',r.endsWith('花生、芝麻'),r);
// 極端情況：長品名、高價格、過敏原由少到全勾，都不能擠到價格或超出畫面
const names=await p.locator('[name="allergens[]"]').count();for(const n of [4,6,names]){await p.goto(B+'admin/menu.php');await p.locator('tr',{hasText:'測試新品'}).getByRole('link').click();await p.fill('[name=name]','測試新品超級無敵豪華海陸雙拼總匯');await p.fill('[name=price]','12345');const c=p.locator('[name="allergens[]"]');for(let i=0;i<names;i++)await c.nth(i).setChecked(i<n);await p.click('text=儲存');
for(const [w,u,open] of [[390,'?seat=A2',0],[390,'?seat=A2',1],[340,'?seat=A2',1],[390,'',0],[1280,'',0]]){await cust.setViewportSize({width:w,height:844});await cust.goto(B+u);if(open)await cust.click('#rail a');const m=await cust.locator('.item',{hasText:'測試新品'}).evaluate(e=>{const b=e.querySelector('.row b').getBoundingClientRect(),a=e.querySelector('.alg').getBoundingClientRect(),i=e.getBoundingClientRect();return {gap:Math.round(a.left-b.right),below:a.top>=b.bottom-1,in:a.right<=i.right+1&&a.bottom<=i.bottom+1,over:document.documentElement.scrollWidth>innerWidth}});ok(`過敏原 ${n} 種／寬 ${w}${open?'／籤頁展開':''}`,(m.gap>=12||m.below)&&m.in&&!m.over,JSON.stringify(m));
if(w===390&&!open&&u&&n===names){await cust.locator('.item',{hasText:'測試新品'}).scrollIntoViewIfNeeded();await cust.screenshot({path:(process.env.LC_TMP||SH)+'/x-many.png'})}}}
await cust.setViewportSize({width:390,height:664});
await p.goto(B+'admin/settings.php');ok('QR',await p.locator('.qr svg').count()===7);
await p.goto(B+'admin/index.php');await p.screenshot({path:SH+'/11-history.png',fullPage:true});
await p.setViewportSize({width:1024,height:768});for(const x of ['pos/index.php','pos/orders.php','pos/order.php?id='+id,'pos/seats.php','admin/index.php','admin/order.php?id='+id,'admin/members.php','admin/members.php?id=2','admin/menu.php','admin/menu.php?id=2','admin/coupons.php?new','admin/employees.php?new','admin/settings.php']){await p.goto(B+x);ok('平板橫放不破版 '+x,await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}
console.log('失敗數',bad);await b.close();process.exitCode=bad?1:0})().catch(e=>{console.error(e);process.exit(1)})
