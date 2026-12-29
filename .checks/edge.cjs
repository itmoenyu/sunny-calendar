const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 const before=process.argv.includes('before');
 const prefix=before?'before':'after';
 try {
 const p=await b.newPage({viewport:{width:859,height:636},deviceScaleFactor:3,locale:'zh-CN',timezoneId:'Asia/Shanghai'});
 p.setDefaultTimeout(12000);
 p.on('pageerror',e=>{throw e});
 await p.clock.install({time:new Date('2026-12-29T02:00:00Z')});
 await p.clock.pauseAt(new Date('2026-12-29T02:01:00Z'));
 await p.goto(pathToFileURL(path.resolve('晴日历.html')).href);
 const pos=async s=>{const r=await p.locator(s).boundingBox();return [r.x+r.width/2,r.y+r.height/2]};
 const sample=async suffix=>{
   const a=await pos('[data-date="2026-12-28"]'),c=await pos('[data-date="2026-12-29"]');
   const clip={x:Math.round(a[0])-34,y:Math.round(c[1])-35,width:143,height:70};
   await p.screenshot({path:'.checks/'+prefix+suffix+'.png',clip});
   const styles=await p.locator('.date-lens').evaluate(el=>[null,'::before','::after'].map(s=>{
    const css=getComputedStyle(el,s);
    return [css.backgroundImage,css.borderTopWidth,css.boxShadow];
   }));
   if(!before)for(const [bg,border,shadow] of styles){
      assert.equal(bg,'none');
      assert.equal(border,'0px');
      assert(!shadow.includes('0px 0px 0px 1.3px'));
   }
 };
 await p.clock.runFor(1850);
 await p.mouse.click(...await pos('[data-date="2026-12-29"]'));
 await p.clock.runFor(1250);
 await sample('today');
 await p.mouse.click(...await pos('[data-date="2026-12-28"]'));
 await p.clock.runFor(2530);
 await sample('date');
 await p.mouse.click(...await pos('[data-tab=calendar]'));
 await p.clock.runFor(1600);
 const nav=await p.locator('.dock-lens').evaluate(el=>[null,'::before','::after'].map(s=>{
   const c=getComputedStyle(el,s);return [c.backgroundImage,c.borderTopWidth,c.boxShadow];
 }));
 if(before)fs.writeFileSync('.checks/nav-rim.json',JSON.stringify(nav));
 else assert.deepEqual(nav,JSON.parse(fs.readFileSync('.checks/nav-rim.json','utf8')));
 await p.close();
 if(!before){
  const compare=await b.newPage({viewport:{width:856,height:244},locale:'zh-CN'});
  const cards=['beforedate','afterdate'].map((name,i)=>{
    const data=fs.readFileSync('.checks/'+name+'.png').toString('base64');
    return '<section><img src="data:image/png;base64,'+data+'">'+['调整前','调整后'][i]+'</section>';
  });
  await compare.setContent('<style>body{margin:0;height:244px;display:flex;background:#fffdf6;font:600 19px Microsoft YaHei UI,sans-serif;text-align:center;color:#354347}section{width:50%;position:relative}img{display:block;margin:6px auto 2px;width:380px;mask-image:radial-gradient(ellipse 69% 63%,black 68%,transparent 80%)}section + section:before{content:"";position:absolute;left:0;top:32px;bottom:24px;border-left:1.5px dashed #cacbbb}</style>'+cards.join(''));
  await compare.screenshot({path:'水滴边缘对比.png'});
 }
 console.log(prefix,'OK');
 }finally{await b.close()}
})().catch(e=>{console.log(e.message,e.stack?.split('\n').slice(1,4));process.exitCode=1});
