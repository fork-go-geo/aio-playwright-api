'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),Module=require('module');
require('./helpers/operator-deny-network.cjs');
const sourcePath=process.env.OPERATOR_FIXTURE_SOURCE||path.join(__dirname,'../index.js');
const runtime=new Module(path.join(__dirname,'../footer-profile-runtime.js'),module);runtime.filename=runtime.id;runtime.paths=Module._nodeModulePaths(path.dirname(runtime.filename));
runtime._compile(fs.readFileSync(sourcePath,'utf8')+`
module.exports.runFixture=async(discovered,fetchPages,signals,entry,opts)=>{
 discoverSubpageCandidatesLightData_=async()=>discovered;fetchSubpageHtmlLightUrls_=fetchPages;
 attachMediaFreshnessArticleDomSignalsLight_=async()=>{};attachNewsIndexFreshnessSignalsLight_=async()=>{};
 resolveContactDestinationLight_=async()=>null;attachOfficialListingExternalProfileObservationV1_=async()=>{};
 return attachCoverageSignalsToGeoSignalsLight_(signals,entry,opts);
};`,runtime.filename);
const h=runtime.exports.__lightBudgetTestHooks;
const entry='https://brand.fixture.invalid/service',origin='https://brand.fixture.invalid',company='https://operator.fixture.invalid/',detail=company+'about/company-profile';
const runId='435586c4-a668-4898-9ba1-88512aa62f73';
const logo={href:company,text:'Fixture Brand',footerBrandLogo:true,sourceEntryUrl:entry};
const candidates=h.collectOfficialExternalOperatorProfileCandidates_({footerLinks:[logo]},origin);
assert.equal(candidates.length,1);assert.equal(candidates[0].officialExternalOperatorProfile,undefined);
assert.equal(h.buildObservedCompanyProfileRelationEvidenceV1_(candidates[0],{ok:true},{hasCompanyName:true,hasAddress:true},'saas'),null);
for(const patch of [{footerBrandLogo:false},{sourceEntryUrl:'https://other.fixture.invalid/'},{href:'https://operator.fixture.invalid/product'},{href:'http://operator.fixture.invalid/'},{text:''}])assert.equal(h.collectOfficialExternalOperatorProfileCandidates_({footerLinks:[{...logo,...patch}]},origin).length,0);
assert.equal(h.collectOfficialExternalOperatorProfileCandidates_({footerLinks:[logo,{...logo,href:'https://second.fixture.invalid/'}]},origin).length,0);
// Corporate navigation is a discovery witness, never a formal relation.
const corporateLink={href:company,visible:true,text:'会社情報・採用・IR',sourceEntryUrl:entry};
const corporatePair=[{...corporateLink,navigationScope:true,footerScope:false},{...corporateLink,navigationScope:false,footerScope:true}];
const corporate=h.collectOfficialExternalOperatorProfileCandidates_({allLinks:corporatePair},origin);
assert.equal(corporate.length,1);assert.equal(corporate[0].unconfirmedFooterProfileCandidate,true);
assert.equal(corporate[0].officialExternalOperatorProfile,undefined);
assert.equal(h.buildObservedCompanyProfileRelationEvidenceV1_(corporate[0],{ok:true},{hasCompanyName:true,hasAddress:true},'saas'),null);
for(const pair of [corporatePair.map(x=>({...x,visible:false})),corporatePair.slice(0,1),corporatePair.slice(1),corporatePair.map(x=>({...x,footerScope:true})),
 corporatePair.map(x=>({...x,text:'企業様のお悩み解決集'})),corporatePair.map(x=>({...x,href:company+'product/'})),
 corporatePair.map(x=>({...x,href:'http://operator.fixture.invalid/'})),corporatePair.map(x=>({...x,sourceEntryUrl:'https://other.fixture.invalid/'})),
 [corporatePair[0],{...corporatePair[1],sourceEntryUrl:origin+'/other'}],
 corporatePair.concat(corporatePair.map(x=>({...x,href:'https://second.fixture.invalid/'})))]){
 assert.equal(h.collectOfficialExternalOperatorProfileCandidates_({allLinks:pair},origin).length,0);
}
// 折り畳みナビは可視フッターの同一リンクの発見補助に限る。
const collapsedPair=corporatePair.map(x=>x.footerScope?x:{...x,visible:false});
assert.equal(h.collectOfficialExternalOperatorProfileCandidates_({allLinks:collapsedPair},origin).length,1);
assert.equal(h.collectOfficialExternalOperatorProfileCandidates_({allLinks:collapsedPair.map(x=>({...x,visible:false}))},origin).length,0);
const serviceName={url:origin+'/service/company-helpdesk',label:'ITヘルプデスクサービス',source:'nav',sources:['nav','footer'],score:100};
assert.equal(h.buildOperatorIdentityProbeSelectionPlan_([serviceName], 'saas',2).selected.length,0,'company in a service path is not a company label');
assert.equal(h.collectExplicitCompanyProfileDetailLinksFromHtml_('<a href="/corporate/about/profile.html">会社案内</a>',company+'corporate/').length,1);
assert.equal(h.collectExplicitCompanyProfileDetailLinksFromHtml_('<a href="/group/other/profile">会社案内</a>',company).length,0);
const directLinks=h.collectExplicitCompanyProfileDetailLinksFromHtml_('<a href="/profile/group/other/profile">会社概要</a><a href="/profile/about">運営企業について</a>',company);
assert.equal(directLinks.length,1);assert.equal(directLinks[0].url,company+'profile/about');
assert.equal(h.collectExplicitCompanyProfileDetailLinksFromHtml_('<a href="/profile/group/other/profile">会社概要</a>',company).length,0);
(async()=>{
 // 会社情報・利用条件・プライバシーの独立導線は非肯定の探索だけに使う。
 for(const kind of ['valid','auth','stale','missing','duplicate','hidden','other','ambiguous','wrong_logo','wrong_name','redirect','failed']){
  const owner='example corporation',landing=company+'profile/index.html',target=company+'profile/corporate.html';
  const links=['会社情報','サイトご利用について','プライバシーポリシー'].map((text,i)=>({
   href:[landing,company+'terms',company+'privacy'][i],text,sourceEntryUrl:entry,visible:true,footerScope:true}));
  if(kind==='missing')links.pop();
  if(kind==='duplicate')links.push({...links[0]});
  if(kind==='hidden')links[1].visible=false;
  if(kind==='other')links[1].href='https://other.fixture.invalid/terms';
  const cs=h.collectOfficialExternalOperatorProfileCandidates_({footerLinks:links,corporateOwners:kind==='ambiguous'?[owner,'other corporation']:[owner]},origin);
  const plan=h.buildOperatorIdentityProbeSelectionPlan_(cs,'saas',2);
  const discovered={candidates:[],totalCandidates:0,sourceSummary:{},errors:[],operatorIdentityCandidates:cs,operatorIdentityAuditCandidates:cs,operatorIdentitySelectionPlan:plan};
  const signals={},calls=[];
  await runtime.exports.runFixture(discovered,async(urls,opts)=>({pages:urls.map(url=>{
   calls.push(url);
   if(kind==='failed')return {url,ok:false,status:403};
   const logo='<p class="logo"><a href="/"><img alt="架空株式会社 '+(kind==='wrong_logo'?'other corporation':owner)+'"></a></p>';
   const html=logo+'<h1>会社情報</h1><main>'+(url===landing?'<a href="/profile/corporate.html">会社概要</a>':
    '<dl><dt>商号</dt><dd>'+(kind==='wrong_name'?'別':'架空')+'株式会社</dd><dt>所在地</dt><dd>東京都千代田区架空1-2-3</dd></dl>')+'</main>';
   return h.parseSubpageJsonLdLightHtml(url,kind==='redirect'?company:url,200,html,'saas',opts);
  })}),signals,entry,{siteMode:'saas',maxObserve:5,lightBudget:h.createLightRequestBudget_(Date.now()),sourceRunId:runId,entryKey:kind==='stale'?company:entry,executionAuth:kind==='auth'?{}:null});
  const info=signals.trustSignals?.operatorIdentityInfo;
  assert.notEqual(info?.hasOperatorInfo,true,kind);
  if(kind==='valid'){
   assert.deepEqual(calls,[landing,target]);assert.equal(info.provenance.relation,'unconfirmed');
   assert.equal(signals.operatorIdentityObservationV1.scopeComplete,true);
  }else{
   assert.notEqual(info?.provenance?.source,'bounded_footer_brand_profile_probe',kind);
   assert.notEqual(signals.operatorIdentityObservationV1?.scopeComplete,true,kind);
   if(!['wrong_name','wrong_logo','redirect','failed'].includes(kind))assert.equal(calls.length,0,kind);
  }
 }
 for (const kind of ['valid','phone','name','heading','redirect','foreign','hidden','duplicate','entry','run','auth','failed']) {
  const sellerUrl=company+'legal/', calls=[],signals={};
  const notice={href:kind==='foreign'?detail.replace('operator','other'):sellerUrl,text:'特定商取引法表記',visible:kind!=='hidden',footerScope:true,sourceEntryUrl:entry};
  const cs=h.collectOfficialExternalOperatorProfileCandidates_({
    navLinks:[{href:company,text:'架空',headerBrandCompanyName:'架空株式会社',sourceEntryUrl:entry}],
    footerLinks:kind==='duplicate'?[notice,{...notice,href:detail}]:[notice]},origin);
  const plan=h.buildOperatorIdentityProbeSelectionPlan_(cs,'ec',2);
  const discovered={candidates:[],totalCandidates:0,sourceSummary:{},errors:[],operatorIdentityCandidates:cs,operatorIdentityAuditCandidates:cs,operatorIdentitySelectionPlan:plan};
  await runtime.exports.runFixture(discovered,async(urls,opts)=>({pages:urls.map(url=>{
    calls.push(url);
    if(url!==sellerUrl)return {url,ok:false,error:'fixture_timeout'};
    assert.equal(opts.directSellerNotice,true);
    const html='<h1>'+(kind==='heading'?'会社情報':'特定商取引法に基づく表記')+'</h1><dl><dt>会社名</dt><dd>'+(kind==='name'?'別':'架空')+'株式会社</dd><dt>所在地</dt><dd>東京都千代田区架空1-2-3</dd>'+(kind==='phone'?'':'<dt>電話番号</dt><dd>03-1234-5678</dd>')+'</dl>';
    const page=h.parseSubpageJsonLdLightHtml(url,kind==='redirect'?detail:url,200,html,'ec',opts);
    if(kind==='failed')page.ok=false;
    return page;
  })}),signals,entry,{siteMode:'ec',maxObserve:5,lightBudget:h.createLightRequestBudget_(Date.now()),sourceRunId:kind==='run'?'':runId,entryKey:kind==='entry'?detail:entry,executionAuth:kind==='auth'?{}:null});
  if(kind==='valid') assert.deepEqual(calls,[sellerUrl]);
  if(['foreign','hidden','duplicate','entry','run','auth'].includes(kind))assert.ok(!calls.includes(sellerUrl),kind);
  assert.equal(signals.trustSignals?.operatorIdentityInfo?.hasOperatorInfo===true,kind==='valid',kind);
 }
 for(const kind of ['normal','failed_landing','failed_detail','wrong_entry','missing_run','wrong_detail_origin','header_normal','header_wrong_company','header_failed_detail','header_wrong_entry','header_missing_run','header_width','header_width_wrong_company']){
  const sourceEntry=kind.endsWith('wrong_entry')?origin+'/other':entry;
  const isHeader=kind.startsWith('header_');
  const cs=candidates.map(c=>({...c,operatorProfileEntryUrl:sourceEntry,...(isHeader?{source:'header',sources:['header'],profileCompanyName:kind==='header_wrong_company'?'別会社株式会社':kind.startsWith('header_width')?'SOMPOホールディングス株式会社':'架空合同会社'}:{})}));
  const plan=h.buildOperatorIdentityProbeSelectionPlan_(cs,'saas',2);
  const discovered={candidates:[],totalCandidates:0,sourceSummary:{},errors:[],operatorIdentityCandidates:cs,operatorIdentityAuditCandidates:cs,operatorIdentitySelectionPlan:plan};
  const calls=[],signals={};
  const budget=h.createLightRequestBudget_(Date.now());
  await runtime.exports.runFixture(discovered,async(urls,opts)=>({pages:urls.map(url=>{
    calls.push(url);assert.ok(calls.length<=3);assert.equal(opts.lightBudget,budget);
    if((kind==='failed_landing'&&url===company)||(kind.endsWith('failed_detail')&&url===detail))return{url,ok:false,error:'fixture_timeout'};
    assert.ok([company,detail].includes(url));
    let html=url===company?'<main><a href="/about/company-profile">会社概要</a></main>':'<main><section><h2>会社概要</h2><div><p>架空合同会社<br>〒100-0001<br>東京都千代田区架空1-2-3</p></div></section></main>';
    if(kind.startsWith('header_width')) html=html.replace('架空合同会社',kind==='header_width'?'ＳＯＭＰＯホールディングス株式会社':'別会社株式会社');
    return h.parseSubpageJsonLdLightHtml(url,kind==='wrong_detail_origin'&&url===detail?'https://other.fixture.invalid/about/company-profile':url,200,html,'saas',opts);
  })}),signals,entry,{siteMode:'saas',maxObserve:5,lightBudget:budget,sourceRunId:kind.endsWith('missing_run')?'':runId,entryKey:entry});
  const info=signals.trustSignals?.operatorIdentityInfo,obs=signals.operatorIdentityObservationV1;
  assert.notEqual(info?.hasOperatorInfo,true,kind+' never asserts an operator');
  if(kind==='normal'||kind==='header_normal'||kind==='header_width'){
   assert.deepEqual(calls,[company,detail]);assert.equal(info.companyName,kind==='header_width'?'ＳＯＭＰＯホールディングス株式会社':'架空合同会社');assert.equal(info.hasAddress,true);
   assert.equal(info.provenance.source,isHeader?'bounded_header_brand_profile_probe':'bounded_footer_brand_profile_probe');assert.equal(info.provenance.sourceRunId,runId);assert.equal(info.provenance.sourceEntryUrl,entry);
   assert.equal(obs.scopeComplete,true);assert.equal(obs.signalState,'false');
  }else assert.ok(!['bounded_footer_brand_profile_probe','bounded_header_brand_profile_probe'].includes(info?.provenance?.source),kind);
  if(kind==='header_width'&&process.env.OPERATOR_HEADER_OUTPUT)fs.writeFileSync(process.env.OPERATOR_HEADER_OUTPUT,JSON.stringify({identityInfo:info,observation:obs},null,2));
 }

 // 同じ取得済み会社情報を、到達段数ではなく採用ページの完了で保持する。
 for(const source of ['footer','header']) for(const stage of ['root','hub','detail']) {
  const hub=company+'company/',finalUrl=stage==='root'?company:stage==='hub'?hub:detail;
  const cs=candidates.map(c=>({...c,source,sources:[source],profileCompanyName:source==='header'?'Fixture株式会社':null}));
  const plan=h.buildOperatorIdentityProbeSelectionPlan_(cs,'saas',2);
  const discovered={candidates:[],totalCandidates:0,sourceSummary:{},errors:[],operatorIdentityCandidates:cs,operatorIdentityAuditCandidates:cs,operatorIdentitySelectionPlan:plan};
  const calls=[],signals={},budget=h.createLightRequestBudget_(Date.now());
  await runtime.exports.runFixture(discovered,async(urls,opts)=>({pages:urls.map(url=>{
   calls.push(url);assert.ok(calls.length<=3);assert.equal(opts.lightBudget,budget);
   const name=url===finalUrl?'Ｆｉｘｔｕｒｅ株式会社':'Fixture株式会社';
   const body='<dl><dt>会社名</dt><dd>'+name+'</dd>'+(url===finalUrl?'<dt>所在地</dt><dd>東京都千代田区架空1-2-3</dd>':'')+'</dl>';
   const link=url===company&&stage!=='root'?'<a href="/company/">企業情報</a>':url===hub&&stage==='detail'?'<a href="/about/company-profile">会社概要</a>':'';
   return h.parseSubpageJsonLdLightHtml(url,url,200,'<main>'+body+link+'</main>','saas',opts);
  })}),signals,entry,{siteMode:'saas',maxObserve:5,lightBudget:budget,sourceRunId:runId,entryKey:entry});
  const info=signals.trustSignals.operatorIdentityInfo;
  assert.deepEqual(calls,stage==='root'?[company]:stage==='hub'?[company,hub]:[company,hub,detail]);
  assert.equal(info.hasOperatorInfo,false);assert.notEqual(info.conflict,true);
  assert.equal(info.provenance.source,'bounded_'+source+'_brand_profile_probe',source+'/'+stage);
  assert.equal(info.provenance.candidateSourceUrl,finalUrl);assert.equal(info.provenance.sourceRunId,runId);assert.equal(info.provenance.sourceEntryUrl,entry);
  assert.equal(signals.operatorIdentityObservationV1.scopeComplete,true);
  if(process.env.OPERATOR_BOUNDARY_OUTPUT_DIR)fs.writeFileSync(path.join(process.env.OPERATOR_BOUNDARY_OUTPUT_DIR,source+'-'+stage+'.json'),JSON.stringify(signals,null,2));
 }
 if(process.env.OPERATOR_CANON_EVIDENCE_DIR){
  const dir=process.env.OPERATOR_CANON_EVIDENCE_DIR,entry='https://canon.jp/biz/solution/bizsupport/bpo/lineup/company-helpdesk',root='https://corporate.jp.canon/';
  const links=JSON.parse(fs.readFileSync(path.join(dir,'entry-links.json')));
  // CSSで折り畳まれるナビの実表示条件も再現する。
  links.allLinks=links.allLinks.map(x=>x.navigationScope&&!x.footerScope?{...x,visible:false}:x);
  const cs=h.collectOfficialExternalOperatorProfileCandidates_(links,'https://canon.jp');
  const plan=h.buildOperatorIdentityProbeSelectionPlan_(cs,'saas',2);
  assert.equal(plan.selected.length,1);assert.equal(plan.selected[0].url,root);
  const discovered={candidates:[],totalCandidates:0,sourceSummary:{},errors:[],operatorIdentityCandidates:plan.selected,operatorIdentityAuditCandidates:cs,operatorIdentitySelectionPlan:plan};
  const calls=[],signals={};
  const docs=new Map([[root,fs.readFileSync(path.join(dir,'canon-corporate.html'),'utf8')],[root+'profile/about',fs.readFileSync(path.join(dir,'canon-profile.html'),'utf8')]]);
  await runtime.exports.runFixture(discovered,async(urls,opts)=>({pages:urls.map(url=>{assert.ok(docs.has(url),'unrecorded URL '+url);calls.push(url);return h.parseSubpageJsonLdLightHtml(url,url,200,docs.get(url),'saas',opts);})}),signals,entry,{siteMode:'saas',maxObserve:5,lightBudget:h.createLightRequestBudget_(Date.now()),sourceRunId:runId,entryKey:entry});
  assert.deepEqual(calls,[root,root+'profile/about']);
  assert.equal(signals.trustSignals.operatorIdentityInfo.companyName,'キヤノンマーケティングジャパン株式会社');
  assert.equal(signals.trustSignals.operatorIdentityInfo.address,'東京都港区港南2-16-6');
  assert.equal(signals.trustSignals.operatorIdentityInfo.hasOperatorInfo,false,'会社情報だけで正式関係を捏造しない');
  assert.equal(signals.trustSignals.operatorIdentityInfo.provenance.sourceRunId,runId);
  fs.writeFileSync(path.join(dir,'canon-operator-replay.json'),JSON.stringify(signals,null,2));
 }
 if(process.env.DMAIL_EVIDENCE_DIR){
  const dir=process.env.DMAIL_EVIDENCE_DIR, entry='https://dmail.denpo-west.ne.jp/p/P10000010P',root='https://www.ntt-west.co.jp/';
  const cs=JSON.parse(fs.readFileSync(path.join(dir,'dmail-dom-replay.json'))).candidates;
  const plan=h.buildOperatorIdentityProbeSelectionPlan_(cs,'ec',2);
  const discovered={candidates:[],totalCandidates:0,sourceSummary:{},errors:[],operatorIdentityCandidates:plan.selected,operatorIdentityAuditCandidates:cs,operatorIdentitySelectionPlan:plan};
  const docs=new Map([[root,'company-root.html'],[root+'corporate/','company-hub.html'],[root+'corporate/about/profile.html','company-profile.html']]);
  const calls=[],signals={};
  await runtime.exports.runFixture(discovered,async(urls,opts)=>({pages:urls.map(url=>{assert.ok(docs.has(url),'unexpected '+url);calls.push(url);assert.ok(calls.length<=3);return h.parseSubpageJsonLdLightHtml(url,url,200,fs.readFileSync(path.join(dir,docs.get(url)),'utf8'),'ec',opts);})}),signals,entry,{siteMode:'ec',maxObserve:5,lightBudget:h.createLightRequestBudget_(Date.now()),sourceRunId:runId,entryKey:entry});
  const info=signals.trustSignals.operatorIdentityInfo;
  fs.writeFileSync(path.join(dir,'dmail-operator-replay.json'),JSON.stringify({signals,calls},null,2));
  assert.deepEqual(calls,[...docs.keys()]);assert.equal(info.companyName,'NTT西日本株式会社');assert.equal(info.hasAddress,true);
  assert.equal(info.hasOperatorInfo,false);assert.equal(signals.operatorIdentityObservationV1.scopeComplete,true);
  assert.equal(info.provenance.sourceRunId,runId);assert.equal(info.provenance.sourceEntryUrl,entry);
  fs.writeFileSync(path.join(dir,'dmail-operator-replay.json'),JSON.stringify({signals,calls},null,2));
 }
 console.log('footer profile integration PASS');
})().catch(e=>{console.error(e);process.exitCode=1});
