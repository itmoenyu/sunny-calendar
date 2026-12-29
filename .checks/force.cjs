const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2});
 p.setDefaultTimeout(15000);
 p.on('pageerror',e=>{throw e});
 await p.clock.install({time:new Date('2026-12-29T02:00:00Z')});await p.clock.pauseAt(new Date('2026-12-29T02:01:00Z'));
 await p.goto(pathToFileURL(path.resolve('晴日历.html')).href);
 const tick=n=>p.clock.runFor(n);
 const c=await p.context().newCDPSession(p);
 const touch=(type,x)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:795}]:[]});
 const tab=()=>p.locator('[aria-current=page]').getAttribute('data-tab');
 const top=()=>p.locator('#water-thread').evaluate(c=>{
   const ctx=c.getContext('2d'),img=ctx.getImageData(0,0,c.width,c.height).data;
   for(let i=3;i<img.length;i+=4)if(img[i]>90)return c.getBoundingClientRect().y+Math.floor((i>>2)/c.width)/2;
   return 999;
 });
 await tick(1600);
 await touch('touchStart',69);await touch('touchEnd');await tick(1300);
 async function drag(from,to,ms){
   await touch('touchStart',from);
   for(let i=1;i<=12;i++){
     await tick(ms);await touch('touchMove',from+(to-from)*i/12)
   }
   const old=from<to?'calendar':'theme';
   assert.equal(await tab(),old);
   await touch('touchEnd');
   let y=999;
   for(let i=1;i<=12;i++){await tick(24);y=Math.min(y,await top())}
   assert.notEqual(await tab(),old);
   await tick(1500);
   assert.equal(await top(),999);
   return +(759-y).toFixed(1);
 }
 const gentle=await drag(69,321,125),fast=await drag(321,69,10);
 console.log('Touch: peaks above the glass lip',gentle,fast);
 assert(fast>gentle+10);
 console.log('PASS');
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message,e.stack?.split('\n').slice(1,4));process.exitCode=1});
