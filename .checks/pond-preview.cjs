const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),fs=require('node:fs'),sharp=require('sharp'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
 const viewport={width:859,height:636};
 const errors=[];
 async function open(deviceScaleFactor){
   const p=await browser.newPage({viewport,deviceScaleFactor,locale:'zh-CN',timezoneId:'Asia/Shanghai'});
   p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
   p.setDefaultTimeout(5000);
   await p.clock.install({time:new Date('2026-12-29T02:00:00Z')});
   await p.clock.pauseAt(new Date('2026-12-29T02:01:00Z'));
   await p.goto(pathToFileURL(path.resolve('晴日历.html')).href);
   return p;
 }
 async function pos(p,s) {
   const b=await p.locator(s).boundingBox();
   return [b.x+b.width/2,b.y+b.height/2];
 }
 const day='[data-date="2026-12-29"]',yesterday='[data-date="2026-12-28"]',nav='[data-tab=calendar]';
 const test=await open(4);
 const [x,y]=await pos(test,day);
 const view={x:Math.round(x)-33,y:Math.round(y)-31,width:66,height:62};
 const clips=[];
 async function snap(delta) {
   await test.clock.runFor(delta);
   const img=await test.screenshot({clip:view});
   clips.push('data:image/png;base64,'+img.toString('base64'));
 }
 await snap(16);
 await test.mouse.click(x,y);
 await snap(1384);
 await test.mouse.click(...await pos(test,yesterday));
 await snap(490);
 await test.close();
 const compare=await browser.newPage({viewport:{width:768,height:260},deviceScaleFactor:1,locale:'zh-CN'});
 const labels=['干纸上的墨圈','水滴覆在圈上','水痕沿墨线洇开'];
 const html='<style>*{box-sizing:border-box}body{margin:0;display:flex;align-items:center;background:#fffdf6;width:768px;height:260px;color:#354347;font:600 19px "Microsoft YaHei UI",sans-serif;letter-spacing:1px}section{width:256px;text-align:center;position:relative}section+section::before{content:"";position:absolute;left:0;top:30px;height:157px;border-left:1.5px dashed #cacbbb}img{display:block;margin:0 auto 9px;width:196px;height:auto;mask-image:radial-gradient(ellipse,#000 66%,transparent 75%)}</style>'+clips.map((s,i)=>'<section><img src="'+s+'">'+labels[i]+'</section>').join('');
 await compare.setContent(html);await compare.screenshot({path:'今天的三种状态.png'});await compare.close();
 if(process.argv.includes('still'))return;
 const p=await open(1);
 const clip={x:124,y:294,width:612,height:342};
 const frames=[],delays=[];
 const lens=()=>pos(p,'.water-lens');
 const parked=async s=>{
   assert.equal(await p.locator('.water-lens').count(),1);
   const [a,b]=await lens(),[tx,ty]=await pos(p,s);
   assert(Math.hypot(a-tx,b-ty)<1);
 };
 const nick=async (ms,delay=ms)=>{
   await p.clock.runFor(ms);
   const img=await p.screenshot({clip});
   frames.push(await sharp(img).removeAlpha().raw().toBuffer());
   delays.push(Math.round(delay/10)*10);
 };
 const animate=async (count,step=32)=>{for(let i=0;i<count;i++)await nick(step,i%5===2&&step===32?40:step)};
 const tap=async s=>p.mouse.click(...await pos(p,s));
 const generate=async(file,from=0,to=frames.length)=>{
   const list=frames.slice(from,to),times=delays.slice(from,to);
   if(from>0){times[0]=680;times[times.length-1]=620}
   const raw={width:clip.width,height:clip.height*list.length,channels:3,pageHeight:clip.height};
   await sharp(Buffer.concat(list),{raw}).gif({delay:times,loop:0,dither:.23,effort:2}).toFile(file);
   const details=await sharp(file,{animated:true}).metadata();
   console.log(file,details.pages,details.width,details.pageHeight,fs.statSync(file).size);assert(details.pages>15);
 };
 await nick(1500,850);await parked(nav);
 await tap(day);
 await animate(26);
 await nick(100,100); await nick(125);await nick(125);await nick(180,450);
 await parked(day);assert.equal(await p.locator('.wet-print').count(),0);
 const from=frames.length-1;
 await tap(yesterday);await animate(18);
 await parked(yesterday);assert.equal(await p.locator('.wet-print').count(),1);
 await animate(14,130);assert.equal(await p.locator('.wet-print').count(),0);
 const end=frames.length;
 await tap(day);await animate(17);
 await parked(day);await nick(230,350);
 await tap(nav);await animate(19);
 await parked(nav);await animate(12,155);
 assert.equal(await p.locator('.wet-print').count(),0);
 await p.close();assert.deepEqual(errors,[]);
 await generate('日期切换.gif',from,end);
 await generate('水滴与水痕.gif');
 } finally {await browser.close()}
})().catch(e=>{console.error(e.message,e.stack?.split('\n').slice(1,4));process.exitCode=1});
