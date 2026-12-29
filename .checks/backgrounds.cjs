const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
const sharp=require('sharp');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    const p=await browser.newPage({viewport:{width:859,height:636},timezoneId:'Asia/Shanghai'});
    p.on('pageerror',e=>{throw e});
    p.setDefaultTimeout(4800);
    await p.clock.setFixedTime(new Date('2026-12-29T02:00:00Z'));
    await p.goto(pathToFileURL(path.resolve('晴日历.html')).href);
    const tap=selector=>p.locator(selector).click();
    const frame=async name=>{await p.waitForTimeout(900); await p.screenshot({path:'.checks/'+name+'.png'})};
    await tap('[data-tab=theme]');
    const upload=async (file,mode)=>{
      const picker=p.waitForEvent('filechooser');
      await tap('[data-do=upload][data-image="'+mode+'"]');
      await (await picker).setFiles(file);
      await p.waitForTimeout(500);
    };
    const night=await sharp({create:{width:400,height:400,channels:3,background:'#111d29'}}).png().toBuffer();
    const data={name:'night.png',mimeType:'image/png',buffer:night};
    await upload(data,'2026-12');
    await upload(data,'wall');
    await p.locator('input[type=range]').press('Home');
    await tap('[data-do=preview-month]');
    await tap('[data-date="2026-12-29"]');
    await frame('night');
    await tap('[data-tab=calendar]');
    await frame('night-nav');
    await tap('[data-tab=theme]');
    await upload('assets/meadow.png','2026-12');
    await p.locator('input[type=range]').evaluate(el=>{el.value='64';el.dispatchEvent(new Event('input',{bubbles:true}))});
    await tap('[data-do=preview-month]');
    await tap('[data-date="2026-12-29"]');
    await frame('texture');
    assert.equal(await p.locator('.water-lens').count(),1);
    console.log('Background tests completed');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
