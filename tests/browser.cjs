/* Optional UI check. Set NODE_PATH to playwright-core and BROWSER_EXE to Chromium. */
const {chromium} = require('playwright-core')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
async function run(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXE})
  try{
    const page=await browser.newPage({viewport:{width:1366,height:950}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(pathToFileURL(path.join(__dirname,'..','index.html')).href)
    await page.setDefaultTimeout(4000)
    assert.equal(await page.locator('[data-tab="-1"]').getAttribute('aria-pressed'),'true')
    const clock=await page.evaluate(()=>['2026-12-21T09:00','2026-12-22T17:59','2026-12-22T18:00','2026-12-23T17:59','2026-12-23T18:00','2026-12-27T18:00'].map(d=>dailyClock(Date.parse(d+':00+07:00')).schedule[0].day))
    assert.deepEqual(clock,['2026-12-22','2026-12-22','2026-12-23','2026-12-23','2026-12-24','2026-12-29'])
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.copied=t}}))
    for(const width of [1366,390]){
      await page.setViewportSize({width,height:950})
      for(const n of [45,55]){
        await page.evaluate(game=>{
          Date.now=()=>Date.parse(drawInfo(game).date+'T09:00:00+07:00')
          checkDay()
          document.querySelector('[data-tab="-1"]').click()
        },n)
        assert.equal(await page.locator('#six span').count(),6)
        assert.equal(await page.evaluate(()=>document.body.scrollWidth),width)
        if(process.env.UI_SHOTS) await page.screenshot({path:path.join(process.env.UI_SHOTS,'home-'+width+'-'+n+'.png')})
        await page.click('#copyPick')
        assert(await page.evaluate(()=>window.copied===drawInfo(n).balls.map(pad).join(' ')))
        await page.evaluate(()=>{
          Date.now=()=>Date.parse('2099-03-01T09:00:00+07:00')
          checkDay()
        })
        assert.equal(await page.locator('#six').count(),0)
        assert.equal(await page.locator('.notice').count(),1)
        await page.click('#toBench')
        await page.click('[data-game="'+n+'"]')
        for(const scope of ['0','500','200']){
          await page.selectOption('#scope',scope)
          for(let t=0;t<8;t++){
            await page.locator('[data-tab="'+t+'"]').evaluate(b=>b.click())
            const current=await page.evaluate(()=>[document.body.scrollWidth,document.querySelectorAll('article').length,document.querySelector('h1').textContent])
            assert(current[0]<=width && current[1]>0 && current[2].includes(n),current.join(' '))
            assert.deepEqual(errors,[])
            if(t===6){
              assert.equal(await page.locator('#comparison tbody tr').count(),9)
              assert.equal(await page.locator('#distribution tbody tr').count(),10)
              if(scope==='0'){
                if(process.env.UI_SHOTS) await page.screenshot({path:path.join(process.env.UI_SHOTS,'bench-'+width+'-'+n+'.png')})
                await page.selectOption('#training','300')
                await page.selectOption('#period','year')
                await page.selectOption('#model','XGBoost')
                await page.selectOption('#units','count')
                await page.selectOption('#match','win')
                assert.match(await page.innerText('#auditTitle'),/XGBoost/)
                const wins=await page.evaluate(()=>a.benchmark.runs[300].models.XGBoost.wins)
                assert.equal(await page.locator('#data tbody tr').count(),Math.min(20,wins))
                assert.deepEqual(errors,[])
              }else assert.equal(await page.locator('#training').count(),0)
            }
            if(!t && scope==='0' && process.env.UI_SHOTS) await page.screenshot({path:path.join(process.env.UI_SHOTS,'view-'+width+'-'+n+'.png')})
          }
        }
      }
    }
    await page.selectOption('#scope','0')
    await page.fill('#search','00944')
    assert.match(await page.innerText('#data'),/14.10.2023/)
    assert.equal(await page.innerText('.bonus'),'10')
    await page.click('[data-tab="2"]')
    await page.selectOption('#needle','41')
    assert.match(await page.innerText('#count'),/54/)
    await page.click('#next')
    assert.match(await page.innerText('#count'),/21/)
    await page.click('[data-tab="1"]')
    await page.selectOption('#order','num')
    assert.equal(await page.locator('tbody .ball').first().innerText(),'01')
    await page.selectOption('#scope','200')
    const event=page.waitForEvent('download')
    await page.click('#csv')
    const file=await event
    assert.equal((await fs.readFile(await file.path(),'utf8')).trim().split('\n').length,201)
    await page.click('[data-tab="6"]')
    const nextEvent=page.waitForEvent('download')
    await page.click('#exportAI')
    const aiFile=await nextEvent
    const out=(await fs.readFile(await aiFile.path(),'utf8')).trim().split('\n')
    assert.equal(out.length,481)
    assert(out.some(row=>row.includes('LSTM')))
    assert(out.some(row=>row.includes('Logistic V1')))
    let newer=false,loads=0
    const dist=path.join(__dirname,'..','dist')
    const manifest=JSON.parse(await fs.readFile(path.join(dist,'version.json'),'utf8'))
    await page.route('http://localhost/**',async route=>{
      if(route.request().url().endsWith('/version.json')){
        return route.fulfill({json:{...manifest,45:manifest[45]+Number(newer)}})
      }
      loads++
      return route.fulfill({path:path.join(dist,'index.html'),contentType:'text/html'})
    })
    await page.goto('http://localhost/')
    assert.equal(await page.locator('[data-tab="-1"]').getAttribute('aria-pressed'),'true')
    assert(!(await page.locator('main').innerText()).includes('MoHomNay.cmd'))
    await page.evaluate(()=>refreshPublishedDraws())
    assert.equal(loads,1)
    newer=true
    await page.click('[data-tab="0"]')
    await page.evaluate(()=>refreshPublishedDraws())
    assert.equal(loads,1)
    await page.click('[data-tab="-1"]')
    await Promise.all([page.waitForEvent('load'), page.evaluate(()=>{void refreshPublishedDraws()})])
    assert.equal(loads,2)
    assert.deepEqual(errors,[])
    console.log('Passed 96 views, AI filters, window, counts, time aggregation, history and both CSV exports.')
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
