const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path'), assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']});
 try {
  const p=await browser.newPage({viewport:{width:320,height:568},locale:'zh-CN',timezoneId:'Asia/Shanghai',isMobile:true,hasTouch:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(5500);
  await p.clock.install({time:new Date('2026-12-29T01:59:00Z')});
  await p.clock.pauseAt(new Date('2026-12-29T02:00:40Z'));
  await p.goto(pathToFileURL(path.resolve(process.argv[2]||'晴日历.html')).href);
  await p.clock.runFor(700);
  const q=p.locator('#query'), box=p.locator('#results');
  const rows=()=>p.locator('#results .search-hit').evaluateAll(els=>els.map(e=>[e.dataset.id,e.querySelector('time')?.dateTime]));
  await p.evaluate(()=>document.querySelector('[data-do=search]').click());
  await p.clock.runFor(500);
  assert.match(await box.innerText(),/接下来 7 天暂无安排/);
  await p.waitForTimeout(420);
  await p.screenshot({path:'.checks/upcoming-empty.png'});
  await p.evaluate(()=>{
    quickSearch.close();
    const ev=(id,date,time='',repeat='none',type='agenda')=>({id,date,time,repeat,type,title:id,note:'',reminder:'off',color:'#73a3b4'});
    opts.events=[
      ev('已过期','2026-12-29','09:59'),
      ev('跨年纪念日','2018-01-01','','year','anniversary'),
      ev('每周瑜伽','2025-12-30','09:00','week'),
      ev('跑步','2025-01-01','09:00','day'),
      ev('读书','2026-12-29','10:00'),
      ev('会议','2026-12-29','11:00'),
      ev('月末结账','2026-10-31','18:00','month'),
      ev('很长的全天事项 <b>&标题测试','2026-12-29'),
      ev('第七天','2027-01-04','23:59'),
      ev('第八天','2027-01-05','00:00'),
      ev('未来才开始','2027-01-30','11:30','day')
    ];
    selected=parse('2028-01-01');
    quickSearch.toggle();
  });
  await p.clock.runFor(450);
  await p.waitForTimeout(420);
  const expected=[
    ['很长的全天事项 <b>&标题测试','2026-12-29'],
    ['读书','2026-12-29T10:00'],
    ['会议','2026-12-29T11:00'],
    ['跑步','2026-12-30T09:00'],
    ['月末结账','2026-12-31T18:00'],
    ['跨年纪念日','2027-01-01'],
    ['第七天','2027-01-04T23:59']
  ];
  assert.deepEqual(await rows(),expected);
  assert.equal(await p.locator('#results .search-hit b b').count(),0);
  assert.ok(await p.locator('#search-matches').evaluate(el=>el.scrollHeight>el.clientHeight && el.clientHeight===168));
  await p.screenshot({path:'.checks/upcoming-many.png'});
  await q.press('Enter');
  assert.equal(await p.locator('#sheet').isVisible(),false);
  await q.press('ArrowDown');
  await p.clock.fastForward(20100);
  assert.deepEqual(await rows(),expected.filter(x=>x[0]!=='读书'));
  assert.equal(await p.locator('.search-hit:focus b').innerText(),expected[0][0]);
  await p.clock.fastForward(14*60*60*1000-60*1000);
  const tomorrow=await rows();
  assert.deepEqual(tomorrow[0],['跑步','2026-12-30T09:00']);
  assert.ok(tomorrow.some(x=>x[0]==='第八天'));
  assert.ok(tomorrow.some(x=>x[0]==='每周瑜伽'&&x[1]==='2027-01-05T09:00'));
  assert.equal(await p.locator('#results time').first().innerText(),'今天');
  await q.fill('已过期');
  assert.equal(await p.locator('#results b').innerText(),'已过期');
  await q.fill('  ');
  assert.deepEqual(await rows(),tomorrow);
  await p.locator('.search-hit[data-id="跨年纪念日"]').evaluate(el=>el.click());
  assert.equal(await p.locator('#sheetTitle').innerText(),'编辑纪念日');
  assert.equal(await p.locator('[name=date]').inputValue(),'2018-01-01');
  assert.equal(await box.isVisible(),false);
  assert.deepEqual(errors,[]);
  console.log('PASS: empty, today, weekly, monthly, yearly, horizon, time rollover, focus, query and edit');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
