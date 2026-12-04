'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const {chromium}=require('playwright');const h=require('../index.js').__lightBudgetTestHooks;
(async()=>{const browser=await chromium.launch({headless:true,args:['--no-sandbox']});try{
 const page=await browser.newPage();let html=fs.readFileSync(path.join(__dirname,'fixtures/operator-header-footer-actual.html'),'utf8');
 await page.route('**/*',route=>route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:html}));
 await page.goto('https://sports.sompo-hd.com/');
 const links=await h.collectDiscoverLinksFromPage(page);const cs=h.collectOfficialExternalOperatorProfileCandidates_(links,'https://sports.sompo-hd.com');
 assert.equal(cs.length,1,'actual header corporate link must enter bounded discovery');
 assert.equal(cs[0].source,'header');assert.equal(cs[0].profileCompanyName,'SOMPOホールディングス株式会社');
 assert.equal(cs[0].officialExternalOperatorProfile,undefined);assert.equal(h.buildObservedCompanyProfileRelationEvidenceV1_(cs[0],{ok:true},{hasCompanyName:true,hasAddress:true},'corporate'),null);
 const base='<header><div class="logo"><a href="https://operator.fixture.invalid/"><img width="180" height="30" alt="架空運営" /></a></div></header><footer><div class="logo"><img width="180" height="30" alt="架空運営合同会社" /></div></footer>';
 for(const [label,markup,count] of [
 ['width',base.replace('alt="架空運営"','alt="Fixture"').replace('架空運営合同会社','Ｆｉｘｔｕｒｅ合同会社'),1],
 ['same footer company width duplicate',base.replace('架空運営合同会社','Ｆｉｘｔｕｒｅ合同会社').replace('alt="架空運営"','alt="Fixture"').replace('</footer>','<div class="logo"><img width="180" height="30" alt="Fixture合同会社" /></div></footer>'),1],
 ['width different company',base.replace('alt="架空運営"','alt="Fixture"').replace('架空運営合同会社','Ｏｔｈｅｒ合同会社'),0],
 ['copyright company corroborates header',base.replace('<div class="logo"><img width="180" height="30" alt="架空運営合同会社" /></div>','<p class="copyright">© 2026 架空運営合同会社</p>'),1],
 ['copyright other company rejected',base.replace('<div class="logo"><img width="180" height="30" alt="架空運営合同会社" /></div>','<p class="copyright">© 2026 別会社合同会社</p>'),0],
 ['hidden copyright',base.replace('<div class="logo"><img width="180" height="30" alt="架空運営合同会社" /></div>','<p class="copyright" hidden>© 2026 架空運営合同会社</p>'),0],
 ['multiple copyright companies',base.replace('</footer>','<p class="copyright">© 2026 別会社合同会社</p></footer>'),0],
 ['normal',base,1],['different footer',base.replace('架空運営合同会社','別会社合同会社'),0],
 ['missing footer',base.split('<footer>')[0],0],['sponsor body',base.replaceAll('header','main'),0],
 ['multiple footer identities',base.replace('</footer>','<div class="logo"><img width="180" height="30" alt="別会社合同会社" /></div></footer>'),0],
 ['multiple targets',base.replace('</header>','<div class="logo"><a href="https://other.fixture.invalid/"><img width="180" height="30" alt="架空運営" /></a></div></header>'),0],
 ['hidden header',base.replace('<header>','<header hidden>'),0],['hidden footer',base.replace('<footer>','<footer hidden>'),0],
 ['http',base.replace('https://operator','http://operator'),0]]){
  html=markup;await page.goto('https://brand.fixture.invalid/');const l=await h.collectDiscoverLinksFromPage(page);const c=h.collectOfficialExternalOperatorProfileCandidates_(l,'https://brand.fixture.invalid');if(c.length!==count)console.error(label,JSON.stringify(l));assert.equal(c.length,count,label);
 }
 console.log('header/footer DOM discovery PASS');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
