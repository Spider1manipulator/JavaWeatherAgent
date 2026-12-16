const {chromium}=require(require.resolve('playwright',{paths:[__dirname,require('node:path').join(require('node:os').homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node')]}));
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{const page=await browser.newPage({viewport:{width:1440,height:960}});
 page.on('pageerror', e=>console.log('error',e));page.on('console',m=>{if(m.type()==='error')console.log(m.text())});
 await page.goto('http://127.0.0.1:18121/'); await page.waitForSelector('.day',{timeout:5000});
const assert=require('node:assert/strict');
const errors=[];page.on('pageerror',err=>errors.push(err.message));
const api=await (await page.request.get('http://127.0.0.1:18121/api/week')).json();
console.log(api.status,api.days.map(x=>x.date+' '+x.mode));
const events=[];
await page.locator('#sound').click();
assert.equal(await page.locator('#sound').getAttribute('aria-label'),'关闭音效');
await page.click('#sound');
await page.click('#options');await page.click('[data-pref=motion]');await page.click('#close');
assert.ok(await page.locator('body').evaluate(el=>el.classList.contains('still')));
for(let i=0;i<7;i++){
 const day=api.days[i];
 await page.locator('.day').nth(i).click();
 assert.equal(await page.locator('.day[aria-pressed=true]').getAttribute('data-date'),day.date);
 assert.equal(await page.locator('body').getAttribute('data-scene'),day.mode==='ONLINE'?'rain':'sun');
 assert.equal(await page.locator('.row').count(),3);
 const mode=await page.locator('.badge').innerText();
 for(let j=0;j<3;j++){
   const row=page.locator('.row').nth(j);
   const name=await row.locator('.lesson b').innerText();
   await row.click();
   assert.equal(await page.locator('#modal-title').innerText(),name);
   assert.ok((await page.locator('#details').innerText()).includes('动手练习'));
   events.push({date:day.date.replaceAll('-',''),hour:j,name,mode});
   await page.keyboard.press('Escape');
 }
 await page.click('#more');assert.equal(await page.locator('tbody tr').count(),3);await page.click('#close');
}
await page.locator('.day').first().click();
const mode=await page.locator('.badge').innerText();
for(const s of ['sun','rain','auto']){
 await page.click('[data-theme='+s+']');assert.equal(await page.locator('.badge').innerText(),mode);
 assert.equal(await page.locator('#preview').isVisible(),s!=='auto');
}
await page.click('#rules');assert.ok(await page.locator('dialog').isVisible());await page.click('#close');
const [download]=await Promise.all([page.waitForEvent('download'),page.click('#export')]);
await download.saveAs('build/week-test.ics');
const raw=require('fs').readFileSync('build/week-test.ics','utf8');
assert.ok(raw.split('\r\n').every(s=>Buffer.byteLength(s)<=75));
const blocks=raw.replaceAll('\r\n ','').split('BEGIN:VEVENT').slice(1);
assert.equal(blocks.length,21);
events.forEach(({date,hour,name,mode},i)=>{
 assert.ok(blocks[i].includes('DTSTART:'+date+'T0'+hour+'0000Z'));
 assert.ok(blocks[i].includes('DTEND:'+date+'T0'+hour+'4500Z'));
 assert.ok(blocks[i].includes('SUMMARY:Java · '+name));
 assert.ok(blocks[i].includes('LOCATION:'+mode));
});
for(const width of [320,360,390,430,500,660,768,880,900,1024,1280,1536]){
 await page.setViewportSize({width,height:840});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.day')].every(e=>e.scrollWidth<=e.clientWidth)),width+'px viewport');
}
await page.locator('#refresh').click();await page.waitForFunction(()=>!document.querySelector('#refresh').disabled,null,{timeout:22000});
assert.deepEqual(errors,[]);
console.log('PASS: navigation, 21 lessons, 7 hourly tables, preview isolation, preferences, calendar, 12 viewports, refresh');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
