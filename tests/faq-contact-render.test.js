const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {visibleHelpLinkV1_}=require('../index.js').__lightBudgetTestHooks;
(async()=>{
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage();
    await page.setContent('<footer><a href="https://faq.example/s/">よくあるご質問</a></footer>');
    const read=origin=>page.locator('a[href]:visible').evaluateAll(visibleHelpLinkV1_,origin);
    assert.equal(await read(null),'https://faq.example/s/');
    await page.setContent('<a hidden href="https://corp.example/contact/">お問い合わせ</a><div id="app"></div>');
    assert.equal(await read('https://corp.example'),null);
    await page.evaluate(()=>{document.getElementById('app').attachShadow({mode:'open'}).innerHTML='<a href="https://corp.example/contact_us/email/input/"><span>ご意見・ご質問はこちら</span></a>'});
    assert.equal(await read('https://corp.example'),'https://corp.example/contact_us/email/input/');
    assert.equal(await read('https://other.example'),null);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
