'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),Module=require('module');
require('./helpers/operator-deny-network.cjs');
const sourcePath=process.env.OPERATOR_FIXTURE_SOURCE||path.join(__dirname,'../index.js');
const runtime=new Module(path.join(__dirname,'../legal-matrix-runtime.js'),module);runtime.filename=runtime.id;runtime.paths=Module._nodeModulePaths(path.dirname(runtime.filename));
runtime._compile(fs.readFileSync(sourcePath,'utf8')+`
module.exports.runFixture=async(discovered,fetchPages,signals,entry,opts)=>{
 discoverSubpageCandidatesLightData_=async()=>discovered;fetchSubpageHtmlLightUrls_=fetchPages;
 attachMediaFreshnessArticleDomSignalsLight_=async()=>{};attachNewsIndexFreshnessSignalsLight_=async()=>{};
 resolveContactDestinationLight_=async()=>null;attachOfficialListingExternalProfileObservationV1_=async()=>{};
 return attachCoverageSignalsToGeoSignalsLight_(signals,entry,opts);
};`,runtime.filename);
const h=runtime.exports.__lightBudgetTestHooks;


const entry='https://fixture.example/',run='5aa4bc02-651f-4f15-9234-38483d56db12';
const htmls={positive:'<main><h1>特定商取引法に基づく表記</h1><dl><dt>販売業者</dt><dd>架空会社</dd><dt>所在地</dt><dd>東京都千代田区架空1-2-3</dd><dt>電話番号</dt><dd>03-1234-5678</dd></dl></main>',negative:'<main><h1>特定商取引法に基づく表記</h1><dl><dt>販売業者</dt><dd>架空会社</dd></dl></main>'};
(async()=>{const results=[];for(const route of ['primary','fallback'])for(const state of ['positive','negative','failed']) {
 const url=entry+'legal/',first=entry+'tokushoho/';
 const cs=[...(route==='fallback'?[{url:first,label:'特定商取引法に基づく表記',sources:['nav','footer'],score:110}]:[]),{url,label:'特定商取引法に基づく表記',sources:['nav','footer'],score:100}];
 const plan=h.buildOperatorIdentityProbeSelectionPlan_(cs,'ec',2),discovered={candidates:[],totalCandidates:0,sourceSummary:{},errors:[],operatorIdentityCandidates:cs,operatorIdentityAuditCandidates:cs,operatorIdentitySelectionPlan:plan},calls=[],signals={};
 await runtime.exports.runFixture(discovered,async(urls,opts)=>({pages:urls.map(u=>{calls.push(u);if(u===first||state==='failed')return{url:u,ok:false,error:'fixture_timeout',errorStage:'timeout'};return h.parseSubpageJsonLdLightHtml(u,u,200,htmls[state],'ec',opts);})}),signals,entry,{siteMode:'ec',maxObserve:5,sourceRunId:run,entryKey:entry});
 assert.equal(calls.length,route==='primary'?1:2);
 const info=signals.trustSignals?.operatorIdentityInfo,obs=signals.operatorIdentityObservationV1;
 if(state==='positive'){assert.equal(info.hasOperatorInfo,true);assert.equal(signals.trustSignals.legalOperatorInfo.hasOperatorInfo,true);assert.equal(obs.signalState,'true');}
 else if(state==='negative'){assert.equal(info.hasOperatorInfo,false);assert.equal(info.provenance.scope,'legal_operator_page');assert.equal(info.authority,'cloud_run_geoSignalsV1_trustSignals_operator_identity_v1');assert.equal(obs.signalState,'false');assert.equal(obs.scopeComplete,true);}
 else{assert.notEqual(info?.hasOperatorInfo,true);assert.equal(obs.scopeComplete,false);assert.notEqual(info?.provenance?.scope,'legal_operator_page');}
 results.push({scenario:route+'_'+state,entry,run,siteMode:'ec',calls,expected:state==='positive'?'confirmed':state==='negative'?'improvement':'spec:no_data',signals});
}if(process.env.OPERATOR_LEGAL_MATRIX_OUTPUT)fs.writeFileSync(process.env.OPERATOR_LEGAL_MATRIX_OUTPUT,JSON.stringify(results,null,2));console.log('legal producer scenarios',results.length);})().catch(e=>{console.error(e);process.exitCode=1});
