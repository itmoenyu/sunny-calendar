const {chromium}=require('playwright'), path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try {
 const mobile=process.argv.includes('mobile');
 const p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:859,height:636},deviceScaleFactor:1,timezoneId:'Asia/Shanghai'});
 p.on('pageerror',e=>{throw Error(e.message)});
 await p.clock.install({time:new Date('2026-12-29T02:00:00Z')});await p.clock.pauseAt(new Date('2026-12-29T02:01:00Z'));
 await p.goto(pathToFileURL(path.resolve('晴日历.html')).href);
 const qs=s=>p.locator(s);
 const pos=async s=>{const r=await qs(s).boundingBox();return [r.x+r.width/2,r.y+r.height/2,r.width,r.height]};
 const save=async name=>p.screenshot({path:'.checks/'+(mobile?'m':'')+name+'.png',clip:mobile?{x:0,y:463,width:390,height:381}:{x:130,y:323,width:599,height:313}});
 await p.clock.runFor(1500);
 await p.mouse.click(...(await pos('.picked')).slice(0,2));
 let t=0;for(const ms of [16,144,192,240,272,304,352,432,600,1400]) {
   await p.clock.runFor(ms-t);t=ms;
   const loc=await pos('.water-lens');
   console.log(ms,loc.map(Math.round).join(','));
   await save('t'+ms);
 }
 const one=await pos('.picked');
 let [x,y]=await pos('.water-lens');assert(Math.hypot(x-one[0],y-one[1])<1);
 const [a,c]=await pos('[data-date="2026-12-28"]');
 await p.mouse.click(a,c);
 for(const ms of [90,150,180,320,575,500,580]){
   await p.clock.runFor(ms);t+=ms;await save('t'+t);
 }
 await p.mouse.click(...(await pos('[data-tab=calendar]')).slice(0,2));
 for(const ms of [120,80,100,600]) {await p.clock.runFor(ms);t+=ms;await save('t'+t)}
 }finally{await b.close()}
})().catch(e=>{console.log(e.message);process.exitCode=1});
