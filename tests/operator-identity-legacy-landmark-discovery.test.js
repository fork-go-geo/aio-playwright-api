'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const {chromium}=require('playwright');
const filename=path.join(__dirname,'../legacy-discovery-fixture.js');
const runtime=new Module(filename,module);runtime.filename=filename;runtime.paths=Module._nodeModulePaths(path.dirname(filename));
runtime._compile(fs.readFileSync(process.env.OPERATOR_FIXTURE_SOURCE||path.join(__dirname,'../index.js'),'utf8')+`
module.exports.runLegacyCoverage=async function(discovered,fetchPages,signals,opts){
 discoverSubpageCandidatesLightData_=async()=>discovered;fetchSubpageHtmlLightUrls_=fetchPages;
 attachMediaFreshnessArticleDomSignalsLight_=async()=>{};attachNewsIndexFreshnessSignalsLight_=async()=>{};
 resolveContactDestinationLight_=async()=>null;attachOfficialListingExternalProfileObservationV1_=async()=>{};
 observeSubpageJsonLdLightUrls_=async()=>{throw Error('unexpected_browser_fallback');};
 fetchSubpagePlaywrightScopedLight=async()=>{throw Error('unexpected_browser_fetch');};
 return attachCoverageSignalsToGeoSignalsLight_(signals,opts.entryKey,opts);
};`,filename);
const h=runtime.exports.__lightBudgetTestHooks;
(async()=>{
 const observedLinks={};
 const browser=await chromium.launch({headless:true});const page=await browser.newPage();let markup='',requests=0;
 await page.route('**/*',route=>{requests++;return route.request().isNavigationRequest()?route.fulfill({status:200,contentType:'text/html',body:markup}):route.abort();});
 async function inspect(html,entry='https://www.epson.jp/') {markup=html;await page.goto(entry);const before=requests;const links=await h.collectDiscoverLinksFromPage(page);assert.equal(requests,before,'discovery adds no fetch');return links;}
 {
  const origin='https://brand.fixture.invalid',entryKey=origin+'/',sourceRunId='11111111-1111-4111-8111-111111111111';
  const target=origin+'/company',link='<a href="/company">会社概要</a>';
  const menu='<ul><li><button>製品</button></li><li><button>価格</button></li><li>'+link+'</li></ul>';
  const markup='<meta charset="utf-8"><title>製品｜架空</title><h1>製品｜株式会社架空</h1>'+menu+'<footer>'+link+'</footer>';
  const profile={sourceUrl:target,observed:true,scope:'company_profile_page',companyName:'株式会社 架空',address:'東京都千代田区千代田1-1'};
  async function check(html,patch={},data={},headings=['株式会社架空 会社情報']){
   const links=await inspect(html,entryKey);
   const map=new Map();
   h.addDiscoverSubpageCandidate(map,target,'htmlSitemap',origin,'',{});
   links.footerLinks.forEach(l=>h.addDiscoverSubpageCandidate(map,l,'footer',origin,'',{}));
   const candidate={...Array.from(map.values())[0],entryKey,sourceRunId,...patch};
   return h.buildObservedCompanyProfileRelationEvidenceV1_(candidate,{ok:true,h1Texts:headings},{...profile,...data},'saas',{entryKey,sourceRunId});
  }
  assert.ok(await check(markup));
  for(const invalid of [markup.replace(menu,''),markup.replace('<ul>','<ul hidden>'),markup.replace('製品｜架空','製品｜別社'),
    markup.replace('製品｜株式会社','販売店｜株式会社'),markup.replace('/company','/other'),markup.replace(menu,'<footer>'+menu+'</footer>')])
    assert.equal(await check(invalid),null);
  for(const patch of [{sources:['footer']},{sourceRunId:'other'},{entryKey:entryKey+'service/'}])assert.equal(await check(markup,patch),null);
  for(const patch of [{companyName:'株式会社別社'},{address:''},{conflict:true}])assert.equal(await check(markup,{},patch),null);
  assert.equal(await check(markup,{},{},['株式会社別社 会社情報']),null);
 }
 for(const name of ['root','products']) {
  const links=await inspect(fs.readFileSync(path.join(__dirname,'fixtures/operator-legacy-'+name+'-actual.html'),'utf8'),'https://www.epson.jp/'+(name==='root'?'':'products/'));
  const nav=links.navLinks.find(x=>x.href==='https://www.epson.jp/corporate/'),footer=links.footerLinks.find(x=>x.href==='https://www.epson.jp/corporate/');
  observedLinks[name]=links;assert.ok(nav,name+' nav company candidate');assert.ok(footer,name+' footer company candidate');
  assert.match(nav.text,/企業情報/);assert.equal(nav.navigationScope,true);assert.equal(nav.footerScope,false);
  assert.equal(footer.footerScope,true);assert.equal(footer.navigationScope,false);
  assert.equal(h.collectOfficialSameOriginOperatorProfileCandidates_(links,'https://www.epson.jp').length,0,'ordinary company label must not create explicit operator relation');
 }
 const link='<ul><li><a href="/corporate/">企業情報</a></li></ul>';
 const cases=[
  ['plain','<div>'+link+'</div>',false,false],
  ['late_marker','<main>'+('<span class="content">本文</span>'.repeat(2200))+'</main><div id="footer">'+link+'</div>',false,true],
  ['late_footer','<main>'+('<a href="/noise/">本文</a>'.repeat(650))+'</main><div id="footer">'+link+'</div>',false,true],
  ['named','<div id="header">'+link+'</div><div id="footer">'+link+'</div>',true,true],
  ['nested','<div id="header"><div class="globalnav">'+link+'</div></div><div id="footer"><div class="footer_broad">'+link+'</div></div>',true,true],
  ['hidden','<div hidden><div id="header">'+link+'</div><div id="footer">'+link+'</div></div>',false,false],
  ['body_example','<main><div id="header">'+link+'</div><div id="footer">'+link+'</div></main>',false,false],
  ['ambiguous','<div class="header">'+link+'</div><div class="header">'+link+'</div><div class="footer">'+link+'</div><div class="footer">'+link+'</div>',false,false],
  ['false_marker','<div id="notheader">'+link+'</div><div id="notfooter">'+link+'</div>',false,false],
  ['semantic','<header>'+link+'</header><footer>'+link+'</footer>',true,true],
  ['nested_nav_footer','<div id="footer"><nav>'+link+'</nav></div>',true,true],
  ['unrelated_company','<div id="footer"><a href="https://other.example/">別会社</a></div>',false,false]
 ];
 for(const [name,html,nav,footer] of cases){const links=await inspect(html);assert.equal(links.navLinks.length>0,nav,name);assert.equal(links.footerLinks.length>0,footer,name);
  assert.equal(h.collectOfficialSameOriginOperatorProfileCandidates_(links,'https://www.epson.jp').length,0,name+' must not fabricate relation');
  if(name==='nested_nav_footer'){assert.equal(links.navLinks[0].footerScope,true);assert.equal(links.footerLinks[0].navigationScope,true);}
  if(name==='unrelated_company')assert.equal(h.collectOfficialExternalOperatorProfileCandidates_(links,'https://www.epson.jp').length,0);
 }
 // Optional saved-document replay: real selection/parser/orchestrator, only
 // I/O replaced. Scope is the company path, not unavailable coverage pages.
 if(process.env.OPERATOR_LEGACY_EVIDENCE_DIR){
  const dir=process.env.OPERATOR_LEGACY_EVIDENCE_DIR,origin='https://www.epson.jp';
  for(const name of ['root','products']){
   const full=await inspect(fs.readFileSync(path.join(dir,name+'.html'),'utf8'),origin+(name==='root'?'/':'/products/'));
   const found={nav:full.navLinks.some(link=>link.href===origin+'/corporate/'),footer:full.footerLinks.some(link=>link.href===origin+'/corporate/')};
   assert.equal(found.nav,true,name+' full saved HTML nav');assert.equal(found.footer,true,name+' full saved HTML footer');
   fs.writeFileSync(path.join(dir,'legacy-'+name+'-full-dom.json'),JSON.stringify({entry:origin+(name==='root'?'/':'/products/'),found,navCount:full.navLinks.length,footerCount:full.footerLinks.length,limitations:['external scripts and CSS blocked; saved DOM only']},null,2));
   observedLinks[name]=full;
  }

  const documents=new Map([['https://www.epson.jp/corporate/',fs.readFileSync(path.join(dir,'corporate.html'),'utf8')],['https://www.epson.jp/corporate/about/profile.htm',fs.readFileSync(path.join(dir,'profile.html'),'utf8')]]);
  for(const [name,siteMode,run] of [['root','corporate','920ca47b-47d7-47dc-9e62-80987e0b5457'],['products','saas','121b12e8-5767-4244-a9d5-b43a320dd82c']]){
   const entry=origin+(name==='root'?'/':'/products/'),map=new Map(),sources={};
   for(const [source,label,url] of [['htmlSitemap','企業情報',origin+'/corporate/'],['htmlSitemap','会社概要・関連会社',origin+'/corporate/about/profile.htm']])h.addDiscoverSubpageCandidate(map,{href:url,text:label},source,origin,'saved sitemap candidate',sources);
   for(const source of ['nav','footer'])for(const link of observedLinks[name][source==='nav'?'navLinks':'footerLinks'])if(documents.has(link.href))h.addDiscoverSubpageCandidate(map,link,source,origin,'saved rendered landmark',sources);
   const candidates=Array.from(map.values());h.applyCompanyProfileHubCorroboration_(candidates);
   const plan=h.buildOperatorIdentityProbeSelectionPlan_(candidates,siteMode,2),signals={},calls=[];
   const discovered={candidates,totalCandidates:candidates.length,sourceSummary:sources,errors:[],operatorIdentityAuditCandidates:candidates,operatorIdentityCandidates:plan.selected,operatorIdentitySelectionPlan:plan};
   const fetchPages=async(urls,opts)=>({pages:urls.map(url=>{assert.ok(documents.has(url),'no unrecorded URL fetch '+url);calls.push({url,formal:opts.operatorIdentitySourceType==='company_profile'});return h.parseSubpageJsonLdLightHtml(url,url,200,documents.get(url),siteMode,opts);})});
   await runtime.exports.runLegacyCoverage(discovered,fetchPages,signals,{entryKey:entry,sourceRunId:run,siteMode,maxObserve:5,lightBudget:h.createLightRequestBudget_(Date.now())});
   const identity=signals.trustSignals&&signals.trustSignals.operatorIdentityInfo;
   const observation=signals.operatorIdentityObservationV1;
   assert.equal(observation.signalState,'false',name+' profile fields do not prove operator relation');
   assert.equal(observation.inputObserved,true);assert.equal(observation.scopeComplete,true);assert.equal(observation.observationLimited,false);
   assert.equal(identity.companyName,'エプソンジャパン株式会社');assert.equal(identity.hasOperatorInfo,false);
   assert.ok(calls.filter(call=>call.formal).length<=3,'formal probe budget unchanged');

   const output={entry,run,siteMode,signals,calls};fs.writeFileSync(path.join(dir,'legacy-'+name+'-producer.json'),JSON.stringify(output,null,2));
   console.log(JSON.stringify({replay:name,state:signals.operatorIdentityObservationV1,identity,calls}));
  }
 }
 await browser.close();console.log(JSON.stringify({pass:true,cases:cases.length+2,fetchesAdded:0}));
})().catch(e=>{console.error(e);process.exit(1);});
