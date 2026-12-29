const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),assert=require('node:assert/strict'),sharp=require('sharp');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 const errors=[];
 async function open(width,height,dpr=1){
   const p=await browser.newPage({viewport:{width,height},hasTouch:dpr>1,isMobile:dpr>1,deviceScaleFactor:dpr,locale:'zh-CN',timezoneId:'Asia/Shanghai'});
   p.setDefaultTimeout(11000);
   p.on('pageerror',e=>errors.push(e.message));
   await p.clock.install({time:new Date('2026-12-29T02:00:00Z')});
   await p.clock.pauseAt(new Date('2026-12-29T02:01:00Z'));
   await p.goto(pathToFileURL(path.resolve('晴日历.html')).href);
   await p.clock.runFor(1950);
   assert.equal(await p.locator('#dock .dock-lens').count(),1);
   assert.equal(await p.locator('.date-lens,.wet-print').count(),0);
   assert.equal(await p.locator('[aria-current=date] .today-ring').count(),1);
   return p;
 }
 const desktop=await open(1440,900);
 await desktop.screenshot({path:'桌面预览.png'});
 await desktop.close();
 const p=await open(390,844,2);
 await p.screenshot({path:'手机预览.png'});
 const closeup=async name=>p.screenshot({path:name+'.png',clip:{x:0,y:727,width:390,height:117}});
 await closeup('玻璃水池');
 const click=async css=>{
   const r=await p.locator(css).boundingBox();
   await p.mouse.click(r.x+r.width/2,r.y+r.height/2);
   await p.clock.runFor(1500);
 };
 await click('[data-tab=calendar]');
 await closeup('.checks/tank-active');
 const opacity=async sel=>p.locator(sel).evaluate(n=>getComputedStyle(n).opacity);
 assert.equal(await opacity('#pool-surface'),await opacity('#dock .water-lens canvas'));
 await click('[data-tab=theme]');
 const testImage=await sharp(Buffer.from('<svg width="390" height="844" xmlns="http://www.w3.org/2000/svg"><rect width="390" height="844" fill="#112537"/><path d="M111 0h84v844h-84zM279 0h111v844H279z" fill="#fffae8"/></svg>')).png().toBuffer();
 const chooser=p.waitForEvent('filechooser');
 await p.locator('[data-do=upload][data-image=wall]').evaluate(b=>b.click());
 await (await chooser).setFiles({name:'contrast.png',mimeType:'image/png',buffer:testImage});
 await p.locator('[data-do=remove-image][data-image=wall]:enabled').waitFor();
 await p.locator('#wallpaper').evaluate(img=>img.decode());
 await p.clock.runFor(1400);
 await closeup('.checks/tank-contrast');
 assert.deepEqual(await p.locator('#dock button').evaluateAll(all=>all.map(b=>b.classList.contains('dark-photo'))),[true,false,true,false]);
 await p.locator('[data-do=remove-image][data-image=wall]').evaluate(b=>b.click());
 await p.locator('[data-do=remove-image][data-image=wall]:disabled').waitFor();
 await p.locator('#wallpaper').evaluate(img=>img.decode());
 await p.clock.runFor(1000);
 assert.equal(await p.locator('#dock button.dark-photo').count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS: desktop, phone, shared opacity, local contrast over a mixed wallpaper, restore default');
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message,e.stack?.split('\n').slice(1,3));process.exitCode=1});
