const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 const p=await browser.newPage({viewport:{width:859,height:636},timezoneId:'Asia/Shanghai',locale:'zh-CN'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(15000);
 await p.clock.install({time:new Date('2026-12-29T02:00:00Z')});await p.clock.pauseAt(new Date('2026-12-29T02:01:00Z'));
 await p.goto(pathToFileURL(path.resolve('晴日历.html')).href);
 const tick=ms=>p.clock.runFor(ms),q=s=>p.locator(s);
 const center=async s=>{const b=await q(s).boundingBox();return [b.x+b.width/2,b.y+b.height/2]};
 const tap=async s=>p.mouse.click(...await center(s));
 const tab='[data-tab=calendar]',today='[aria-current=date]';
 async function dock(){
   const [x,y]=await center('#lens'),[u,v]=await center(tab);
   assert(Math.hypot(x-u,y-v)<.4);
   assert.equal(await q('.water-lens').count(),1);
   assert.equal(await q('#dock .dock-lens').count(),1);
   assert.equal(await q('.date-lens,.flying,.wet-print').count(),0);
   assert.equal(await q(today+' .today-ring').count(),1);
   assert.equal(await q(tab).getAttribute('aria-current'),'page');
 }
 async function date(){
   await tick(1200);
   const [x,y]=await center('.date-lens'),[u,v]=await center('.picked');
   assert(Math.hypot(x-u,y-v)<.4);
   assert(!await q('#sheet').isVisible());
 }
 await dock();await tick(3200);await dock();
 await p.screenshot({path:'日历初始停靠.png'});
 await tap(today);await date();
 await tap('[data-tab=theme]');await tick(1000);await tap(tab);await tick(1650);await dock();
 await tap('[data-date="2026-12-28"]');await date();
 await p.reload();await tick(2000);await dock();
 await tap('[data-do=settings]');await tick(200);
 await q('[data-opt=singleDrop]').evaluate(el=>el.click());
 await p.reload();await tick(1600);await dock();
 await tap(today);await date();assert.equal(await q('.dock-lens').count(),1);
 await tap('[data-tab=agenda]');await tick(750);await tap(tab);await tick(1600);await dock();
 await q(today).press('Enter');await date();
 await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
 await tick(1350);await dock();
 assert.deepEqual(errors,[]);
 console.log('PASS startup, idle, manual release, tab re-entry, reload, independent mode, keyboard, restored page');
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message,e.stack?.split('\n').slice(1,4));process.exitCode=1});
