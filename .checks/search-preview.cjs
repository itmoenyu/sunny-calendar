const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),sharp=require('sharp'),assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']});
  try {
    const dpr=2,clip={x:0,y:0,width:390,height:296};
    const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:dpr,locale:'zh-CN',timezoneId:'Asia/Shanghai',isMobile:true,hasTouch:true});
    await p.clock.setFixedTime(new Date('2026-12-29T02:00:00Z'));
    await p.goto(pathToFileURL(path.resolve('晴日历.html')).href);
    await p.waitForTimeout(660);
    await p.locator('[data-do=search]').tap();
    await p.waitForTimeout(460);
    await p.screenshot({path:'搜索对齐.png',clip:{x:0,y:0,width:390,height:150}});
    await p.locator('#search-reset').tap();
    await p.waitForTimeout(380);
    await p.evaluate(()=>{
      opts.events.push({id:'one',type:'agenda',title:'湖边散步',date:'2026-12-29',time:'15:00',note:'带上相机'},
        {id:'two',type:'anniversary',title:'第一次一起散步',date:'2025-12-12',time:'',note:'西湖'},
        {id:'three',type:'agenda',title:'归还图书',date:'2026-12-30',time:'10:30',note:''},
        {id:'four',type:'anniversary',title:'结婚纪念日',date:'2019-01-01',repeat:'year',time:'',note:''});
    });
    const frames=[],delays=[];
    async function shot(delay,name) {
      const buf=await p.screenshot({clip,...(name?{path:'.checks/'+name+'.png'}:{})});
      frames.push(await sharp(buf).removeAlpha().raw().toBuffer());
      delays.push(delay);
    }
    async function animate(action,ms,hold) {
      await p.evaluate(action=>{
        const trigger=document.querySelector('[data-do=search]');
        if (action==='open') trigger.click();
        if (action==='close') document.getElementById('search-reset').click();
        if (action==='type') {
          const q=document.getElementById('query');
          q.value='散步';
          q.dispatchEvent(new Event('input',{bubbles:true}));
        }
        window.sampleAnimations=document.querySelector('.top').getAnimations({subtree:true});
        window.sampleAnimations.forEach(a=>{a.pause();a.currentTime=0});
      },action);
      for(let t=30;t<ms;t+=30) {
        const delta=await p.evaluate(t=>{
          window.sampleAnimations.forEach(a=>a.currentTime=t);
          const box=s=>document.querySelector(s).getBoundingClientRect();
          const bar=box('.search-bar'),panel=box('#results');
          if (!panel.width) return 0;
          return Math.max(Math.abs(bar.left-panel.left),Math.abs(bar.right-panel.right));
        },t);
        assert.ok(delta<.1,'panel drifts by '+delta+' at '+t);
        await shot(30,t===60?'preview-'+action:null);
      }
      await p.evaluate(()=>window.sampleAnimations.forEach(a=>a.finish()));
      await shot(hold,'preview-end-'+action);
    }
    await shot(840,'preview-before-search');
    await animate('open',360,2060);
    await animate('type',180,1490);
    await p.evaluate(()=>document.getElementById('search-reset').click());
    await shot(1120);
    await animate('close',360,500);
    const info=await sharp(Buffer.concat(frames),{raw:{width:clip.width*dpr,height:clip.height*dpr*frames.length,channels:3,pageHeight:clip.height*dpr}})
      .gif({delay:delays,loop:0,dither:.27,effort:2}).toFile('搜索展开.gif');
    console.log(info);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
