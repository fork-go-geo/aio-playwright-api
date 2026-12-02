'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs');
const {chromium}=require('playwright');
const h=require('../index.js').__lightBudgetTestHooks;
const entry='https://www.actnavi.jp/', run='95358a52-9e17-4d24-880a-6b78e9bc47bf';
const actual=fs.readFileSync(require('node:path').join(__dirname,'fixtures/operator-entry-actual.html'),'utf8');
// Exercise the same shared handoff used by normal and budget-limited coverage.
function handoff(declaration, opts={}, prior=null, priorLegal=null) {
 const resolved=h.applyObservedEntryOperatorDeclarationV1_(declaration,{sourceRunId:run,entryKey:entry,...opts},h.normalizeDiscoverTopUrl(entry),{
  operatorIdentityInfo:prior,legalOperatorInfo:priorLegal||(prior&&prior.sourceType==='legal'?prior:null),operatorIdentityProbe:{attempted:false,observationComplete:false,totalOperatorProbeCount:0}
 });
 return {identityInfo:resolved.operatorIdentityInfo,legalIdentity:resolved.legalOperatorInfo,probe:resolved.operatorIdentityProbe};
}
function html(body,style=''){return `<html><head><title>検証サービス</title><style>${style}</style></head><body><main><div><h1>検証サービス</h1>${body}</div></main></body></html>`;}
(async()=>{
 const browser=await chromium.launch({headless:true});const page=await browser.newPage();
 let current=actual;let calls=0;
 await page.route('**/*',route=>{calls++;return route.request().url()===entry?route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:current}):route.abort();});
 async function observe(markup,opts={}){current=markup;await page.goto(entry);const before=calls;const value=await h.collectHtmlContentJsonLdSummaryLight(page,{sourceRunId:run,entryKey:entry,navigationCompleted:true,...opts});assert.equal(calls,before,'local DOM collector must not fetch');return value.entryOperatorDeclarationV1;}
 const raw=await observe(actual);assert.equal(raw.companyName,'国立研究開発法人情報通信研究機構');
 const adopted=handoff(raw);assert.equal(adopted.identityInfo.hasOperatorInfo,true);assert.equal(adopted.identityInfo.hasAddress,false);assert.equal(adopted.probe.totalOperatorProbeCount,0);
 const observation=h.buildOperatorIdentityObservationV1_(adopted.identityInfo,adopted.probe,{siteMode:'saas',discoveryComplete:false,candidates:[]});assert.equal(observation.signalState,'true');
 if(process.env.OPERATOR_FORMAL_OUTPUT)fs.writeFileSync(process.env.OPERATOR_FORMAL_OUTPUT,JSON.stringify({identityInfo:adopted.identityInfo,observation},null,2));
 for(const mode of ['corporate','saas','shop_facility','ec','media'])assert.equal(h.buildOperatorIdentityObservationV1_(adopted.identityInfo,adopted.probe,{siteMode:mode}).signalState,'true');
 const fragment=await observe(actual,{entryKey:entry+'#intro'});assert.equal(fragment.sourceUrl,entry);assert.equal(handoff(fragment).identityInfo.hasOperatorInfo,true);
 const query=await observe(actual,{entryKey:entry+'?other=1'});assert.equal(query.observed,false);
 const simple=await observe(html('<p>検証サービスは、構築組織が構築し、運用組織が運営しています。</p>'));assert.equal(simple.companyName,'運用組織');
 for(const markup of [
  html('<p role="navigation">検証サービスは、無関係主体が運用しています。</p>'),
  html('<p>検証サービスは、<span role="contentinfo">無関係主体が運用しています。</span></p>'),
  html('<p style="display:none">検証サービスは、隠し運営者が運用しています。</p>'),
  html('<p class="hidden">検証サービスは、隠し運営者が運用しています。</p>','.hidden{display:none}'),
  html('<p>検証サービスは、<span hidden>隠し運営者が運用しています。</span></p>'),
  html('<p>検証サービスは、他のサービスについて、別団体が運用しています。</p>'),
  html('<p>別サービスは、別団体が運用しています。</p>'),
  html('<p>検証サービスは、構築団体が構築しています。</p>'),
  html('<p>検証サービスは、受託団体が運用しています。</p>'),
  html('<p>検証サービスは、掲載例「別団体が運用しています。」をご紹介します。</p>'),
  html('<p>検証サービスは、運用団体が運用しています。</p>').replace('<div>','<nav><div>').replace('</div>','</div></nav>')
 ]){const r=await observe(markup);assert.ok(!r||!r.companyName||r.conflict,markup);assert.equal(handoff(r).identityInfo,null);}
 const plural=await observe(html('<p>検証サービスは、第一団体と第二団体が運用しています。</p>'));assert.equal(plural.conflict,true);assert.equal(handoff(plural).identityInfo.hasOperatorInfo,false);
 const conflict=await observe(html('<p>検証サービスは、第一団体が運用しています。</p><p>検証サービスは、第二団体が運用しています。</p>'));assert.equal(conflict.conflict,true);
 const mixed=await observe(html('<p>検証サービスは、第一団体が運用しています。</p><p>検証サービスは、第二団体と第三団体が運用しています。</p>'));assert.equal(mixed.conflict,true);
 for(const opts of [{sourceRunId:'old-run'},{entryKey:entry+'other/'}])assert.equal(handoff(raw,opts).identityInfo,null);
 assert.equal(await observe(actual,{navigationCompleted:false}),undefined);
 const wrongEntry=await observe(actual,{entryKey:entry+'other/'});assert.equal(wrongEntry.observed,false);
 const former={...adopted.identityInfo,companyName:'別の正式運営主体'};assert.equal(handoff(raw,{},former).identityInfo.conflict,true);assert.equal(handoff(raw,{},former).identityInfo.hasOperatorInfo,false);
 const legal={...former,sourceType:'legal',address:'正式所在地',telephone:'03-1234-5678'};const legalConflict=handoff(raw,{},legal);assert.equal(legalConflict.identityInfo.hasOperatorInfo,false);assert.equal(legalConflict.legalIdentity.hasOperatorInfo,false);assert.equal(legalConflict.legalIdentity.conflict,true);
 const legalOnlyConflict=handoff(raw,{},null,legal);assert.equal(legalOnlyConflict.identityInfo.hasOperatorInfo,false);assert.equal(legalOnlyConflict.legalIdentity.hasOperatorInfo,false);
 const priorConflict={...adopted.identityInfo,hasOperatorInfo:false,conflict:true};assert.equal(handoff(raw,{},priorConflict).identityInfo.hasOperatorInfo,false);
 assert.equal(handoff(raw,{},adopted.identityInfo).identityInfo,adopted.identityInfo);
 const publisherEntry='https://www.rakus.co.jp/rakurakucloud/hanbai/';
 const publisherHtml=fs.readFileSync(require('node:path').join(__dirname,'fixtures/operator-entry-jsonld-actual.html'),'utf8');
 const publisherPage=await browser.newPage();let publisherCalls=0;
 await publisherPage.route('**/*',route=>{publisherCalls++;return route.request().url()===publisherEntry?route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:publisherHtml}):route.abort();});
 await publisherPage.goto(publisherEntry);const beforePublisher=publisherCalls;
 const publisherSummary=await h.collectHtmlContentJsonLdSummaryLight(publisherPage,{sourceRunId:run,entryKey:publisherEntry,navigationCompleted:true});
 const publisher=h.applyObservedEntryOperatorDeclarationV1_(publisherSummary.entryOperatorDeclarationV1,{sourceRunId:run,entryKey:publisherEntry},h.normalizeDiscoverTopUrl(publisherEntry),{operatorIdentityInfo:null,legalOperatorInfo:null,operatorIdentityProbe:{}});
 assert.equal(publisher.operatorIdentityInfo.hasOperatorInfo,true);assert.equal(publisher.operatorIdentityInfo.companyName,'株式会社ラクス');
 assert.equal(publisherSummary.organizationProfile.telephone,'+81-3-6675-3811');assert.equal(publisherCalls,beforePublisher,'JSONLD relation adds no fetch');
 await browser.close();console.log(JSON.stringify({pass:true,fixture:'entry_operator_declaration',actualName:raw.companyName,networkFetchesAdded:0}));
})().catch(e=>{console.error(e);process.exit(1)});
