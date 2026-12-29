const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const sharp=require('sharp');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    const page=await browser.newPage({viewport:{width:859,height:636},locale:'zh-CN',timezoneId:'Asia/Shanghai'});
    const errors=[];
    page.on('pageerror',e=>{console.log('Error',e.message);errors.push(e.message)});
    page.setDefaultTimeout(3500);
    await page.clock.install({time:new Date('2026-12-29T02:00:00Z')});
    await page.clock.pauseAt(new Date('2026-12-29T02:01:00Z'));
    await page.goto(pathToFileURL(path.resolve('晴日历.html')).href);
    await page.clock.runFor(1400);
    const coords = async selector=>{const r=await page.locator(selector).boundingBox();return [r.x+r.width/2,r.y+r.height/2,r.width,r.height]};
    const day=d=>'[data-date="2026-12-'+d+'"]';
    const tour=process.argv.includes('tour');
    const from=tour?'01':'29',to=tour?'09':'28';
    const [x0,y0]=await coords(day(from)), [x1,y1]=await coords(day(to));
    await page.mouse.click(x0,y0);
    await page.clock.runFor(2400);
    const lens=()=>coords('.water-lens');
    const start=await lens();
    console.log('start',start,x0,y0,x1,y1);
    assert(Math.hypot(start[0]-x0,start[1]-y0)<1);
    const frames=[],delays=[],clip={x:0,y:0,width:859,height:636};
    const capture=async (ms,n)=>{
      const frame=await page.screenshot({clip});
      if(n==='half'||n==='end') require('node:fs').writeFileSync('.checks/'+from+n+'.png',frame);
      frames.push(await sharp(frame).removeAlpha().raw().toBuffer());
      delays.push(ms);
    };
    await capture(760);
    await page.mouse.click(x1,y1);
    const animate=async (phase,repeat)=>{
      let overshoot=0,maxW=0;
      for(let i=1; i<=20; i++) {
        await page.clock.runFor(32);
        const [x,y,w,h]=await lens();
        if (phase===0) {
          overshoot=Math.max(overshoot,tour?y-y1:x1-x);
          maxW=Math.max(maxW,w);
        }
        await capture(i===20?120:i%5===0?40:30,i===4?'half':'');
      }
      if(phase===0) {
        console.log('overshoot',overshoot,'width',maxW);
        assert(maxW>start[2]*1.35);assert(overshoot>1);
        const pos=await lens(); assert(Math.hypot(pos[0]-x1,pos[1]-y1)<1);
        assert.equal(await page.locator('.picked').getAttribute('data-date'),'2026-12-'+to);
        assert.match(await page.locator('.summary').innerText(),new RegExp('12月'+Number(to)+'日'));
      }
      for (let i=1;i<=15;i++) {
        await page.clock.runFor(120);
        await capture(i===15?repeat:120,i===15?'end':'');
      }
      assert.equal(await page.locator('.wet-print').count(),0);
    };
    await animate(0,420);
    if(tour) {
      const nav=await coords('[data-tab=calendar]');
      await page.mouse.click(nav[0],nav[1]);
      await animate(1,200);
      await page.mouse.click(x0,y0);
      await animate(2,180);
    }
    const raw={width:clip.width,height:clip.height*frames.length,channels:3,pageHeight:clip.height};
    const output=tour?'水滴与水痕.gif':'日期切换.gif';
    await sharp(Buffer.concat(frames),{raw}).gif({delay:delays,loop:0,effort:4,dither:.35}).toFile(output);
    const info=await sharp(output,{animated:true}).metadata();
    console.log('GIF',info.width,info.pageHeight,info.pages);
    assert(info.pages>=10);
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
