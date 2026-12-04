const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const { chromium } = require('playwright');

const html = fs.readFileSync('index.html','utf8');
const catalog = JSON.parse(fs.readFileSync('db/catalog.json','utf8'));
const script = html.split('<script>')[1].split('</script>')[0];
new Function(script);
const unique = (rows,key) => assert.equal(new Set(rows.map(x=>x[key])).size,rows.length);
assert.equal(catalog.lessons.length,102);
assert.equal(catalog.modules.length,80);
assert.equal(catalog.courses.length,22);
unique(catalog.lessons,'id'); unique(catalog.lessons,'legacyIndex');
unique(catalog.modules,'id'); unique(catalog.courses,'id');
for (const l of catalog.lessons) {
 assert(catalog.modules.some(m=>m.id===l.moduleId));
 assert(html.includes('data-curriculum-lesson="'+l.legacyIndex+'"'));
}
const server = http.createServer((req,res)=>{
 if(req.url==='/'||req.url.startsWith('/?')) {
  res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(html);
 } else {res.writeHead(404);res.end('Not found')}
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  const url='http://127.0.0.1:'+server.address().port+'/';
  for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
   const context=await browser.newContext({viewport});
   const page=await context.newPage();
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   const visible=async selector=>{await page.locator(selector).waitFor({state:'visible'});};
   const route=async(hash,selector)=>{await page.goto(url+hash);await visible(selector);};
   await route('','#dashboardView');
   await page.locator('a[data-view-link="curriculum"]').click();
   await visible('#curriculumView');
   assert.equal(await page.locator('[data-curriculum-lesson]').count(),102);
   await route('#lesson','#lessonView');
   await page.locator('#readBtn').click();
   await visible('#practice');
   await page.locator('[data-tab="notes"]').click();
   await page.locator('#noteText').fill('Smoke test: preserved notes');
   await page.reload();
   await page.locator('[data-tab="notes"]').click();
   assert.equal(await page.locator('#noteText').inputValue(),'Smoke test: preserved notes');
   await page.locator('[data-tab="check"]').click();
   await page.locator('input[name=q0][value="1"]').check();
   await page.locator('input[name=q1][value="2"]').check();
   await page.locator('input[name=q2][value="0"]').check();
   await page.locator('#quiz button[type=submit]').click();
   await visible('#firstNext');
   await page.locator('#firstNext').click();
   await visible('#extendedView');
   assert(page.url().endsWith('#lesson-2'));
   await route('#lesson-30','#extendedView');
   assert.match(await page.locator('#extendedMain h1').innerText(),/Version control/);
   await route('#lesson-102','#extendedView');
   assert.match(await page.locator('#extendedMain h1').innerText(),/Defense/);
   await route('#performance','#performanceView');
   await page.locator('[data-rhythm-range="30"]').click();
   assert.equal(await page.locator('[data-rhythm-day]').count(),30);
   await page.locator('[data-rhythm-range="90"]').click();
   assert.equal(await page.locator('[data-rhythm-day]').count(),90);
   await page.locator('#analysisStarted').uncheck();
   assert.equal(await page.locator('#analysisCourse option').count(),22);
   await page.locator('#analysisCourse').selectOption('1.2');
   assert.equal(await page.locator('[data-analysis-module]').count(),7);
   await page.locator('[data-analysis-module]').first().locator('summary').click();
   await visible('[data-analysis-module] .lesson-stat');
   assert.deepEqual(errors,[], 'Uncaught browser errors');
   console.log('Passed browser smoke test: '+viewport.width+'x'+viewport.height);
   await context.close();
  }
 }finally{if(browser)await browser.close();server.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
