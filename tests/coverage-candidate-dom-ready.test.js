const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { observeCoverageObservationV2Candidates_ } = require('../index.js').__lightBudgetTestHooks;
(async () => {
 const browser = await chromium.launch({headless:true});
 try {
  const context = await browser.newContext();
  await context.route('https://candidate.example.test/**', async route => {
   if (route.request().url().endsWith('/slow.png')) return;
   if (route.request().url().endsWith('/delayed.js')) {
    await new Promise(resolve=>setTimeout(resolve,12400));
    return route.fulfill({contentType:'application/javascript',body:'document.querySelector("main").innerHTML="<h1>Ready</h1><nav aria-label=breadcrumb>Home / Company</nav>"'});
   }
   if (route.request().url().endsWith('/delayed')) return route.fulfill({contentType:'text/html',body:'<main></main><script src="/delayed.js"></script>'});
   if (route.request().url().endsWith('/slow-document')) await new Promise(resolve => setTimeout(resolve, 8000));
   await route.fulfill({contentType:'text/html',body:'<main><h1>Company</h1><nav aria-label="breadcrumb">Home / Company</nav><p>Company details</p><img src="/slow.png"></main>'});
  });
  const started=Date.now();
  const rows=await observeCoverageObservationV2Candidates_(context,['https://candidate.example.test/company']);
  assert.equal(rows[0].checked,true);assert.equal(rows[0].renderComplete,true);assert.equal(rows[0].breadcrumbUi,true);assert.equal(rows[0].failureKind,null);
  assert(Date.now()-started<6000,'completed DOM must not wait for an unrelated stalled image');
  let waits=0;
  const measured={newPage:async()=>{
    const page=await context.newPage();
    const wait=page.waitForLoadState.bind(page);
    page.waitForLoadState=async(state,opts)=>{if(state==='domcontentloaded')return wait(state,opts);waits++;};
    return page;
  }};
  for (const roles of [{breadcrumb:true},{breadcrumb:true,service:true},{faq:true,breadcrumb:true}]) {
    const [row]=await observeCoverageObservationV2Candidates_(measured,['https://candidate.example.test/company'],null,roles);
    assert.equal(row.breadcrumbUi,true);
  }
  assert.equal(waits,2,'本文量または未確認FAQに必要な描画待機を維持');
  let visits=0;
  context.on('request',request=>{if(request.url().endsWith('/delayed')) visits++;});
  const [late]=await observeCoverageObservationV2Candidates_(context,['https://candidate.example.test/delayed'],null,{breadcrumb:true});
  assert.equal(visits,1);assert.equal(late.breadcrumbUi,true,'同じ応答でDOMContentLoadedを待つ');
  const slowRows=await observeCoverageObservationV2Candidates_(context,['https://candidate.example.test/slow-document']);
  assert.equal(slowRows[0].checked,true,'an 8-second document response must still be observed');
  assert.equal(slowRows[0].renderComplete,true);assert.equal(slowRows[0].failureKind,null);
  await context.close();console.log('coverage candidate: complete DOM survives pending image');
 } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
