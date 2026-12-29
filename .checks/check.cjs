const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true, args:['--disable-background-networking']});
try{
const page=await browser.newPage({viewport:{width:1440,height:900},locale:'zh-CN',timezoneId:'Asia/Shanghai'});
let errors=[];
page.on('pageerror',e=>{console.log('error',e.message);errors.push(e.message)});
page.on('console',m=>{if(m.type()==='error') console.log('console',m.text())});
page.setDefaultTimeout(3500);
await page.goto(pathToFileURL(path.resolve(process.argv[3]||'index.html')).href);
const shot=async (file, width, height)=>{
 if(width)await page.setViewportSize({width,height});
 await page.waitForTimeout(450);
 await page.screenshot({path:'.checks/'+file+'.png'});
};
console.log(await page.title());
await page.waitForTimeout(780);
await shot('desktop');
await shot('mobile',390,844);
await shot('small',1280,720);
assert.equal(errors.length,0);
if(process.argv[2]) await require('./flows.cjs')(page,shot,assert);
assert.equal(errors.length,0);
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
