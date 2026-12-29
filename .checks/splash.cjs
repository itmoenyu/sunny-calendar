const {chromium}=require('playwright');
const path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict'),sharp=require('sharp');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try {
 const film=process.argv.includes('film'),desktop=process.argv.includes('desktop');
 const viewport=desktop?{width:859,height:636}:{width:390,height:844},dpr=desktop?1:2;
 const p=await b.newPage({viewport,deviceScaleFactor:dpr,locale:'zh-CN',timezoneId:'Asia/Shanghai',hasTouch:!desktop,isMobile:!desktop});
 const errors=[];p.on('pageerror',e=>{errors.push(e.message)});
 p.setDefaultTimeout(10000);
 await p.clock.install({time:new Date('2026-12-29T02:00:00Z')});
 await p.clock.pauseAt(new Date('2026-12-29T02:01:00Z'));
 await p.goto(pathToFileURL(path.resolve('晴日历.html')).href);
 const tick=ms=>p.clock.runFor(ms);
 const tab=n=>'[data-tab='+n+']';
 const pos=async s=>{const r=await p.locator(s).boundingBox();return [r.x+r.width/2,r.y+r.height/2]};
 const tap=async n=>p.mouse.click(...await pos(tab(n)));
 const ink=async()=>p.locator('#water-thread').evaluate(c=>{
   const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   let min=c.width,max=-1,minY=c.height,maxY=-1,pixels=0;
   for(let i=3;i<data.length;i+=4)if(data[i]>5){
     const x=(i>>2)%c.width,y=Math.floor((i>>2)/c.width);
     min=Math.min(min,x);max=Math.max(max,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);pixels++;
   }
   if(pixels===0)return null;
   const rect=c.getBoundingClientRect(),r=rect.width/c.width;
   return [min*r+rect.x,max*r+rect.x,minY*r+rect.y,maxY*r+rect.y,pixels].map(Math.round);
 });
 const clip=desktop?{x:140,y:500,width:578,height:136}:{x:0,y:709,width:390,height:135};
 const frames=[],delays=[];
 async function capture(delay,file){
    if(!film && !file)return;
    const buf=await p.screenshot({clip,...(file?{path:'.checks/'+(desktop?'wide':'')+file+'.png'}:{})});
    if(film){frames.push(await sharp(buf).removeAlpha().raw().toBuffer());delays.push(delay)}
 }
 await tick(1800);await tap('calendar');await tick(1500);
 assert.equal(await ink(),null);
 await capture(440,'splash-start');
 for(const n of ['theme','calendar']){
   await tap(n);
   let seen=0,start=0,finish=0;
   for(let i=1;i<=36;i++){
     await tick(32);
     const area=await ink();
     if(area){
       if(!seen)start=i*32;
       seen++;finish=i*32;
       if(seen===1||seen===6) console.log(n,i*32,area);
       assert(area[0]>=0&&area[1]<viewport.width,'spray outside screen '+area);
       if(n==='theme')assert(area[0]>viewport.width*.66);
       else assert(area[1]<viewport.width*.34);
     }
     const name=area && [2,5,7,10,13,16,19,21].includes(seen)?'splash-'+n+'-'+seen:null;
     await capture(i%5===1?40:30,name);
   }
   assert(seen>7&&seen<=28,n+' missing or repeated '+seen);
   assert.equal((finish-start)/32+1,seen);
   console.log('Visible',n,start,finish);
   await tick(400);await capture(420);
   assert.equal(await ink(),null);
   assert.equal(await p.locator(tab(n)).getAttribute('aria-current'),'page');
 }
 if(film){
    const raw={width:clip.width*dpr,height:clip.height*dpr*frames.length,channels:3,pageHeight:clip.height*dpr};
    await sharp(Buffer.concat(frames),{raw}).gif({delay:delays,loop:0,dither:.23,effort:2}).toFile('导航水花.gif');
    const info=await sharp('导航水花.gif',{animated:true}).metadata();
    console.log(info.pages,info.width,info.pageHeight);
    assert(info.pages>32);
 }
 for(const n of ['calendar','agenda','anniversary']){
   await tap(n);for(let i=0;i<10;i++){await tick(60);assert.equal(await ink(),null,n+' unexpected splash')}
 }
 await p.emulateMedia({reducedMotion:'reduce'});
 await tap('theme');await tick(170);assert.equal(await ink(),null);
 await tap('calendar');await tick(160);assert.equal(await ink(),null);
 await p.emulateMedia({reducedMotion:'no-preference'});
 const left=await pos(tab('calendar')),right=await pos(tab('theme'));
 await p.mouse.move(...left);await p.mouse.down();await p.mouse.move(...right,{steps:9});
 await tick(150);assert.equal(await ink(),null);
 await p.mouse.up();await tick(130);assert((await ink())[0]>viewport.width*.66);
 await tick(1000);assert.equal(await ink(),null);
 await p.mouse.move(...right);await p.mouse.down();await p.mouse.move(...left,{steps:8});
 await p.mouse.move(...right,{steps:8});await p.mouse.up();await tick(160);assert.equal(await ink(),null);
 assert.deepEqual(errors,[]);
 console.log('PASS',viewport.width);
 }finally{await b.close()}
})().catch(e=>{console.error(e.message,e.stack?.split('\n').slice(1,4));process.exitCode=1})
