const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const catalog=JSON.parse(fs.readFileSync('db/catalog.json','utf8'));
const workspace=JSON.parse(fs.readFileSync('server/workspace.js','utf8').trim().replace(/^export default /,'').replace(/;$/,''));
assert.equal(catalog.lessons.length,102);assert.equal(catalog.modules.length,80);assert.equal(catalog.courses.length,22);
assert.equal(new Set(catalog.lessons.map(x=>x.id)).size,102);
new Function(workspace.script);
for(const l of catalog.lessons)assert(workspace.body.includes('data-curriculum-lesson="'+l.legacyIndex+'"'));
const root=path.resolve('dist');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert(!html.includes('data-curriculum-lesson='));
assert(!fs.existsSync(path.join(root,'server/workspace.js')));
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+(new URL(req.url,'http://localhost').pathname==='/'?'/index.html':new URL(req.url,'http://localhost').pathname));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end('Not found')}
 const type=({'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream';
 res.writeHead(200,{'Content-Type':type});res.end(fs.readFileSync(file));
});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;try{
 browser=await chromium.launch({headless:true});
 const url='http://127.0.0.1:'+server.address().port;
 for(const viewport of [{width:320,height:640},{width:360,height:740},{width:390,height:844},{width:820,height:1180},{width:1440,height:900}]){
  const page=await browser.newPage({viewport});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'/#lesson-102');
  await page.locator('#accessTitle').waitFor({state:'visible'});
  assert.equal(await page.locator('#accessTitle').innerText(),'Create an account.');
  const formBox=await page.locator('#accessGrid > .access-form-side').boundingBox();
  const brandBox=await page.locator('#accessGrid > .access-visual').boundingBox();
  assert(formBox && brandBox,'Missing auth layout');
  if(viewport.width<=900){
   assert(formBox.y < brandBox.y,'Mobile auth form must come before the brand illustration');
   assert(formBox.width >= Math.min(viewport.width,520)-60,'Mobile form is unnecessarily narrow');
   assert(formBox.width <= 520,'Tablet form must have a readable maximum width');
  }else{
   assert(brandBox.x < formBox.x,'Desktop editorial split must remain intact');
  }
  await page.locator('#switchMode').click();
  assert.equal(await page.locator('#accessTitle').innerText(),'Welcome back.');
  await page.locator('#forgotPassword').click();
  assert.equal(await page.locator('#accessTitle').innerText(),'Reset your password.');
  assert(await page.locator('#passwordField').isHidden());
  await page.locator('#switchMode').click();
  assert.equal(await page.locator('#accessTitle').innerText(),'Welcome back.');
  await page.locator('#togglePassword').click();
  assert.equal(await page.locator('#accessPassword').getAttribute('type'),'text');
  await page.locator('#previewButton').click();
  await page.locator('#previewScreen').waitFor({state:'visible'});
  assert.equal(await page.locator('#memberWorkspace').innerHTML(),'');
  await page.locator('#previewJoin').click();
  assert.equal(await page.locator('#accessTitle').innerText(),'Create an account.');
  assert.deepEqual(errors,[]);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Onboarding overflows viewport');
  await page.close();
 }
 console.log('Public onboarding and guest-access browser checks passed.');
}finally{if(browser)await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
