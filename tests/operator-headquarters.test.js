'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const deny=()=>{throw Error('fixture_network_forbidden');};global.fetch=deny;require('node:net').Socket.prototype.connect=deny;
const filename=path.join(__dirname,'../entry-orchestration-fixture.js');
const source=fs.readFileSync(process.env.OPERATOR_FIXTURE_SOURCE||path.join(__dirname,'../index.js'),'utf8');
const runtime=new Module(filename,module);runtime.filename=filename;runtime.paths=Module._nodeModulePaths(path.dirname(filename));
runtime._compile(source+`\nmodule.exports.runEntryOrchestration=async function(discovered,signals,opts,counts){
 discoverSubpageCandidatesLightData_=async()=>{counts.discovery++;if(opts.fixtureRoute==='discovery_error')throw Error('fixture_discovery_failed');return discovered;};
 fetchSubpageHtmlLightUrls_=async(urls,fetchOpts)=>{counts.requests.push(...urls);return {pages:urls.map(url=>parseSubpageJsonLdLightHtml(url,url,200,opts.html[url],opts.siteMode,fetchOpts))};};
 attachMediaFreshnessArticleDomSignalsLight_=async()=>{};attachNewsIndexFreshnessSignalsLight_=async()=>{};
 resolveContactDestinationLight_=async()=>opts.fixturePhone?{hasContactDestination:true,source:'observed_subpage_form'}:null;attachOfficialListingExternalProfileObservationV1_=async()=>{};
 observeSubpageJsonLdLightUrls_=async()=>{throw Error('unexpected_browser_fallback');};
 return attachCoverageSignalsToGeoSignalsLight_(signals,opts.entryKey,opts);
};`,filename);
const h=runtime.exports.__lightBudgetTestHooks,entry='https://sample.example/',run='95358a52-9e17-4d24-880a-6b78e9bc47bf';
const origin='https://sample.example',outline=origin+'/about/outline/',office=origin+'/about/office/';
const parse=(url,html)=>h.parseSubpageJsonLdLightHtml(url,url,200,html,'corporate',{operatorIdentitySourceType:'company_profile',highConfidenceCompanyProfile:true,collectOperatorSecondPageCompanyProfileLink:true});
const a='<title>会社概要</title><main><p>所在地のご案内と概要です。'+'事業案内'.repeat(160)+'</p></main><h1>会社概要</h1><table><tr><th>社名</th><td>株式会社 架空広告社<br>EXAMPLE INC.</td></tr></table><a href="/about/office/">本社・支社アクセス</a>';
const b='<a href="/about/outline/">会社概要</a><h1>本社・支社アクセス</h1><h2>本社</h2><div><p>〒100-0001</p><p>東京都千代田区架空町五丁目2番20号</p><p>TEL 03-0000-0000</p></div><h2>支社</h2><p>大阪府大阪市中央区1-2</p>';
const bind=(x,y)=>h.bindHeadquartersV1_(parse(outline,x),parse(office,y),{origin});
assert.equal(bind(a,b)?.addressSourceUrl,office);
assert.match(bind(a,b).address,/東京都千代田区/);
assert.doesNotMatch(bind(a,b).address,/大阪/);
for(const invalid of [b.replace('>本社<','>支社<'),b.replace('/about/outline/','/other/'),b+'<h2>本社</h2>',b.replace('東京都','支店 東京都'),b.replace('東京都','北海道札幌市1番 東京都')])assert.equal(bind(a,invalid),null);
assert.equal(bind(a.replace('/about/office/','https://other.example/office/'),b),null);
const apply=companyName=>h.applyObservedEntryOperatorDeclarationV1_({observed:true,observationComplete:true,companyName,sourceUrl:origin+'/',identityEvidenceV1:{entryKey:origin+'/',sourceRunId:'abc',currentRun:true,explicit:true}}, {entryKey:origin+'/',sourceRunId:'abc'},h.normalizeDiscoverTopUrl(origin+'/'),{operatorIdentityInfo:bind(a,b),operatorIdentityProbe:{}}).operatorIdentityInfo;
assert.ok(!apply('株式会社架空広告社').conflict);
for(const name of ['架空広告社株式会社','株式会社架空広告社グループ','株式会社他社'])assert.equal(apply(name).conflict,true);
(async()=>{
 const candidate={url:outline,label:'会社概要',text:'会社概要',source:'nav',sources:['nav'],score:100,operatorIdentityProbeSourceType:'company_profile'};
 const signals={trustSignals:{},entryOperatorDeclarationV1:{observed:true,observationComplete:true,companyName:'株式会社架空広告社',sourceUrl:entry,extractionMethod:'entry_jsonld_publisher',identityEvidenceV1:{entryKey:entry,sourceRunId:run,currentRun:true,explicit:true,candidateSourceUrl:entry,relationSourceOrigin:origin,relationSource:'explicit_entry_jsonld_publisher',relationLabel:'publisher',kind:'explicit_same_origin_company_profile_relation',version:'operator_identity_relation_evidence_v1'}}};
 const counts={requests:[],discovery:0};
 await runtime.exports.runEntryOrchestration({candidates:[candidate],totalCandidates:1,sourceSummary:{},errors:[],operatorIdentityAuditCandidates:[candidate],operatorIdentityCandidates:[candidate],operatorIdentitySelectionPlan:{version:'operator_identity_probe_selection_v1',selected:[candidate],eligibleCandidateCount:1}},signals,{siteMode:'corporate',entryKey:entry,sourceRunId:run,maxObserve:5,html:{[outline]:a,[office]:b},lightBudget:h.createLightRequestBudget_(Date.now())},counts);
 const info=signals.trustSignals.operatorIdentityInfo;
 assert.equal(signals.trustSignals.operatorIdentityProbe.totalOperatorProbeCount,2);assert.equal(counts.requests.filter(url=>url===office).length,1);
 assert.equal(info?.hasOperatorInfo,true);assert.equal(info.addressSourceUrl,office);assert.equal(info.hasAddress,true);
})().catch(e=>{console.error(e);process.exitCode=1});

const bilingual=(name,field=parse(outline,a).headquartersEvidence.nameField,conflict=false)=>{
 const profile={...bind(a,b),conflict,sourceUrl:outline,provenance:{source:'bounded_company_profile_probe'},identityEvidenceV1:{candidateSourceUrl:outline,relationSource:'nav_footer_corroborated_company_profile_relation'}};
 return h.applyObservedEntryOperatorDeclarationV1_({observed:true,observationComplete:true,companyName:name,sourceUrl:entry,extractionMethod:'entry_jsonld_publisher',identityEvidenceV1:{entryKey:entry,sourceRunId:run,currentRun:true,explicit:true,relationSource:'explicit_entry_jsonld_publisher',relationSourceOrigin:origin}},{entryKey:entry,sourceRunId:run},h.normalizeDiscoverTopUrl(entry),{operatorIdentityInfo:profile,operatorIdentityProbe:{},nameField:field}).operatorIdentityInfo;
};
const both='架空広告社 EXAMPLE INC.';
assert.equal(bilingual(both).hasOperatorInfo,true);
for(const other of [bilingual('他社 EXAMPLE INC.'),bilingual('架空広告社 OTHER INC.'),bilingual(both,''),bilingual(both,undefined,true)])assert.equal(other.conflict,true);
