const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2});
    p.on('pageerror',e=>{throw e});
    p.setDefaultTimeout(4000);
    await p.goto(pathToFileURL(path.resolve('晴日历.html')).href);
    const session=await p.context().newCDPSession(p);
    const touch=(type,x,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y}]:[]});
    const swipe=async(x,y,delta)=>{
      await touch('touchStart',x,y);
      for(let i=1;i<=8;i++)await touch('touchMove',x+delta*i/8,y);
      await touch('touchEnd');
      await p.waitForTimeout(200);
    };
    const tab=()=>p.locator('[aria-current=page]').getAttribute('data-tab');
    const picked=()=>p.locator('.picked').getAttribute('data-date');
    await swipe(65,797,250);
    assert.equal(await tab(),'theme');
    await p.locator('[data-tab=calendar]').tap();
    assert.equal(await tab(),'calendar');
    const d=await picked();
    await swipe(300,410,-210);
    assert.notEqual(d,await picked());
    await p.locator('[data-do=today]').tap();
    await p.waitForTimeout(180);
    assert.equal(d,await picked());
    await p.locator('.picked').tap();
    assert(await p.locator('#sheet').isVisible());
    await p.locator('[data-do=close]').tap();
    await p.locator('.brand').tap();
    await p.waitForTimeout(500);
    await p.screenshot({path:'.checks/phone.png'});
    for(const [width,height] of [[320,568],[360,640],[375,667],[390,844],[412,915],[768,1024],[1024,650],[1366,768],[1440,900],[1920,1080]]){
      await p.setViewportSize({width,height});
      await p.waitForTimeout(80);
      const paper=await p.locator('#paper').boundingBox(),dock=await p.locator('#dock').boundingBox();
      console.log(width,height,Math.round(dock.y-paper.y-paper.height));
      assert(paper.y+paper.height<dock.y && paper.x>0 && paper.width+paper.x<=width);
    }
    console.log('Touch pass');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
