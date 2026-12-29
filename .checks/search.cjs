const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');

(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']});
 try {
  for(const [width,height] of [[390,844],[859,636],[320,568],[1440,900],[640,568],[501,766]]) {
   const mobile=width<=620;
   const p=await browser.newPage({viewport:{width,height},locale:'zh-CN',timezoneId:'Asia/Shanghai',isMobile:mobile,hasTouch:mobile});
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   p.setDefaultTimeout(8000);
   await p.clock.setFixedTime(new Date('2026-12-29T02:00:00Z'));
   await p.goto(pathToFileURL(path.resolve(process.argv[2]||'晴日历.html')).href);
   await p.waitForTimeout(290);
   const bar=p.locator('.search-bar'),gear=p.locator('[data-do=settings]'),trigger=p.locator('[data-do=search]'),query=p.locator('#query'),reset=p.locator('#search-reset'),results=p.locator('#results');
   const press=locator=>mobile?locator.tap():locator.click();
   async function verifyAlignment() {
     const m=await p.evaluate(()=>{
       const box=el=>el.getBoundingClientRect();
       const rect=s=>box(document.querySelector(s));
       const middle=r=>(r.left+r.right)/2;
       const bar=rect('.search-bar'),panel=rect('#results'),query=rect('#query');
       const center=middle(rect('[data-do=search] .icon'));
       const offsets=(s,read)=>Array.from(document.querySelectorAll(s),el=>read(box(el)));
       return {
         edges:[panel.left-bar.left,panel.right-bar.right],
         gap:panel.top-bar.bottom-(rect('[data-do=settings]').left-bar.right),
         height:document.querySelector('.search-hit')?0:panel.height-bar.height,
         icons:offsets('#search-summary>svg,.search-hit>svg:first-child',r=>middle(r)-center),
         text:offsets('#search-summary>:nth-child(2),.search-hit>b,.search-hit>small',r=>r.left-query.left),
         overflow:document.querySelector('#search-matches').scrollWidth>document.querySelector('#search-matches').clientWidth
       };
     });
     assert.ok([...m.edges,m.gap,m.height,...m.icons,...m.text].every(n=>Math.abs(n)<.1),JSON.stringify(m));
     assert.equal(m.overflow,false);
   }
   const before=await bar.boundingBox(),settings=await gear.boundingBox();
   const sample=p.locator('.day.picked');
   const date=await sample.getAttribute('aria-label');
   await p.evaluate(()=>{
    function record(id,title,date,note,type='agenda') {
     return {id,title,date,note,type,time:'15:00',color:'#627eb8',repeat:'none',reminder:'off'};
    }
    opts.events.push(record('r1','湖边散步','2026-12-30','带上相机'),record('r2','第一次一起散步','2025-12-12','西湖','anniversary'),record('r3','A & <B>','2025-01-01','123'));
   });
   await press(trigger);
   await p.waitForTimeout(430);
   const open=await bar.boundingBox(),input=await query.boundingBox(),brand=await p.locator('.brand').boundingBox();
   const stats=await p.evaluate(()=>({focused:document.activeElement.id,logo:getComputedStyle(document.querySelector('.wordmark>g:last-child')).opacity,overflow:document.documentElement.scrollWidth>window.innerWidth}));
   console.log({width,bar:open.width,left:open.x,input:input.width,...stats});
   await p.screenshot({path:'.checks/search-'+width+'.png'});
   assert.equal(stats.focused,'query');
   assert.equal(stats.overflow,false);
   assert.ok(Math.abs((open.x+open.width)-(before.x+before.width))<.6);
   assert.ok(open.width>=185&&open.width<=328&&open.x>=brand.x+brand.width+4&&input.width>=109);
   assert.deepEqual(await gear.boundingBox(),settings);
   await verifyAlignment();
   assert.equal(await results.isVisible(),true);
   assert.match(await results.innerText(),/接下来 7 天/);
   assert.equal(await results.locator('.search-hit').count(),1);
   assert.equal(await results.locator('time').innerText(),'明天');
   assert.equal(await p.locator('#sheet').isVisible(),false);
   await query.fill('散步');
   await query.press('ArrowLeft');
   assert.equal(await sample.getAttribute('aria-label'),date);
   await p.waitForTimeout(220);
   await p.screenshot({path:'.checks/search-hits-'+width+'.png'});
   await verifyAlignment();
   assert.equal(await p.locator('.search-hit').count(),2);
   await query.press('ArrowDown');
   assert.equal(await p.locator('.search-hit:focus').count(),1);
   await p.keyboard.press('ArrowUp');
   assert.equal(await query.evaluate(el=>el===document.activeElement),true);
   await press(reset);
   assert.equal(await results.isVisible(),true);
   assert.equal(await results.locator('time').getAttribute('datetime'),'2026-12-30T15:00');
   assert.equal(await query.inputValue(),'');
   assert.equal(await query.evaluate(el=>el===document.activeElement),true);
   await query.fill('相机');
   assert.equal(await p.locator('.search-hit').count(),1);
   await query.fill('2025-12');
   assert.equal(await p.locator('.search-hit').count(),1);
   await query.fill('<b>');
   assert.equal(await p.locator('.search-hit b').innerText(),'A & <B>');
   await query.fill('无结果');
   assert.match(await results.innerText(),/没有找到/);
   await verifyAlignment();
   await query.press('Escape');
   assert.equal(await trigger.getAttribute('aria-expanded'),'false');
   assert.equal(await results.isVisible(),false);
   await p.waitForTimeout(310);
   assert.deepEqual(await bar.boundingBox(),before);
   assert.deepEqual(await gear.boundingBox(),settings);
   await press(trigger);
   await query.fill('湖边');
   await press(p.locator('.search-hit').first());
   assert.equal(await trigger.getAttribute('aria-expanded'),'false');
   assert.equal(await p.locator('#sheet input[name=title]').inputValue(),'湖边散步');
   await p.keyboard.press('Escape');
   await p.waitForTimeout(330);
   await press(trigger);
   await p.waitForTimeout(390);
   await press(gear);
   assert.equal(await trigger.getAttribute('aria-expanded'),'false');
   assert.equal(await p.locator('#sheet').isVisible(),true);
   await p.keyboard.press('Escape');
   await p.emulateMedia({reducedMotion:'reduce'});
   await p.evaluate(()=>{opts.events=[]});
   await press(trigger);
   await verifyAlignment();
   await p.screenshot({path:'.checks/search-empty-'+width+'.png',clip:{x:0,y:0,width,height:160}});
   assert.equal((await bar.boundingBox()).width,open.width);
   await press(reset);
   assert.equal((await bar.boundingBox()).width,before.width);
   assert.deepEqual(errors,[]);
   await p.close();
  }
  console.log('Search tests passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
