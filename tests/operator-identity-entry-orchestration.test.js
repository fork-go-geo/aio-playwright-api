'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const deny=()=>{throw Error('fixture_network_forbidden');};global.fetch=deny;require('node:net').Socket.prototype.connect=deny;
const filename=path.join(__dirname,'../entry-orchestration-fixture.js');
const source=fs.readFileSync(process.env.OPERATOR_FIXTURE_SOURCE||path.join(__dirname,'../index.js'),'utf8');
const runtime=new Module(filename,module);runtime.filename=filename;runtime.paths=Module._nodeModulePaths(path.dirname(filename));
runtime._compile(source+`\nmodule.exports.runEntryOrchestration=async function(discovered,signals,opts,counts){
 discoverSubpageCandidatesLightData_=async()=>{counts.discovery++;if(opts.fixtureRoute==='discovery_error')throw Error('fixture_discovery_failed');return discovered;};
 fetchSubpageHtmlLightUrls_=async(urls,fetchOpts)=>{counts.requests+=urls.length;if(opts.fixtureRoute==='observation_error')throw Error('fixture_observation_failed');return {pages:urls.map(url=>parseSubpageJsonLdLightHtml(url,url,200,'<title>サービス</title><main><h1>サービス</h1><p>'+ '検証サービス本文。'.repeat(100)+'</p></main>',opts.siteMode,fetchOpts))};};
 attachMediaFreshnessArticleDomSignalsLight_=async()=>{};attachNewsIndexFreshnessSignalsLight_=async()=>{};
 resolveContactDestinationLight_=async()=>opts.fixturePhone?{hasContactDestination:true,source:'observed_subpage_form'}:null;attachOfficialListingExternalProfileObservationV1_=async()=>{};
 observeSubpageJsonLdLightUrls_=async()=>{throw Error('unexpected_browser_fallback');};
 return attachCoverageSignalsToGeoSignalsLight_(signals,opts.entryKey,opts);
};`,filename);
const h=runtime.exports.__lightBudgetTestHooks,entry='https://www.actnavi.jp/',run='95358a52-9e17-4d24-880a-6b78e9bc47bf';
const html=fs.readFileSync(path.join(__dirname,'fixtures/operator-entry-actual.html'),'utf8');
const declaration=h.extractOperatorIdentityInfoFromHtml_(html,entry,{highConfidenceCompanyProfile:true,entryOperatorContextV1:{entryKey:entry,documentUrl:entry,sourceRunId:run,navigationCompleted:true,visibleIntroductionObserved:true}});
assert.equal(declaration.companyName,'国立研究開発法人情報通信研究機構');
const results=[];
(async()=>{
 for(const siteMode of ['corporate','generic','saas','shop_facility','ec','media'])for(const route of ['empty','representative','budget','discovery_error','observation_error'])for(const variant of ['valid','old_run','other_entry','incomplete','conflict']){
  const current=JSON.parse(JSON.stringify(declaration));
  if(variant==='old_run')current.identityEvidenceV1.sourceRunId='old-run';
  if(variant==='other_entry')current.identityEvidenceV1.entryKey=entry+'other/';
  if(variant==='incomplete')current.observationComplete=false;
  if(variant==='conflict')current.conflict=true;
  const candidates=['representative','observation_error'].includes(route)?[{url:entry+'service/',label:'サービス',source:'nav',sources:['nav'],score:100}]:[];
  const signals={entryOperatorDeclarationV1:current},counts={discovery:0,requests:0};
  const opts={siteMode,entryKey:entry,sourceRunId:run,maxObserve:5,fixtureRoute:route,lightBudget:h.createLightRequestBudget_(Date.now())};
  if(route==='budget')opts.lightBudget=h.createLightRequestBudget_(Date.now()-300000);
  await runtime.exports.runEntryOrchestration({candidates,totalCandidates:candidates.length,sourceSummary:{},errors:[],operatorIdentityAuditCandidates:[],operatorIdentityCandidates:[],operatorIdentitySelectionPlan:{version:'operator_identity_probe_selection_v1',selected:[],eligibleCandidateCount:0}},signals,opts,counts);
  const info=signals.trustSignals&&signals.trustSignals.operatorIdentityInfo,obs=signals.operatorIdentityObservationV1;
  if(variant==='valid' && route!=='observation_error'){
   assert.equal(info&&info.hasOperatorInfo,true,siteMode+'/'+route);assert.equal(obs.signalState,'true');assert.equal(obs.scopeComplete,true);assert.equal(obs.observationLimited,false);
   assert.equal(info.identityEvidenceV1.sourceRunId,run);assert.equal(info.identityEvidenceV1.entryKey,entry);assert.equal(info.sourceUrl,entry);
  }else assert.notEqual(info&&info.hasOperatorInfo,true,variant);
  if(route==='budget'){assert.equal(counts.discovery,0);assert.equal(counts.requests,0);assert.equal(signals.coverageSignals.skippedDueToBudget,true);}
  else assert.equal(counts.requests,['representative','observation_error'].includes(route)?1:0);
  assert.ok(!info||!info.conflict||info.hasOperatorInfo===false);
  results.push({siteMode,route,variant,state:obs&&obs.signalState,counts});
  if(process.env.OPERATOR_ENTRY_OUTPUT_DIR && variant==='valid'){
   fs.mkdirSync(process.env.OPERATOR_ENTRY_OUTPUT_DIR,{recursive:true});
   fs.writeFileSync(path.join(process.env.OPERATOR_ENTRY_OUTPUT_DIR,siteMode+'-'+route+'.json'),JSON.stringify({entry,run,siteMode,signals},null,2));
  }
 }
 // An existing different company cannot be overridden by the budget-only path.
 for(const kind of ['operator','legal','same_name_old_record']){
  const prior={...declaration,hasOperatorInfo:true,companyName:kind==='same_name_old_record'?declaration.companyName:'別の運営主体',identityEvidenceV1:{...declaration.identityEvidenceV1,sourceRunId:'old-run'}};
  const trust=kind==='legal'?{legalOperatorInfo:{...prior,sourceType:'legal'}}:{operatorIdentityInfo:prior};
  const signals={entryOperatorDeclarationV1:declaration,trustSignals:trust},counts={discovery:0,requests:0};
  await runtime.exports.runEntryOrchestration({},signals,{siteMode:'corporate',entryKey:entry,sourceRunId:run,lightBudget:h.createLightRequestBudget_(Date.now()-300000)},counts);
  if(kind==='same_name_old_record'){assert.equal(trust.operatorIdentityInfo.hasOperatorInfo,true);assert.equal(trust.operatorIdentityInfo.identityEvidenceV1.sourceRunId,run);}
  else {assert.equal(trust.operatorIdentityInfo.hasOperatorInfo,false);assert.equal(trust.operatorIdentityInfo.conflict,true);if(kind==='legal')assert.equal(trust.legalOperatorInfo.hasOperatorInfo,false);}
  assert.equal(counts.requests,0);assert.equal(counts.discovery,0);
 }
 // 実attach経路でフォームありでも電話確認が実行され、取得追加なしで完了する。
 const phoneEntry='https://phone.fixture.invalid/',phoneRun='05358a52-9e17-4d24-880a-6b78e9bc47bf';
 const phoneHtml='<title>サービスの案内</title><body><main><h1>サービスの案内</h1><p>'+ 'サービスをわかりやすく説明します。'.repeat(100)+'</p><a href="/contact/">お問い合わせ</a></main></body>';
 for(const route of ['complete','failed_contact','old_entry','partial_dom','budget']){
  const candidates=[{url:phoneEntry+'contact/',label:'お問い合わせ',source:'nav',sources:['nav'],score:100}];
  const signals={navigationPathObservationsV1:{inputObserved:true,observationLimited:false,kinds:{contact:{classificationComplete:true,matchedCount:1}}},renderedDomObservationV1:{navigationCompleted:true,domContentObserved:true,observationLimited:false},structuredData:{observationLimited:false,structuredDataQualityV1:{organization:{observationComplete:true,telephoneObservedCount:0,addressObservedCount:0}}}};
  const counts={discovery:0,requests:0,entryScan:0};
  const page={evaluate:async()=>{counts.entryScan++;return {url:route==='old_entry'?phoneEntry+'other/':phoneEntry,html:phoneHtml,observationHtml:phoneHtml,readyState:'complete',complete:route!=='partial_dom',legacyComplete:true,legacyFramesComplete:true};}};
  const opts={siteMode:'saas',entryKey:phoneEntry,sourceRunId:phoneRun,maxObserve:5,page,fixturePhone:true,fixtureRoute:route==='failed_contact'?'observation_error':route,lightBudget:h.createLightRequestBudget_(Date.now()-(route==='budget'?300000:0))};
  await runtime.exports.runEntryOrchestration({candidates,totalCandidates:1,sourceSummary:{},errors:[],operatorIdentityAuditCandidates:[],operatorIdentityCandidates:[],operatorIdentitySelectionPlan:{selected:[],eligibleCandidateCount:0}},signals,opts,counts);
  if(route==='complete'){
   assert.equal(signals.trustSignals.hasPhone,false);assert.equal(signals.trustSignals.telephoneObserved,true);
   assert.equal(signals.trustSignals.contactSignals.scope,'entry_explicit_contact_pages');
   assert.equal(signals.trustSignals.contactSignals.sourceRunId,phoneRun);
   assert.equal(counts.entryScan,1,'フォームが存在してもentry電話確認を行う');
   assert.equal(signals.contactDestination.hasContactDestination,true,'問い合わせフォームの正式結果を維持');
   if(process.env.PHONE_ORCHESTRATION_OUTPUT)fs.writeFileSync(process.env.PHONE_ORCHESTRATION_OUTPUT,JSON.stringify({runId:phoneRun,url:phoneEntry,finalUrl:phoneEntry,geoSignalsV1:signals},null,2));
  }else assert.notEqual(signals.trustSignals&&signals.trustSignals.hasPhone,false,route);
  assert.equal(counts.requests,route==='budget'?0:1,'電話確認のためのHTTP追加なし');
 }
 console.log(JSON.stringify({pass:true,fixture:'entry_operator_orchestration',cases:results.length+3,results}));
})().catch(error=>{console.error(error);process.exit(1);});
