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
 for(const route of ['complete','failed_contact','old_entry','partial_dom','budget','contact_point']){
  const candidates=[{url:phoneEntry+'contact/',label:'お問い合わせ',source:'nav',sources:['nav'],score:100}];
  const signals={navigationPathObservationsV1:{inputObserved:true,observationLimited:false,kinds:{contact:{classificationComplete:true,matchedCount:1}}},renderedDomObservationV1:{navigationCompleted:true,domContentObserved:true,observationLimited:false},structuredData:{observationLimited:false,structuredDataQualityV1:{organization:{observationComplete:true,telephoneObservedCount:0,addressObservedCount:0}}}};
  if(route==='contact_point')signals.structuredData.structuredDataQualityV1.organization.contactPointObservedCount=1;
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
 // Published WebSite → publisher identity uses the same bounded attach path.
 const publisherEntry='https://www.rakus.co.jp/rakurakucloud/hanbai/',publisherRun='c87d005a-72de-41a8-8526-f30384b00716';
 const actual=fs.readFileSync(path.join(__dirname,'fixtures/operator-entry-jsonld-actual.html'),'utf8');
 const sourceNodes=JSON.parse(actual.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1]);
 for (const variant of ['actual','graph','thin_reference','duplicate_identical','duplicate_conflict','other_entry','old_run','unrelated','external_unresolved','contact_reference','contact_unresolved','multiple_phones','direct_phone','other_phone','duplicate_phone_conflict','document_mismatch','empty_phone','invalid_phone','string_contact','same_phone_format','website_conflict','split_definition','split_reverse','split_conflict','split_other_id']) {
  const nodes=JSON.parse(JSON.stringify(sourceNodes)),org=nodes.find(n=>n['@type']==='Organization'),site=nodes.find(n=>n['@type']==='WebSite');
  if(variant==='thin_reference')nodes.push({'@id':org['@id'],'@type':'Organization'});
  if(variant==='duplicate_identical')nodes.push(JSON.parse(JSON.stringify(org)));
  if(variant==='duplicate_conflict')nodes.push({...org,name:'別会社'});
  if(variant==='website_conflict')nodes.push({...site,url:'https://www.rakus.co.jp/other/'});
  if(variant==='other_entry')site.url='https://www.rakus.co.jp/other/';
  if(variant==='unrelated')delete site.publisher;
  if(variant==='external_unresolved')site.publisher={'@id':'https://unresolved.example/org'};
  if(variant==='contact_reference'){const point=Array.isArray(org.contactPoint)?org.contactPoint[0]:org.contactPoint;nodes.push({...point,'@id':'#contact'});org.contactPoint={'@id':'#contact'};}
  if(variant==='contact_unresolved')org.contactPoint={'@id':'#missing'};
  if(variant==='multiple_phones')org.telephone='03-0000-0000';
  if(variant==='empty_phone')org.contactPoint.telephone='';
  if(variant==='invalid_phone')org.contactPoint.telephone='not a telephone';
  if(variant==='string_contact')org.contactPoint='https://unresolved.example/contact';
  if(variant==='same_phone_format')org.telephone='03-6675-3811';
  if(variant==='direct_phone'){org.telephone='+81-3-6675-3811';delete org.contactPoint;}
  if(variant==='other_phone')nodes.push({'@type':'Organization','@id':'#unrelated',name:'無関係会社',telephone:'03-0000-0000'});
  if(variant==='duplicate_phone_conflict')nodes.push({...org,telephone:'03-0000-0000',contactPoint:{telephone:'03-9999-9999'}});
  if(variant.startsWith('split_')){
   org.telephone='+81-3-6675-3811';delete org.contactPoint;
   const supplemental={'@id':org['@id'],'@type':'Organization',address:org.address};delete org.address;
   if(variant==='split_conflict')supplemental.telephone='03-0000-0000';
   if(variant==='split_other_id')supplemental['@id']='#unrelated';
   nodes.push(supplemental);if(variant==='split_reverse')nodes.reverse();
  }
  const markup='<script type="application/ld+json">'+JSON.stringify(variant==='graph'?{'@graph':nodes}:nodes)+'</script>';
  const page={content:async()=>markup,evaluate:async()=>null,url:()=>variant==='document_mismatch'?publisherEntry+'other/':publisherEntry};
  const summary=await h.collectHtmlContentJsonLdSummaryLight(page,{entryKey:publisherEntry,sourceRunId:publisherRun,navigationCompleted:true});
  const current=summary.entryOperatorDeclarationV1;
  if(variant==='old_run')current.identityEvidenceV1.sourceRunId='95358a52-9e17-4d24-880a-6b78e9bc47bf';
  const signals={entryOperatorDeclarationV1:current,structuredData:{organizationProfile:summary.organizationProfile}},counts={discovery:0,requests:0};
  await runtime.exports.runEntryOrchestration({candidates:[],totalCandidates:0,sourceSummary:{},errors:[],operatorIdentityAuditCandidates:[],operatorIdentityCandidates:[],operatorIdentitySelectionPlan:{selected:[],eligibleCandidateCount:0}},signals,
   {siteMode:'saas',entryKey:publisherEntry,sourceRunId:publisherRun,lightBudget:h.createLightRequestBudget_(Date.now())},counts);
  const info=signals.trustSignals&&signals.trustSignals.operatorIdentityInfo;
  if(['split_conflict','website_conflict','duplicate_conflict','duplicate_phone_conflict','other_entry','document_mismatch','old_run','unrelated','external_unresolved'].includes(variant)) assert.notEqual(info&&info.hasOperatorInfo,true,variant);
  else {
   assert.ok(info,variant+' must produce formal identity');assert.equal(info.hasOperatorInfo,true,variant);assert.equal(info.companyName,'株式会社ラクス');assert.equal(info.identityEvidenceV1.sourceRunId,publisherRun);
   assert.equal(info.identityEvidenceV1.entryKey,h.normalizeDiscoverTopUrl(publisherEntry).topUrl);assert.equal(signals.operatorIdentityObservationV1.signalState,'true');
   if(['split_definition','split_reverse'].includes(variant))assert.ok(summary.organizationProfile.address,'同一IDの分割住所を保持');
   if(variant==='split_other_id')assert.equal(summary.organizationProfile.address,null,'別IDの住所を混入しない');
   if(['contact_unresolved','multiple_phones','empty_phone','invalid_phone','string_contact'].includes(variant))assert.equal(info.telephone,'');
   else {assert.equal(info.telephone,variant==='same_phone_format'?'03-6675-3811':'+81-3-6675-3811');assert.equal(summary.organizationProfile.telephone,info.telephone);}
  }
  assert.equal(counts.requests,0,'publisher identity adds no request');
  if(variant==='actual' && process.env.JSONLD_OPERATOR_OUTPUT)fs.writeFileSync(process.env.JSONLD_OPERATOR_OUTPUT,JSON.stringify({entry:publisherEntry,run:publisherRun,signals},null,2));
 }
 console.log(JSON.stringify({pass:true,fixture:'entry_operator_orchestration',cases:results.length+3+6+21,results}));
})().catch(error=>{console.error(error);process.exit(1);});
