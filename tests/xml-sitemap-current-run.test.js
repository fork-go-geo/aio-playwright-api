const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const hooks=require('../index.js').__lightBudgetTestHooks;
const source=fs.readFileSync(require.resolve('../index.js'),'utf8');
const context={URL,Date,setTimeout,clearTimeout,AbortController};vm.createContext(context);
vm.runInContext(source.slice(source.indexOf('const SITEMAP_DISCOVERY_PATHS ='),source.indexOf('function attachSitemapDiscoveryToGeoSignals_')),context);
Object.assign(context,{runLightSupplementalBudgetTask_:hooks.runLightSupplementalBudgetTask_,getLightSupplementalDiagnosticFlags_:hooks.getLightSupplementalDiagnosticFlags_,buildLightSitemapDiscoveryUnavailable_:hooks.buildLightSitemapDiscoveryUnavailable_,LIGHT_SITEMAP_DISCOVERY_MAX_MS:10000,LIGHT_RESPONSE_CLEANUP_RESERVE_MS:hooks.LIGHT_RESPONSE_CLEANUP_RESERVE_MS,LIGHT_POST_COVERAGE_MIN_BUDGET_MS:hooks.LIGHT_POST_COVERAGE_MIN_BUDGET_MS});
vm.runInContext(source.slice(source.indexOf('async function collectLightPostCoverageSupplementals_('),source.indexOf('// This trace is deliberately observational:')),context);
const clone=v=>JSON.parse(JSON.stringify(v));
const origin='https://fixture.example',entry=origin+'/service',run='6da0df07-61ce-4e59-8f32-2a82ba50f0cc';
const response=(status,text='')=>({ok:status===200,status,text});
const policy=()=>Object.assign(hooks.buildAiPolicyTrustSignalV1_(origin,{robots:response(200,'Sitemap: https://fixture.example/catalog.xml'),llmsTxt:response(404),llmsFullTxt:response(404)}),{sourceRunId:run,sourceEntryUrl:entry});
(async()=>{
 const partial=await context.discoverSitemapFromOrigin_(origin,async url=>({ok:false,status:url.endsWith('robots.txt')?404:null,errorMessage:'timeout'}),{timeoutMs:20});
 assert.equal(partial.exists,null,'取得失敗を未配置へ変換しない');assert.equal(partial.checked,false);assert.equal(partial.checkedUrls.length,5);assert.equal(partial.failures.length,5);assert.equal(partial.httpStatus,null);
 for(const status of [403,500]){const result=await context.discoverSitemapFromOrigin_(origin,async()=>response(status));assert.equal(result.exists,null);assert.equal(result.checked,false);}
 const mixed=await context.discoverSitemapFromOrigin_(origin,async url=>url.endsWith('sitemap_index.xml')?response(500):response(404));assert.equal(mixed.exists,null);assert.equal(mixed.httpStatus,null);assert.equal(mixed.responses.length,5);
 const nonXml=await context.discoverSitemapFromOrigin_(origin,async url=>url.endsWith('sitemap.xml')?response(200,'<html>not sitemap</html>'):response(404));assert.equal(nonXml.exists,false);assert.equal(nonXml.httpStatus,null);
 const boundary=await context.discoverSitemapFromOrigin_(origin,async()=>{await new Promise(resolve=>setTimeout(resolve,10));return response(404);},{robots:response(404),deadlineAt:Date.now()+5});assert.equal(boundary.exists,null,'途中404のdeadline到達で未取得候補を不在と扱わない');
 const missing=await context.discoverSitemapFromOrigin_(origin,async()=>response(404));assert.equal(missing.exists,false);assert.equal(missing.checked,true);
 context.buildAiPolicyTrustSignalV1_=hooks.buildAiPolicyTrustSignalV1_;
 for(const kind of ['valid','server','run','entry','auth','denied','html','redirect','invalid','missing','llms','foreign','empty']){
  const current=Object.assign(hooks.buildAiPolicyTrustSignalV1_(origin,{
   robots:kind==='server'?response(503):kind==='denied'?response(403):{errorMessage:'request_aborted'},
   llmsTxt:kind==='llms'?{errorMessage:'request_aborted'}:response(404),llmsFullTxt:response(410)
  }),{sourceRunId:run,sourceEntryUrl:entry});
  if(kind==='foreign')current.robots.sourceUrl='https://other.example/robots.txt';
  let calls=0;
  context.safePageRequestGetV1_=async(page,url)=>{
   if(!url.endsWith('/robots.txt'))return {ok:()=>false,status:()=>404};
   calls++;
   return {ok:()=>kind!=='missing',status:()=>kind==='missing'?404:200,url:()=>kind==='redirect'?origin+'/other':url,
    headers:()=>({'content-type':kind==='html'?'text/html':'text/plain; charset=utf-8'}),
    text:async()=>kind==='empty'?'':kind==='invalid'?'<html>error</html>':'User-agent: GPTBot\nAllow: /'};
  };
  await context.collectLightPostCoverageSupplementals_({},kind==='entry'?origin+'/other':entry,{
   aiPolicy:current,sourceRunId:kind==='run'?'other':run,executionAuth:kind==='auth'?{scope:'test'}:null});
  assert.equal(calls,1,kind);
  assert.equal(current.robotsRecovery==='sitemap_after_timeout',kind==='valid',kind);
  if(kind==='server'){assert.equal(current.robotsRecovery,'sitemap_after_server_error');assert.equal(current.robots.httpStatus,200);}
  if(kind==='valid'){
   assert.equal(current.robotsAiBotHints,true);
   assert.equal(current.observationComplete,true);
   assert.equal(current.llmsFullTxt.httpStatus,410);
  }
 }
 // 発見段階で確認した同一URLの公開XMLは、同じ診断中に再取得しない。
 const discovery={URL,hasSitemapPrefixEvidenceV1_:hooks.hasSitemapPrefixEvidenceV1_,
  parseDiscoverSitemapXml:()=>({urlLocs:[origin+'/a'],sitemapLocs:[]}),addDiscoverSubpageCandidate(){}};
 vm.runInNewContext(source.slice(source.indexOf('async function collectDiscoverSitemapCandidates('),source.indexOf('async function collectDiscoverLinksFromPage(')),discovery);
 for (const kind of ['complete','large','redirect','auth','foreign','html']) {
  const profileContext={};
  discovery.fetchDiscoverSubpageText=async url=>{
   if(kind==='large')return {ok:false,status:200,sitemapRootObserved:true,finalUrl:url};
   const loc=kind==='foreign'?'https://other.example':origin;
   const text=kind==='html'?'<html/>':'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+loc+'/a</loc></url></urlset>';
   return {...response(200,text),finalUrl:kind==='redirect'?origin+'/other':url};
  };
  await discovery.collectDiscoverSitemapCandidates(origin,new Map(),{},[],{profileContext,executionAuth:kind==='auth'?{}:null});
  const cache=profileContext.xmlMissing;
  assert.equal(!!cache,['complete','large'].includes(kind),kind);
  if(!cache)continue;
  let calls=0;
  context.safePageRequestGetV1_=async()=>{calls++;throw Error('unexpected repeated fetch');};
  const current=Object.assign(hooks.buildAiPolicyTrustSignalV1_(origin,{robots:response(200,'User-agent: *')}),{sourceRunId:run,sourceEntryUrl:entry});
  const observed=await context.collectLightPostCoverageSupplementals_({request:{get(){}}},entry,{aiPolicy:current,sourceRunId:run,xmlMissing:cache});
  assert.equal(calls,0);assert.equal(observed.sitemapDiscovery.exists,true);
  assert.equal(!!observed.sitemapDiscovery.responses[0].rootOnly,kind==='large');
 }
 const requests=[],auth={scope:'test'};let pageCalls=0;
 context.fetchDiscoverSubpageText=async(url,ms,a)=>{requests.push(url);assert(ms<=10000);assert.equal(a,auth);return response(200,'<urlset></urlset>');};
 context.safePageRequestGetV1_=async(page,url)=>{pageCalls++;const r=response(url.endsWith('robots.txt')?404:200,'<urlset></urlset>');return {ok:()=>r.ok,status:()=>r.status,headers:()=>({}),text:async()=>r.text};};
 let result=await context.collectLightPostCoverageSupplementals_({},entry,{aiPolicy:policy(),sourceRunId:run,executionAuth:auth});
 assert.equal(result.sitemapDiscovery.exists,true);assert.equal(result.sitemapDiscovery.discoveryMethod,'robots_txt');assert.deepEqual(requests,[origin+'/catalog.xml']);assert.equal(pageCalls,0,'同runのrobotsは再取得しない');
 for(const change of [{sourceRunId:'old-run'},{sourceEntryUrl:origin+'/other'},{sourceUrl:'https://other.example'}]){
  requests.length=0;pageCalls=0;result=await context.collectLightPostCoverageSupplementals_({},entry,{aiPolicy:Object.assign(policy(),change),sourceRunId:run,executionAuth:auth});assert.equal(requests.length,0,'identity不一致の根拠からstatic再利用しない');assert.equal(pageCalls,2);assert.equal(result.sitemapDiscovery.exists,true);
 }
 const bad=policy();bad.robots.httpStatus=403;bad.robots.status='access_denied';pageCalls=0;
 await context.collectLightPostCoverageSupplementals_({},entry,{aiPolicy:bad,sourceRunId:run});assert.equal(pageCalls,2);
 // 総10秒枠に収まる2秒のXML応答を、短い固定request timeoutで落とさない。
 const slowStart=Date.now();let requestedTimeout=0;
 context.fetchDiscoverSubpageText=async(url,ms)=>{
  if(!url.endsWith('/catalog.xml'))return response(404);
  requestedTimeout=ms;
  return new Promise(resolve=>{const success=setTimeout(()=>{clearTimeout(timeout);resolve(response(200,'<urlset></urlset>'));},2000);const timeout=setTimeout(()=>{clearTimeout(success);resolve({ok:false,status:null,error:'request_aborted'});},ms);});
 };
 result=await context.collectLightPostCoverageSupplementals_({},entry,{lightBudget:hooks.createLightRequestBudget_(Date.now()),aiPolicy:policy(),sourceRunId:run});
 assert.equal(result.sitemapDiscovery.exists,true,'2秒XMLは既存10秒予算内で採用');assert(requestedTimeout>=2000 && requestedTimeout<=10000);assert(Date.now()-slowStart<10000);
 // 旧PageRequestで認識できるcontent-typeは静的取得でも保持する。
 const longXml='<!--'+ 'x'.repeat(3000) +'--><urlset></urlset>';
 context.GEO_UNIFIED_OBSERVER_SITEMAP_UA_V1_='fixture';
 context.fetchPublicSiteTextV1_=async()=>({ok:true,status:200,url:origin+'/catalog.xml',headers:{get:()=> 'application/xml'},text:async()=>longXml});
 vm.runInContext(source.slice(source.indexOf('async function fetchDiscoverSubpageText('),source.indexOf('function parseDiscoverSitemapXml(')),context);
 result=await context.collectLightPostCoverageSupplementals_({},entry,{lightBudget:hooks.createLightRequestBudget_(Date.now()),aiPolicy:policy(),sourceRunId:run});
 assert.equal(result.sitemapDiscovery.exists,true,'2048文字を超える前置きXMLのcontent-typeを保持');
 // Canon型: 先頭宣言が待ち続けても同originの2件目を同じ総予算内で確認する。
 context.LIGHT_SITEMAP_DISCOVERY_MAX_MS=200;context.LIGHT_POST_COVERAGE_MIN_BUDGET_MS=1;
 const two=policy();two.robots.sitemapUrls=[origin+'/slow.xml',origin+'/index.xml','https://other.example/sitemap.xml'];
 let concurrent=0,maxConcurrent=0;const fetched=[];
 context.fetchDiscoverSubpageText=(url,ms)=>{fetched.push(url);concurrent++;maxConcurrent=Math.max(maxConcurrent,concurrent);return new Promise(resolve=>setTimeout(()=>{concurrent--;resolve(url.endsWith('/slow.xml')?{ok:false,status:null,error:'request_aborted'}:response(200,'<urlset></urlset>'));},url.endsWith('/slow.xml')?ms:10));};
 result=await context.collectLightPostCoverageSupplementals_({},entry,{lightBudget:hooks.createLightRequestBudget_(Date.now()),aiPolicy:two,sourceRunId:run});
 assert.equal(result.sitemapDiscovery.exists,true,'遅延先頭候補が2件目の観測を妨げない');assert.equal(result.sitemapDiscovery.url,origin+'/index.xml');assert.equal(maxConcurrent,2);assert(!fetched.some(url=>url.includes('other.example')));
 const completed=JSON.stringify(result.sitemapDiscovery);await new Promise(resolve=>setTimeout(resolve,210));assert.equal(JSON.stringify(result.sitemapDiscovery),completed,'成功後の遅延失敗は確定結果を変えない');
 const foreignOnly=policy();foreignOnly.robots.sitemapUrls=['https://other.example/sitemap.xml'];fetched.length=0;
 context.fetchDiscoverSubpageText=async(url)=>{fetched.push(url);return response(url.includes('other.example')?200:404,'<urlset></urlset>');};
 result=await context.collectLightPostCoverageSupplementals_({},entry,{lightBudget:hooks.createLightRequestBudget_(Date.now()),aiPolicy:foreignOnly,sourceRunId:run});assert.equal(result.sitemapDiscovery.exists,false);assert(!fetched.some(url=>url.includes('other.example')),'別origin宣言を対象サイトの陽性根拠へ流用しない');
 // 公開ページの標準候補。全件404だけを不在とし、403は未確認のままにする。
 const plain=policy();plain.robots.sitemapUrls=[];
 context.LIGHT_SITEMAP_DISCOVERY_MAX_MS=hooks.LIGHT_SITEMAP_DISCOVERY_MAX_MS;
 context.fetchDiscoverSubpageText=async url=>({...response(url===origin+'/catalog.xml'?503:404),retryable:true,finalUrl:url});
 const repeat=(await context.collectLightPostCoverageSupplementals_({},entry,{lightBudget:hooks.createLightRequestBudget_(Date.now()),aiPolicy:policy(),sourceRunId:run})).sitemapDiscovery;
 assert.equal(repeat.repeatFailures?.xml?.second,503);
 const failedPolicy=Object.assign(hooks.buildAiPolicyTrustSignalV1_(origin,{robots:{...response(503),directFailure:true},llmsTxt:response(404),llmsFullTxt:response(404)}),{sourceRunId:run,sourceEntryUrl:entry});
 context.safePageRequestGetV1_=async(page,url)=>({url:()=>url,status:()=>url.endsWith('/robots.txt')?503:404,ok:()=>false,headers:()=>({})});
 const denied=await context.collectLightPostCoverageSupplementals_({request:{get(){}}},entry,{lightBudget:hooks.createLightRequestBudget_(Date.now()),aiPolicy:failedPolicy,sourceRunId:run});
 assert.equal(denied.sitemapDiscovery.repeatFailures?.robots?.second,503);
 for(const [initial,retry,count,expected] of [[503,200,2,true],[503,404,2,false],[503,503,2,null],[403,200,1,null],[429,200,1,null],[502,'wait',1,null]]){
  let calls=0;
  context.safePageRequestGetV1_=async(page,url)=>{
   const status=url.endsWith('/sitemap.xml')?(++calls===1?initial:retry):404;
   return {url:()=>url,status:()=>status,ok:()=>status===200,headers:()=>retry==='wait'?{'retry-after':'60'}:{},text:async()=>'<urlset></urlset>'};
  };
  const trial=await context.collectLightPostCoverageSupplementals_({request:{get(){}}},entry,{lightBudget:hooks.createLightRequestBudget_(Date.now()),aiPolicy:plain,sourceRunId:run});
  assert.equal(trial.sitemapDiscovery.repeatFailures?.xml,undefined);assert.equal(calls,count);assert.equal(trial.sitemapDiscovery.exists,expected);
 }
 context.LIGHT_SITEMAP_DISCOVERY_MAX_MS=200;
 for(const status of [404,403]){
  const paths=[];
  context.safePageRequestGetV1_=async(page,url)=>{paths.push(url);return {ok:()=>false,status:()=>status,headers:()=>({})};};
  const page={request:{get(){}}};
  result=await context.collectLightPostCoverageSupplementals_(page,entry,{aiPolicy:plain,sourceRunId:run});
  assert.equal(new Set(paths).size,status===404?5:1);
  assert.equal(paths.length,status===404?5:1);
  assert.equal(result.sitemapDiscovery.exists,status===404?false:null);
  assert.equal(result.sitemapDiscovery.checked,status===404);
  const xmlMissing=new Map(paths.slice(0,3).map(url=>[url,response(404)]));
  paths.length=0;
  result=await context.collectLightPostCoverageSupplementals_(page,entry,{aiPolicy:plain,sourceRunId:run,xmlMissing});
  assert.equal(paths.length,status===404?2:1);
  assert.equal(result.sitemapDiscovery.responses.length,status===404?5:2);
  assert.equal(result.sitemapDiscovery.exists,status===404?false:null);
 }
 // 外側deadlineが切れても開始済みURL/robots根拠は保持し、遅延成功を採用しない。
 context.LIGHT_SITEMAP_DISCOVERY_MAX_MS=80;context.LIGHT_POST_COVERAGE_MIN_BUDGET_MS=1;
 let late;context.fetchDiscoverSubpageText=()=>new Promise(resolve=>{late=resolve;});
 const budget=hooks.createLightRequestBudget_(Date.now());
 result=await context.collectLightPostCoverageSupplementals_({},entry,{lightBudget:budget,aiPolicy:policy(),sourceRunId:run});
 assert.equal(result.sitemapFlags.timedOut,true);assert.equal(result.sitemapDiscovery.exists,null);assert.equal(result.sitemapDiscovery.checked,false);assert.deepEqual(clone(result.sitemapDiscovery.checkedUrls),[origin+'/catalog.xml']);assert.equal(result.sitemapDiscovery.robotsHttpStatus,200);
 late(response(200,'<urlset></urlset>'));await new Promise(resolve=>setTimeout(resolve,10));assert.equal(result.sitemapDiscovery.exists,null);
 const exhausted=hooks.createLightRequestBudget_(Date.now());exhausted.deadlineAt=Date.now()+100;let started=false;context.fetchDiscoverSubpageText=async()=>{started=true;return response(404);};
 result=await context.collectLightPostCoverageSupplementals_({},entry,{lightBudget:exhausted,aiPolicy:policy(),sourceRunId:run});assert.equal(started,false);assert.equal(result.sitemapFlags.skippedDueToBudget,true);
 console.log('XML sitemap: 同run再利用・別run/entry/origin拒否・全404・取得失敗・deadline根拠保持・遅延結果拒否 PASS');
})().catch(e=>{console.error(e);process.exitCode=1;});

{
 const verify=prefix=>hooks.hasSitemapPrefixEvidenceV1_(prefix,origin);
 const head='<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+origin+'/page</loc>';
 assert(verify(head));
 for(const invalid of [head.slice(0,-3),'<html>'+head,head.replace(origin,'https://other.invalid'),head.replace('urlset','sitemapindex'),head.replace('xmlns','badxmlns')])assert(!verify(invalid));
}
