const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{
 for(const mobile of [false,true]) {
   const p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:859,height:636},hasTouch:mobile,isMobile:mobile,timezoneId:'Asia/Shanghai'});
   await p.clock.setFixedTime(new Date('2026-12-29T02:00:00Z'));
   p.on('pageerror',error=>{throw error});
   p.setDefaultTimeout(4000);
   await p.goto(pathToFileURL(path.resolve(mobile?'晴日历.html':'index.html')).href);
   const client=await p.context().newCDPSession(p);
   const point=async css=>{const {x,y,width,height}=await p.locator(css).boundingBox();return [x+width/2,y+height/2]};
   const date=d=>'[data-date="2026-12-'+d+'"]';
   const picked=async d=>assert.equal(await p.locator('.picked').getAttribute('data-date'),'2026-12-'+d);
   const [x,y]=await point(date(29)),[left]=await point(date(28)),[topX,topY]=await point(date(21));
   const touch=(type,x,y)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y}]:[]});
   const down=async(a,b)=>{if(mobile)return touch('touchStart',a,b);await p.mouse.move(a,b);await p.mouse.down()};
   const move=async(a,b)=>mobile?touch('touchMove',a,b):p.mouse.move(a,b);
   const up=async()=>mobile?touch('touchEnd'):p.mouse.up();
   const tap=async css=>mobile?p.locator(css).tap():p.locator(css).click();
   const wait=ms=>p.waitForTimeout(ms);
   await wait(1200);
   await down(x,y);
   await move(left,y);await wait(450);
   await picked(29);
   assert(Math.abs((await point('.date-lens'))[0]-left)<1);
   await move(x,y);await wait(50);
   await up();await wait(170);await picked(29);
   assert(!(await p.locator('#sheet').isVisible()));
   await down(x,y);await move(left+6,y-4);await wait(110);await picked(29);
   await up();await wait(620);
   await picked(28);
   assert(!(await p.locator('#sheet').isVisible()));
   assert(Math.abs((await point('.date-lens'))[0]-left)<1);
   await down(left,y);await move(topX,topY);await wait(140);await picked(28);
   await up();await wait(160); await picked(21);
   await tap('[data-do=today]');await wait(500);await picked(29);
   assert(Math.abs((await point('.date-lens'))[0]-x)<1);
   await tap(date(28));await wait(90);await picked(28);
   await tap(date(29));await wait(560);await picked(29);
   await tap(date(29));await p.locator('#sheet').waitFor();
   await tap('[data-do=close]');
   await p.emulateMedia({reducedMotion:'reduce'});
   await p.keyboard.press('ArrowLeft');await picked(28);
   assert(Math.abs((await point('.date-lens'))[0]-left)<1);
   await p.close();
   console.log(mobile?'touch':'mouse','PASS');
 }
 } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
