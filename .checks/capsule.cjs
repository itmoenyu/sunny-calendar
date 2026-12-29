const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try {
 const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,locale:'zh-CN',timezoneId:'Asia/Shanghai'});
 p.setDefaultTimeout(10000);
 p.on('pageerror',e=>{throw e});
 await p.clock.install({time:new Date('2026-12-29T02:00:00Z')});
 await p.clock.pauseAt(new Date('2026-12-29T02:01:00Z'));
 await p.goto(pathToFileURL(path.resolve('晴日历.html')).href);
 const run=ms=>p.clock.runFor(ms);
 const box=s=>p.locator(s).boundingBox();
 const tap=async n=>{
  const r=await box('[data-date="2026-12-'+n+'"]');
  await p.mouse.click(r.x+r.width/2,r.y+r.height/2);
 };
 await run(1500);
 const check=async()=>{
   const lens=await box('.date-lens'),cell=await box('.picked');
   assert(lens.width/lens.height>=1.15 && lens.width/lens.height<=1.24);
   assert(lens.width<cell.width*.94 && lens.height<cell.height*.84);
   assert(Math.abs(lens.x+lens.width/2-cell.x-cell.width/2)<.6);
   const paints=await p.locator('.date-lens').evaluate(elem=>[null,'::before','::after'].map(p=>getComputedStyle(elem,p).backgroundImage));
   assert.deepEqual(paints,['none','none','none']);
   return [Math.round(lens.width),Math.round(lens.height)];
 };
 const capture=async(name,width)=>{
   const c=await box('[aria-current="date"]'), clip={x:Math.max(0,Math.round(c.x-c.width)-8),y:Math.round(c.y+c.height/2)-47,width:Math.min(width,Math.ceil(c.width*3)+14),height:90};
   await p.screenshot({path:'.checks/cap'+width+'-'+name+'.png',clip});
 };
 for(const [width,height] of [[390,844],[320,568],[1440,900],[859,636],[412,915],[1920,1080]]){
   await p.setViewportSize({width,height});await run(120);
   await tap(29);await run(1200);
   if(await p.locator('#sheet').isVisible())await p.locator('[data-do=close]').evaluate(b=>b.click());
   console.log(width,...await check());
   await capture('today',width);
   await tap(28);await run(2450);
   await check();
   await capture('other',width);
 }
 console.log('All date centres unfilled, all capsules in bounds.');
 }finally{await b.close()}
})().catch(e=>{console.log(e.message,e.stack?.split('\n').slice(1,3));process.exitCode=1})
