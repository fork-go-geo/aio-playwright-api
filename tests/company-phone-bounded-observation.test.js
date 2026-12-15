const assert = require('node:assert/strict');
const h = require('../index.js').__lightBudgetTestHooks;
const run = 'fc890a04-96d8-42ed-95ef-72cd7acda87d', origin='https://fixture.invalid', entry=origin+'/brand/';
const html='<html><title>会社のご案内</title><body><h1>会社情報</h1><p>'+('事業をご紹介します。'.repeat(40))+'</p></body></html>';
const scan=h.extractContactSignalsFromHtml_(html,entry);
assert.equal(scan.observationComplete,true);assert.equal(scan.hasPhone,false);
for(const body of ['<body>読み込み中</body>','<title>Just a moment</title><body>Checking your browser Cloudflare</body>',html.replace('</body>','<iframe src="/content"></iframe></body>'),html.replace('</body>','<p>TEL 03-1234-5678</p></body>'),html.replace('</body>','<p>電話 ０３－１２３４－５６７８</p></body>'),html.replace('</body>','<p>Phone +441234567890</p></body>')]) {
 const r=h.extractContactSignalsFromHtml_(body,entry);assert(r.hasPhone===true||r.observationComplete===false,'抽出漏れや不完全本文から陰性を作らない');
}
assert.equal(h.extractContactSignalsFromHtml_(html.replace('</body>','<noscript><iframe src="https://tracker.invalid/"></iframe></noscript></body>'),entry).observationComplete,true);
const urls=['/contact/','/contact_us/','/contact-us/','/inquiry/','/otoiawase/'].map(p=>origin+p);
const pages=urls.map(url=>({url,finalUrl:url,status:404,ok:false,error:'HTTP 404',errorStage:'fetch'}));
const dest=h.evaluateContactDestinationPages_(origin,pages,'standard_path_probe',urls,{sourceRunId:run,entryKey:entry});
assert.equal(dest.hasContactDestination,false);assert.equal(dest.evidence.successfulChecks,0);assert.equal(dest.evidence.completedChecks,5);
const profile={observationComplete:true,conflict:false,hasTelephone:false,sourceUrl:origin+'/company/',identityEvidenceV1:{explicit:true,currentRun:true},telephoneObservationV1:{complete:true,hasPhone:false,sourceUrl:origin+'/company/'}};
const scope={sourceRunId:run,entryKey:entry,entry:{sourceRunId:run,url:entry,complete:true,hasPhone:false},profile:{sourceRunId:run,entryKey:entry,record:profile},navigation:{inputObserved:true,observationLimited:false,kinds:{contact:{classificationComplete:true,matchedCount:0}}},destination:dest,positivePhone:false,structuredPhoneAbsent:true};
assert.equal(h.pickBestContactSignals_([],scope).hasPhone,false);
const mutate=[s=>s.entry.complete=false,s=>s.entry.sourceRunId='old-run',s=>s.entry.url=origin+'/other/',s=>s.profile.sourceRunId='old-run',s=>s.profile.entryKey=origin+'/other/',s=>s.profile.record.telephoneObservationV1.complete=false,s=>s.profile.record.hasTelephone=true,s=>s.profile.record.conflict=true,s=>s.profile.record.provenance={sourceRunId:'old-run'},s=>s.profile.record.identityEvidenceV1.sourceRunId='old-run',s=>s.profile.record.runId='old-run',s=>s.profile.record.provenance={entryKey:origin+'/other/'},s=>{s.profile.record.sourceUrl='http://fixture.invalid/company/';s.profile.record.telephoneObservationV1.sourceUrl=s.profile.record.sourceUrl;},s=>{s.profile.record.sourceUrl='https://fixture.invalid:444/company/';s.profile.record.telephoneObservationV1.sourceUrl=s.profile.record.sourceUrl;},s=>s.profile.record.identityEvidenceV1.currentRun=false,s=>s.positivePhone=true,s=>s.structuredPhoneAbsent=false,s=>s.navigation.observationLimited=true,s=>s.navigation.kinds.contact.matchedCount=1,s=>s.destination.evidence.probeAuditV1.sourceRunId='old-run',s=>s.destination.evidence.probeAuditV1.attempts.pop(),s=>s.destination.evidence.probeAuditV1.attempts[0].finalUrl.host='other.invalid'];
for(const change of mutate){const s=JSON.parse(JSON.stringify(scope));change(s);assert.equal(h.pickBestContactSignals_([],s),null);}
for(const [status,error,errorStage] of [[403,'HTTP 403','fetch'],[500,'HTTP 500','fetch'],[null,'AbortError','timeout']]){const ps=JSON.parse(JSON.stringify(pages));Object.assign(ps[0],{status,error,errorStage});const d=h.evaluateContactDestinationPages_(origin,ps,'standard_path_probe',urls,{sourceRunId:run,entryKey:entry});assert.equal(d.hasContactDestination,null);}
const challenge=pages.map((p,i)=>i? p:{...p,ok:true,status:200,error:null,title:'Just a moment',sampledText:'Checking your browser Cloudflare'});assert.equal(h.evaluateContactDestinationPages_(origin,challenge,'standard_path_probe',urls).hasContactDestination,null);
const duplicate=pages.slice();duplicate.push({...pages[0],ok:true,status:200,title:'会社の案内',sampledText:'企業概要'});assert.equal(h.evaluateContactDestinationPages_(origin,duplicate,'standard_path_probe',urls).hasContactDestination,null);
const gone=pages.map(p=>({...p,status:410,error:'HTTP 410'}));assert.equal(h.evaluateContactDestinationPages_(origin,gone,'standard_path_probe',urls).hasContactDestination,false);
assert.equal(h.pickBestContactSignals_([{contactSignals:{hasPhone:true,telephone:'03-1234-5678'}}],scope).hasPhone,true,'既存正電話を優先');
if(process.env.PHONE_EVIDENCE_ROOT){const fs=require('node:fs'),r=process.env.PHONE_EVIDENCE_ROOT;for(const file of ['entry.html','company-overview.html']){const x=h.extractContactSignalsFromHtml_(fs.readFileSync(r+'/'+file,'utf8'),entry);assert.equal(x.hasPhone,false);assert.equal(x.observationComplete,true);}}
if(process.env.PHONE_EVIDENCE_ROOT){
 const fs=require('node:fs');const source='https://www.nttexc.co.jp/careers/newgrad/company/overview.html';
 const page=h.parseSubpageJsonLdLightHtml(source,source,200,fs.readFileSync(process.env.PHONE_EVIDENCE_ROOT+'/company-overview.html','utf8'),'corporate',{operatorIdentitySourceType:'company_profile'});
 const compact=h.compactSubpageJsonLdObservation_(page);
 assert.equal(compact.operatorIdentityInfo.telephoneObservationV1.complete,true);
 const formal=h.normalizeOperatorIdentityInfo_(compact.operatorIdentityInfo,'company_profile',{relationEvidence:{explicit:true,currentRun:true}});
 assert.equal(formal.telephoneObservationV1.complete,true);assert.equal(formal.telephoneObservationV1.hasPhone,false);
}
console.log('company phone bounded observation: PASS');

// 会社関係の有無と独立した、現entry本文・構造化情報の完了範囲。
const entryScope=JSON.parse(JSON.stringify(scope));
entryScope.profile=null;
entryScope.observationScope='current_html_plus_structured_organization_signals';
Object.assign(entryScope.entry,{scope:entryScope.observationScope,addressAbsent:true});
entryScope.structuredIdentity={sourceRunId:run,entryKey:entry};
entryScope.structuredAddressAbsent=true;entryScope.positiveAddress=false;
const scoped=h.pickBestContactSignals_([],entryScope);
assert.equal(scoped.hasPhone,false);assert.equal(scoped.hasAddress,false);assert.equal(scoped.scope,entryScope.observationScope);
for(const change of [s=>s.structuredIdentity.sourceRunId='old',s=>s.structuredIdentity.entryKey=origin+'/other/',s=>s.navigation.sourceRunId='old',s=>s.entry.complete=false,s=>s.entry.sourceRunId='old',s=>s.entry.url=origin+'/other/',s=>s.entry.scope='other',s=>s.entry.addressAbsent=false,s=>s.positiveAddress=true,s=>s.positivePhone=true,s=>s.structuredAddressAbsent=false,s=>s.structuredPhoneAbsent=false,s=>s.navigation.kinds.contact.matchedCount=1,s=>s.destination.evidence.probeAuditV1.sourceRunId='old',s=>s.destination.evidence.probeAuditV1.attempts[0].status=500,s=>s.destination.evidence.probeAuditV1.attempts[0].errorStage='timeout',s=>s.destination.evidence.probeAuditV1.attempts[0].finalUrl.path='/other']){
 const s=JSON.parse(JSON.stringify(entryScope));change(s);assert.equal(h.pickBestContactSignals_([],s),null);
}
const legacyVideo=JSON.parse(JSON.stringify(scope));
Object.assign(legacyVideo.entry,{scope:entryScope.observationScope,addressAbsent:false,legacyComplete:false});
assert.equal(h.pickBestContactSignals_([],legacyVideo),null,'動画除外後の完了状態を旧会社profile分岐へ流用しない');
legacyVideo.entry.legacyComplete=true;
assert.equal(h.pickBestContactSignals_([],legacyVideo).hasPhone,false,'旧HTML完了時だけ既存profile負観測を維持');
const slashed=JSON.parse(JSON.stringify(entryScope));slashed.destination.evidence.probeAuditV1.attempts.forEach(x=>x.finalUrl.path=x.finalUrl.path.replace(/\/$/,''));
assert.equal(h.pickBestContactSignals_([],slashed).hasPhone,false,'同一entry正規化を404の末尾slashにも再利用');
const entryScan=body=>h.extractContactSignalsFromHtml_(html.replace('</body>',body+'</body>'),entry,200,{currentEntryScope:true});
assert.equal(entryScan('<iframe src="https://www.youtube.com/embed/abc123"></iframe>').observationComplete,true);
assert.equal(entryScan('<iframe src="https://player.vimeo.com/video/123"></iframe>').observationComplete,true);
for(const embed of ['<iframe src="/content"></iframe>','<iframe src="https://www.youtube.com.evil.invalid/embed/abc"></iframe>','<iframe src="https://www.youtube.com/embed/abc" srcdoc="住所"></iframe>','<iframe src="https://www.youtube.com/contact"></iframe>','<template shadowrootmode="open"><p>内容</p></template>'])assert.equal(entryScan(embed).observationComplete,false);
assert.equal(entryScan('<p>東京都新宿区西新宿1-1</p>').addressAbsent,false);
assert.equal(entryScan('<p>所在地はこちらをご確認ください</p>').addressAbsent,false);
assert.equal(entryScan('<p>ＡＤＤＲＥＳＳ: 100 Example Street</p>').addressAbsent,false);
assert.equal(entryScan('<svg><text>東京都新宿区西新宿1-1</text></svg>').addressAbsent,false);
assert.equal(entryScan('<svg><text>ＴＥＬ 03-1234-5678</text></svg>').observationComplete,false);
assert.equal(entryScan('<p>ＰＨＯＮＥ: +1234567890</p>').observationComplete,false);
assert.equal(entryScan('<a href="tel:03-1234-5678">お問い合わせ</a>').hasPhone,true);
assert.equal(h.pickBestContactSignals_([{contactSignals:{hasPhone:true,telephone:'03-1234-5678'}}],entryScope).hasPhone,true);
if(process.env.SOMPO_ENTRY_HTML){
 const fs=require('node:fs'),source=fs.readFileSync(process.env.SOMPO_ENTRY_HTML,'utf8');
 assert.equal(h.extractContactSignalsFromHtml_(source,'https://sports.sompo-hd.com/').observationComplete,false,'既存profile側のiframe条件は維持');
 const scan=h.extractContactSignalsFromHtml_(source,'https://sports.sompo-hd.com/',200,{currentEntryScope:true});
 assert.equal(scan.observationComplete,true);assert.equal(scan.hasPhone,false);assert.equal(scan.addressAbsent,true);
}
if(process.env.CONTACT_SCOPE_OUTPUT) require('node:fs').writeFileSync(process.env.CONTACT_SCOPE_OUTPUT,JSON.stringify({evidenceType:'offline_fixture_current_entry_scope',sourceRunId:run,entryUrl:entry,geoSignalsV1:{trustSignals:{hasPhone:scoped.hasPhone,hasTelephone:false,telephone:null,telephoneObserved:true,telephoneSource:scoped.source,hasAddress:scoped.hasAddress,addressObserved:true,addressSource:scoped.source,contactSignals:scoped}}},null,2));
console.log('current entry contact observation: PASS');

// 拒否条件を重複判定せず、その分岐の分類だけを監査情報へ保持する。
for (const [change,reason] of [
 [s=>{},'current_entry_scope_complete'],
 [s=>s.entry.complete=false,'entry_or_phone_scope_incomplete'],
 [s=>s.navigation.kinds.contact.matchedCount=1,'navigation_scope_incomplete'],
 [s=>s.destination.evidence.probeAuditV1.attempts[0].status=500,'contact_probe_scope_incomplete'],
 [s=>s.structuredAddressAbsent=false,'profile_scope_incomplete']
]) {const s=JSON.parse(JSON.stringify(entryScope));s.observationAudit={};change(s);h.pickBestContactSignals_([],s);assert.equal(s.observationAudit.pickerReason,reason);assert.equal(/telephone|住所|東京都|https:/.test(JSON.stringify(s.observationAudit)),false);}
assert.equal(entryScan('<iframe src="/body"></iframe>').unclassifiedFrameCount,1);
assert.equal(entryScan('<iframe src="https://www.youtube.com/embed/abc"></iframe>').unclassifiedFrameCount,0);
console.log('contact observation failure audit: PASS');

// 実際のentry DOM評価関数を、ネットワークを遮断したブラウザで反証する。
if(process.env.CONTACT_DOM_BROWSER === '1') (async()=>{
 const fs=require('node:fs'),{chromium}=require('playwright');
 const source=fs.readFileSync(require.resolve('../index.js'),'utf8');
 const start=source.indexOf('const entryDom = await opts.page.evaluate(() => {',source.indexOf('const contactObservationAudit ='));
 const end=source.indexOf('\n        });',start);
 const readDom=eval('('+source.slice(start+'const entryDom = await opts.page.evaluate('.length,end)+'\n})');
 const browser=await chromium.launch({headless:true});
 try {
 const page=await browser.newPage();await page.route('**/*',route=>route.abort());
 const body='<main><h1>サイト案内</h1><p>'+('サービスをご案内します。'.repeat(40))+'</p></main>';
 await page.setContent('<html><title>案内</title><body>'+body+'</body></html>');
 await page.evaluate(()=>{
  const host=document.createElement('fixture-notification');const root=host.attachShadow({mode:'open'});
  root.innerHTML='<div id="message" style="position:absolute;width:1px;height:1px;overflow:hidden" role="alert" aria-live="assertive"></div>';document.body.append(host);
  const f=document.createElement('iframe');f.src='https://widget.invalid/sync';f.style.display='none';document.body.append(f);
 });
 await page.waitForLoadState('load');let d=await page.evaluate(readDom);
 assert.equal(d.complete,true);assert.equal(d.emptyAnnouncementCount,1);assert.equal(d.nonRenderedFrameCount,1);assert.equal(d.legacyComplete,false);
 assert.equal(h.extractContactSignalsFromHtml_(d.observationHtml,entry,200,{currentEntryScope:true}).observationComplete,true);
 assert.equal(h.extractContactSignalsFromHtml_(d.html,entry).observationComplete,false);
 for(const fixture of ['pseudo','background','img','slot','canvas']){
  await page.evaluate(kind=>{
   const host=document.querySelector('fixture-notification');
   if(kind==='pseudo'){const style=document.createElement('style');style.id='host-audit';style.textContent='fixture-notification::before{content:"電話 03-1234-5678"}';document.head.append(style);}
   else if(kind==='background')host.style.backgroundImage='url("data:image/svg+xml,<svg/>")';
   else host.append(document.createElement(kind));
  },fixture);
  assert.equal((await page.evaluate(readDom)).complete,false,'通知host側の意味情報を除外しない: '+fixture);
  await page.evaluate(()=>{const host=document.querySelector('fixture-notification');host.replaceChildren();host.removeAttribute('style');document.querySelector('#host-audit')?.remove();});
 }
 assert.equal((await page.evaluate(readDom)).complete,true,'空通知正常系を維持');
 for(const state of ['interactive','complete','loading']) {
  await page.evaluate(state=>Object.defineProperty(document,'readyState',{configurable:true,get:()=>state}),state);
  const fact=await page.evaluate(readDom);
  const scan=h.extractContactSignalsFromHtml_(fact.observationHtml,entry,200,{currentEntryScope:true});
  assert.equal(h.isCoverageObservationV2StableDocumentState_(fact.readyState) && fact.complete && scan.observationComplete,state!=='loading');
  assert.equal(fact.legacyComplete,false,'通知hostのある旧scopeは緩和しない');
 }
 await page.evaluate(()=>delete document.readyState);
 assert.match(source,/const entryScopeComplete = isCoverageObservationV2StableDocumentState_\(entryDom.readyState\) && entryDom.complete && \(!lightBudget \|\| getLightBudgetRemainingMs_\(lightBudget, LIGHT_CORE_RESERVE_MS\) > 0\)/);
 assert.match(source,/complete: entryScopeComplete && scanned.observationComplete/);
 assert.match(source,/addressComplete: entryScopeComplete && scanned.addressObservationComplete/);

 await page.setContent('<html><head><style>.hidden-address{display:none}</style></head><body>'+body+'<footer><address class="hidden-address">〒100-0001 東京都千代田区千代田1-1</address></footer></body></html>');
 let hiddenAddress=await page.evaluate(readDom);
 assert.equal(h.extractContactSignalsFromHtml_(hiddenAddress.observationHtml,entry,200,{currentEntryScope:true}).address,'','CSS非表示住所は陽性にしない');
 await page.evaluate(()=>document.querySelector('address').className='');
 assert.match(h.extractContactSignalsFromHtml_((await page.evaluate(readDom)).observationHtml,entry,200,{currentEntryScope:true}).address,/東京都千代田区/);
 // 実機の「除外済みframe 1件＋未分類frame 1件」を再現。既知の住所と不存在の完了は分離する。
 await page.setContent('<html><title>案内</title><body>'+body+'<footer><address>〒100-0001 東京都千代田区千代田1-1</address></footer><iframe src="about:blank" style="display:none"></iframe><iframe src="about:blank"></iframe></body></html>');
 d=await page.evaluate(readDom);
 const framedAddress=h.extractContactSignalsFromHtml_(d.observationHtml,entry,200,{currentEntryScope:true});
 assert.equal(d.nonRenderedFrameCount,1);assert.equal(framedAddress.unclassifiedFrameCount,1);
 assert.equal(framedAddress.observationComplete,false);assert.equal(framedAddress.addressAbsent,false);
 assert.equal(framedAddress.addressObservationComplete,true,'未分類frameがあっても可視footerの既知住所を失わない');
 await page.evaluate(()=>document.querySelector('footer').remove());
 const framedAbsent=h.extractContactSignalsFromHtml_((await page.evaluate(readDom)).observationHtml,entry,200,{currentEntryScope:true});
 assert.equal(framedAbsent.addressObservationComplete,false,'同じframe条件で住所不在の完了を作らない');
 await page.setContent('<html><title>案内</title><body>'+body+'<fixture-notification></fixture-notification></body></html>');
 await page.evaluate(()=>document.querySelector('fixture-notification').attachShadow({mode:'open'}));
 for(const content of ['<div role="alert" aria-live="assertive">電話 03-1234-5678</div>','<div role="alert" aria-live="assertive"><img src="data:,"/></div>','<slot></slot>','<canvas></canvas>','<div> </div>']){
  await page.evaluate(content=>document.querySelector('fixture-notification').shadowRoot.innerHTML=content,content);
  assert.equal((await page.evaluate(readDom)).complete,false);
 }
 await page.setContent('<html><title>案内</title><body>'+body+'<iframe srcdoc="本文" style="display:none"></iframe></body></html>');
 d=await page.evaluate(readDom);assert.equal(d.nonRenderedFrameCount,0);assert.equal(h.extractContactSignalsFromHtml_(d.observationHtml,entry,200,{currentEntryScope:true}).observationComplete,false);
 await page.setContent('<html><title>案内</title><body>'+body+'<iframe src="about:blank"></iframe></body></html>');
 d=await page.evaluate(readDom);assert.equal(d.nonRenderedFrameCount,0);
 await page.setContent('<html><title>本文shell</title><body><iframe style="display:none" src="about:blank"></iframe></body></html>');
 assert.equal((await page.evaluate(readDom)).nonRenderedFrameCount,0);
 const legacy=body.replace('<main>','<div id="contents">').replace('</main>','</div>');
 const pixel='<iframe src="https://metrics.example.org/sync" width="0" height="0" aria-hidden="true" style="border:none;position:absolute;left:-999px;top:-999px"></iframe>';
 const hiddenFrame='<iframe src="https://metrics.example.org/pixel" style="display:none"></iframe>';
 await page.setContent(legacy);
 for (const markup of [hiddenFrame,pixel]) {
   await page.evaluate(html=>document.body.insertAdjacentHTML('beforeend',html),markup);
   d=await page.evaluate(readDom);
   assert.equal(d.observationHtml.includes('<iframe'),false);
   assert.equal(d.html.includes('<iframe'),true);
   assert.equal(d.legacyFramesComplete,false);
 }
 for(const markup of [pixel.replace('true','false'),hiddenFrame.replace('src=', 'srcdoc="本文" src='),hiddenFrame.replace('display:none','display:block'),'<section>'+hiddenFrame+'</section>',hiddenFrame.replace('https://metrics.example.org/pixel','about:blank')]){
   await page.setContent(legacy+markup);
   assert.equal((await page.evaluate(readDom)).nonRenderedFrameCount,0);
 }
 await page.setContent('<h1>本文枠</h1>'+hiddenFrame);
 assert.equal((await page.evaluate(readDom)).nonRenderedFrameCount,0);
 const nested=legacy.replace('<h1>サイト案内</h1>','<h2>サイト案内</h2><h3>製品一覧</h3>');
 await page.setContent(nested+hiddenFrame+pixel);
 d=await page.evaluate(readDom);
 assert.equal(d.nonRenderedFrameCount,2);
 assert.equal(d.observationHtml.includes('<h1'),false);
 for(const partial of [nested.replace('<h3>','<h3 hidden>'),nested.replace('id="contents"','id="footer"'),nested.replace('<h2>','<h2 hidden>')]){
   await page.setContent(partial+pixel);
   assert.equal((await page.evaluate(readDom)).nonRenderedFrameCount,0);
 }
 console.log('current entry non-content DOM boundary: PASS');
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

// 取得済み連絡先本文の完了根拠をcompactで失わない。完了と「電話あり」は別の値。
const contactPage=h.parseSubpageJsonLdLightHtml(origin+'/contact/',origin+'/contact/',200,html,'corporate');
assert.equal(contactPage.contactSignals.hasPhone,false);
assert.equal(contactPage.contactSignals.observationComplete,true);
assert.equal(h.compactSubpageJsonLdObservation_(contactPage).contactSignals.observationComplete,true,'電話なしの完了根拠も保持');
for (const patch of [
 {ok:false},
 {contactSignals:{hasPhone:false,telephone:null,observationComplete:false}},
 {contactSignals:{hasPhone:false,telephone:null}}
]) assert.equal(h.compactSubpageJsonLdObservation_({...contactPage,...patch}).contactSignals.observationComplete,false,'未取得・未完了・旧形式は完了にしない');
const contactPhonePage=h.parseSubpageJsonLdLightHtml(origin+'/contact/',origin+'/contact/',200,html.replace('</body>','<a href="tel:03-1234-5678">電話</a></body>'),'corporate');
const contactPhoneCompact=h.compactSubpageJsonLdObservation_(contactPhonePage);
assert.equal(contactPhoneCompact.contactSignals.observationComplete,true);
assert.equal(contactPhoneCompact.contactSignals.hasPhone,true);
assert.equal(contactPhoneCompact.contactSignals.telephone,'03-1234-5678');
assert.equal(h.pickBestContactSignals_([h.compactSubpageJsonLdObservation_(contactPage)],{}),null,'本文一件の陰性だけで全体を完了にしない');
console.log('contact compact completion preservation: PASS');

// フォームの有無と電話確認は別。本文の明示的問い合わせ候補だけを既存取得結果で閉じる。
const contactEntryHtml=html.replace('</body>','<a href="/contact/">お問い合わせ</a><a href="/contact/#form">お問い合わせ</a><a href="/concerned_supporter/">当事者・支援者の方</a><a href="/consultation/">相談先を探す</a></body>');
const contactEntryScan=h.extractContactSignalsFromHtml_(contactEntryHtml,entry,200,{currentEntryScope:true});
assert.deepEqual(contactEntryScan.contactCandidates.urls,[origin+'/contact']);
assert.equal(contactEntryScan.contactCandidates.complete,true);
function explicitScope(){const s=JSON.parse(JSON.stringify(entryScope));s.entry.contactCandidates=JSON.parse(JSON.stringify(contactEntryScan.contactCandidates));s.navigation.kinds.contact.matchedCount=13;s.destination={hasContactDestination:true};s.pagesIdentity={sourceRunId:run,entryKey:entry};return s;}
const scannedPage={url:origin+'/contact/',finalUrl:origin+'/contact/',status:200,ok:true,contactSignals:{hasPhone:false,telephone:null,observationComplete:true}};
const completed=h.pickBestContactSignals_([scannedPage],explicitScope());
assert.equal(completed.hasPhone,false);assert.equal(completed.observationComplete,true);assert.equal(completed.scope,'entry_explicit_contact_pages');
for(const change of [s=>s.entry.complete=false,s=>s.entry.sourceRunId='old',s=>s.entry.url=origin+'/other/',s=>s.pagesIdentity.sourceRunId='old',s=>s.pagesIdentity.entryKey=origin+'/other/',s=>s.entry.contactCandidates.complete=false,s=>s.entry.contactCandidates.urls=[],s=>s.positivePhone=true,s=>s.structuredPhoneAbsent=false]){const s=explicitScope();change(s);assert.equal(h.pickBestContactSignals_([scannedPage],s),null);}
for(const patch of [{ok:false,status:500},{status:403},{finalUrl:origin+'/different/'},{finalUrl:'https://other.invalid/contact/'},{url:origin+'/contact/?x=1'},{sourceRunId:'old'},{entryKey:origin+'/other/'},{contactSignals:{hasPhone:false,observationComplete:false}}])assert.equal(h.pickBestContactSignals_([{...scannedPage,...patch}],explicitScope()),null);
assert.equal(h.pickBestContactSignals_([],explicitScope()),null);
assert.equal(h.pickBestContactSignals_([scannedPage,scannedPage],explicitScope()),null,'曖昧な重複観測を採用しない');
for(const href of ['https://external.invalid/contact/','/contact/?form=a','javascript:void(0)']){
 const scan=h.extractContactSignalsFromHtml_(html.replace('</body>',`<a href="${href}">お問い合わせ</a></body>`),entry,200,{currentEntryScope:true});assert.equal(scan.contactCandidates.complete,false,href);
}
const noAddressEvidence=explicitScope();noAddressEvidence.structuredAddressAbsent=false;noAddressEvidence.positiveAddress=true;
assert.equal(h.pickBestContactSignals_([scannedPage],noAddressEvidence).hasAddress,undefined,'電話完了から住所陰性を作らない');
assert.equal(h.pickBestContactSignals_([{...scannedPage,contactSignals:{hasPhone:true,telephone:'03-1234-5678',observationComplete:true}}],explicitScope()).hasPhone,true,'既存陽性を維持');
console.log('explicit contact phone closure: PASS');

const entryPositive=explicitScope();entryPositive.entry.hasPhone=true;entryPositive.entry.telephone='03-1234-5678';entryPositive.entry.contactCandidates.complete=false;
assert.equal(h.pickBestContactSignals_([],entryPositive).hasPhone,true,'同entry/runの新しい正電話は候補閉包に依存しない');
for(const mutate of [s=>s.entry.sourceRunId='old',s=>s.entry.url=origin+'/other/',s=>s.entry.complete=false]){const x=JSON.parse(JSON.stringify(entryPositive));mutate(x);assert.equal(h.pickBestContactSignals_([],x),null);}

const sameEntryScan=h.extractContactSignalsFromHtml_(html.replace('</body>','<a href="#contact">お問い合わせ</a><section id="contact">メールでお問い合わせください</section></body>'),entry,200,{currentEntryScope:true});
assert.equal(sameEntryScan.contactCandidates.sameEntryCount,1);assert.deepEqual(sameEntryScan.contactCandidates.urls,[]);
const sameEntryScope=explicitScope();sameEntryScope.entry.contactCandidates=sameEntryScan.contactCandidates;
assert.equal(h.pickBestContactSignals_([],sameEntryScope).hasPhone,false,'同entryの問い合わせ本文は再取得しない');
const noLink=explicitScope();noLink.entry.contactCandidates={urls:[],sameEntryCount:0,complete:true};assert.equal(h.pickBestContactSignals_([],noLink),null,'候補ゼロを自己完了にしない');
for(const patch of [{sourceRunId:'old'},{entryKey:origin+'/other/'}])assert.equal(h.pickBestContactSignals_([{...scannedPage,...patch,contactSignals:{hasPhone:true,telephone:'03-1234-5678',observationComplete:true}}],explicitScope()),null,'陽性でも別run/entryを採用しない');
console.log('same-entry contact closure and stale positive rejection: PASS');

for(const markup of ['<a href="/form/"><img alt="お問い合わせ"/></a>','<a href="/form/" aria-label="お問い合わせ">こちら</a>','<a href="/form/" title="お問い合わせ">詳細</a>'])assert.deepEqual(h.extractContactSignalsFromHtml_(html.replace('</body>',markup+'</body>'),entry,200,{currentEntryScope:true}).contactCandidates.urls,[origin+'/form']);
const externalBase=h.extractContactSignalsFromHtml_(html.replace('<title>','<base href="https://external.invalid/"><title>').replace('</body>','<a href="contact/">お問い合わせ</a></body>'),entry,200,{currentEntryScope:true});assert.equal(externalBase.contactCandidates.complete,false);
if(process.env.CONTACT_EXPLICIT_SCOPE_OUTPUT)require('node:fs').writeFileSync(process.env.CONTACT_EXPLICIT_SCOPE_OUTPUT,JSON.stringify({evidenceType:'offline_fixture_explicit_contact_scope',sourceRunId:run,entryUrl:entry,geoSignalsV1:{trustSignals:{hasPhone:completed.hasPhone,hasTelephone:false,telephone:null,telephoneObserved:true,telephoneSource:completed.source,contactSignals:completed}}},null,2));
console.log('contact label and base URL boundary: PASS');

const capped=explicitScope();capped.entry.contactCandidates.urls=Array.from({length:6},(_,i)=>origin+'/contact/'+i);capped.navigation.kinds.contact.matchedCount=0;capped.destination=dest;assert.equal(h.pickBestContactSignals_([],capped),null,'候補上限超過を旧不存在判定へ逃がさない');

for(const mutate of [s=>s.structuredIdentity.sourceRunId='old',s=>s.structuredIdentity.entryKey=origin+'/other/',s=>s.navigation.sourceRunId='old',s=>s.navigation.entryKey=origin+'/other/']){const x=explicitScope();mutate(x);assert.equal(h.pickBestContactSignals_([scannedPage],x),null,'補助根拠も同run/entryのみ');}

for(const patch of [{status:500},{ok:false},{errorStage:'fetch'},{url:'https://other.invalid/contact/',finalUrl:'https://other.invalid/contact/'},{finalUrl:'https://other.invalid/contact/'},{url:origin.replace('https://','https://user:pass@')+'/contact/'},{finalUrl:origin.replace('https://','https://user:pass@')+'/contact/'}]){const page={...scannedPage,...patch,contactSignals:{hasPhone:true,telephone:'03-1234-5678',observationComplete:true}};assert.equal(h.pickBestContactSignals_([page],explicitScope()),null,'陽性でも取得失敗・別origin・資格情報を採用しない');assert.equal(h.pickBestContactSignals_([page],{}).hasPhone,true,'scopeなし既存陽性契約は維持');}
assert.equal(h.pickBestContactSignals_([{...scannedPage,finalUrl:origin+'/contact-form/',contactSignals:{hasPhone:true,telephone:'03-1234-5678',observationComplete:true}}],explicitScope()).hasPhone,true,'同origin内の正当なリダイレクト陽性は維持');
console.log('positive scoped page identity boundary: PASS');


// 電話陽性でも、同entry/runの住所観測完了を失わない。
const addressPositiveEntry=JSON.parse(JSON.stringify(entryScope));
Object.assign(addressPositiveEntry.entry,{hasPhone:true,telephone:'03-1234-5678'});
const addressPositivePage={url:origin+'/contact/',finalUrl:origin+'/contact/',status:200,ok:true,sourceRunId:run,entryKey:entry,contactSignals:{hasPhone:true,telephone:'03-1234-5678',observationComplete:true}};
for(const ps of [[],[addressPositivePage]]) {
 const actual=h.pickBestContactSignals_(ps,addressPositiveEntry);
 assert.equal(actual.hasPhone,true);assert.equal(actual.telephone,'03-1234-5678');
 assert.equal(actual.hasAddress,false);assert.equal(actual.addressObserved,true);
 assert.equal(actual.addressSource,'bounded_current_entry_contact_observation_v1');
}
const addressRefutations=[
 s=>s.entry.complete=false,s=>s.entry.sourceRunId='old-run',s=>s.entry.url=origin+'/other/',
 s=>s.entry.scope='other',s=>s.entry.addressAbsent=false,s=>s.positiveAddress=true,
 s=>s.structuredAddressAbsent=false,s=>s.structuredIdentity.sourceRunId='old-run',
 s=>s.structuredIdentity.entryKey=origin+'/other/',s=>s.navigation.sourceRunId='old-run',
 s=>s.navigation.entryKey=origin+'/other/'
];
for(const change of addressRefutations) for(const ps of [[],[addressPositivePage]]) {
 const s=JSON.parse(JSON.stringify(addressPositiveEntry));change(s);
 const actual=h.pickBestContactSignals_(ps,s);
 assert.ok(!actual || actual.hasAddress===undefined,'住所陽性・未完了・旧run・別entryを住所欠落にしない');
}
assert.equal(h.pickBestContactSignals_([addressPositivePage],{}).hasAddress,undefined,'scopeなし既存電話経路に住所陰性を追加しない');
assert.equal(h.pickBestContactSignals_([],entryScope).hasAddress,false,'既存の電話陰性・住所陰性を維持');
console.log('positive phone and independent current-entry address: PASS');


// 法人番号等の長い連番の途中を電話として採用しない。
for(const number of ['4010001027327','４０１０００１０２７３２７','903123456780','031234567890','90120-123-4567']) {
 const r=entryScan('<p>法人番号：'+number+'</p>');
 assert.equal(r.hasPhone,false,number);assert.equal(r.telephone,null,number);
 assert.equal(r.observationComplete,true,number+'は電話候補にも残さない');
 const s=JSON.parse(JSON.stringify(entryScope));Object.assign(s.entry,{hasPhone:r.hasPhone,telephone:r.telephone,complete:r.observationComplete,addressAbsent:r.addressAbsent});
 assert.equal(h.pickBestContactSignals_([],s).hasPhone,false,'本文・構造化・問い合わせ確認が完了した範囲の電話不在を維持');
}
for(const phone of ['0312345678','09012345678','03-1234-5678','0120-123-456','０３-１２３４-５６７８']) {
 const r=entryScan('<p>電話：'+phone+'</p>');assert.equal(r.hasPhone,true,phone);assert.equal(r.observationComplete,true,phone);
}
assert.equal(entryScan('<a href="tel:0312345678">お問い合わせ</a>').hasPhone,true);
for(const value of ['電話番号は窓口をご確認ください','Phone +441234567890','TEL 03(1234)5678','電話：０３－１２３４－５６７８'])assert.equal(entryScan('<p>'+value+'</p>').observationComplete,false,'未対応の電話表記は不存在に変えない');
console.log('phone numeric boundary and bounded absence: PASS');


// 住所の本文確認完了は、未完了の電話情報とは独立して保存する。
const phoneMentionScan=entryScan('<p>電話サポートをご案内します。</p>');
assert.equal(phoneMentionScan.hasPhone,false);assert.equal(phoneMentionScan.observationComplete,false);
assert.equal(phoneMentionScan.addressObservationComplete,true);assert.equal(phoneMentionScan.addressAbsent,true);
const addressOnlyScope=JSON.parse(JSON.stringify(entryScope));
Object.assign(addressOnlyScope.entry,{complete:false,addressComplete:true,hasPhone:false,telephone:null});
addressOnlyScope.structuredPhoneAbsent=false;
const addressOnly=h.pickBestContactSignals_([],addressOnlyScope);
assert.equal(addressOnly.hasAddress,false);assert.equal(addressOnly.addressObserved,true);
assert.equal(addressOnly.hasPhone,undefined);assert.equal(addressOnly.telephone,undefined);
for(const mutate of [s=>s.entry.addressComplete=false,s=>s.entry.sourceRunId='old',s=>s.entry.url=origin+'/other/',s=>s.structuredIdentity.sourceRunId='old',s=>s.structuredIdentity.entryKey=origin+'/other/',s=>s.navigation.sourceRunId='old',s=>s.positiveAddress=true,s=>s.entry.addressAbsent=false,s=>s.structuredAddressAbsent=false]) {
 const s=JSON.parse(JSON.stringify(addressOnlyScope));mutate(s);assert.equal(h.pickBestContactSignals_([],s),null,'別run・別path・不完全・陽性住所は陰性にしない');
}
for(const body of ['<iframe src="/content"></iframe>','<template shadowrootmode="open"><p>本文</p></template>'])assert.equal(entryScan(body).addressObservationComplete,false);
const thinAddress=h.extractContactSignalsFromHtml_('<html><title>Loading</title><body>準備中</body></html>',entry,200,{currentEntryScope:true});assert.equal(thinAddress.addressObservationComplete,false);
assert.equal(entryScan('<p>所在地はこちら</p>').addressAbsent,false);
assert.equal(entryScan('<p>東京都新宿区西新宿1-1</p>').addressAbsent,false);
if(process.env.PCA_CONTACT_FIXTURE_ROOT) {
 const fs=require('node:fs'),p=process.env.PCA_CONTACT_FIXTURE_ROOT;
 const source=fs.readFileSync(p+'/entry.html','utf8').replace('<div id="header"></div>',fs.readFileSync(p+'/header.html','utf8')).replace('<div id="footer"></div>',fs.readFileSync(p+'/footer.html','utf8'));
 const scan=h.extractContactSignalsFromHtml_(source,entry,200,{currentEntryScope:true});
 assert.equal(scan.hasPhone,false);assert.equal(scan.observationComplete,false);assert.equal(scan.addressObservationComplete,true);assert.equal(scan.addressAbsent,true);
 const s=JSON.parse(JSON.stringify(entryScope));Object.assign(s.entry,{complete:scan.observationComplete,addressComplete:scan.addressObservationComplete,addressAbsent:scan.addressAbsent,hasPhone:scan.hasPhone,telephone:scan.telephone,contactCandidates:scan.contactCandidates});
 const actual=h.pickBestContactSignals_([],s);assert.equal(actual.hasAddress,false);assert.equal(actual.hasPhone,undefined);
}
console.log('independent address completion and pending phone: PASS');

// ページ共通footerの明示的addressを現entryの住所として保持する。本文事例や引用は採用しない。
const footerValue='〒500-8364 岐阜県岐阜市本荘中ノ町8-8-1';
const footerHtml='<footer><address>'+footerValue+'<br>TEL：058-273-1445</address></footer>';
const footerScan=entryScan(footerHtml);
assert.equal(footerScan.address,footerValue);assert.equal(footerScan.addressObservationComplete,true);
const framedFooterScan=entryScan(footerHtml+'<iframe src="/content"></iframe>');
assert.equal(framedFooterScan.address,footerValue);assert.equal(framedFooterScan.unclassifiedFrameCount,1);
assert.equal(framedFooterScan.observationComplete,false);assert.equal(framedFooterScan.addressAbsent,false);
assert.equal(framedFooterScan.addressObservationComplete,true,'陽性footer住所を未分類frameの全体完了条件で捨てない');
for(const markup of ['<iframe srcdoc="'+footerHtml.replace(/"/g,'&quot;')+'"></iframe>','<iframe src="/content"></iframe><p>'+footerValue+'</p>',footerHtml+footerHtml+'<iframe src="/content"></iframe>','<div hidden>'+footerHtml+'</div><iframe src="/content"></iframe>']) {
 const x=entryScan(markup);assert.equal(x.address,'');assert.equal(x.addressObservationComplete,false,'iframe内・本文だけ・複数・非表示住所で陽性完了にしない');
}
for(const markup of [
 '<article>'+footerHtml+'</article>','<aside>'+footerHtml+'</aside>','<blockquote>'+footerHtml+'</blockquote>',
 '<main>'+footerHtml+'</main>','<div hidden>'+footerHtml+'</div>','<div aria-hidden="true">'+footerHtml+'</div>',
 '<div style="display: none">'+footerHtml+'</div>','<footer><address style="visibility:hidden">'+footerValue+'</address></footer>',
 '<p>導入事例 '+footerValue+'</p>',footerHtml+footerHtml,
 '<footer><address>〒500-8364</address></footer>',
 '<footer><address>01234567890</address></footer>'
]) assert.equal(entryScan(markup).address,'','第三者事例・引用・非表示・複数・番号だけを住所陽性にしない');
const footerScope=JSON.parse(JSON.stringify(addressOnlyScope));
Object.assign(footerScope.entry,{address:framedFooterScan.address,addressAbsent:framedFooterScan.addressAbsent,addressComplete:framedFooterScan.addressObservationComplete,complete:framedFooterScan.observationComplete});
footerScope.structuredAddressAbsent=false;
const footerPicked=h.pickBestContactSignals_([],footerScope);
assert.equal(footerPicked.hasAddress,true);assert.equal(footerPicked.address,footerValue);assert.equal(footerPicked.hasPhone,undefined);
for(const change of [s=>s.entry.addressComplete=false,s=>s.entry.sourceRunId='old',s=>s.entry.url=origin+'/other',s=>s.structuredIdentity.sourceRunId='old',s=>s.structuredIdentity.entryKey=origin+'/other',s=>s.navigation.sourceRunId='old',s=>s.navigation.entryKey=origin+'/other',s=>s.entry.scope='other']) {
 const s=JSON.parse(JSON.stringify(footerScope));change(s);assert.equal(h.pickBestContactSignals_([],s),null);
}
const footerPhoneScope=JSON.parse(JSON.stringify(footerScope));Object.assign(footerPhoneScope.entry,{complete:true,hasPhone:true,telephone:'03-1234-5678'});
assert.equal(h.pickBestContactSignals_([],footerPhoneScope).address,footerValue);assert.equal(h.pickBestContactSignals_([],footerPhoneScope).hasPhone,true);
const existingAddressScope=JSON.parse(JSON.stringify(footerScope));existingAddressScope.positiveAddress=true;
assert.equal(h.pickBestContactSignals_([],existingAddressScope),null,'既存JSONLD住所を異なるfooter住所で上書きしない');
if(process.env.CONTACT_ADDRESS_EVIDENCE_HTML) {
 const fs=require('node:fs'),saved=fs.readFileSync(process.env.CONTACT_ADDRESS_EVIDENCE_HTML,'utf8');
 const fixed=h.extractContactSignalsFromHtml_(saved,entry,200,{currentEntryScope:true});
 const liveShape=h.extractContactSignalsFromHtml_(saved.replace(/<\/body>/i,'<iframe src="/unclassified-widget"></iframe></body>'),entry,200,{currentEntryScope:true});
 assert(fixed.address);assert.equal(liveShape.address,fixed.address);
 assert.equal(liveShape.unclassifiedFrameCount,1);assert.equal(liveShape.observationComplete,false);
 assert.equal(liveShape.addressObservationComplete,true,'保存済みHTMLに実機の残存frame条件を重ねても既知住所を保持');
}
console.log('footer address positive identity and unrelated address rejection: PASS');

// 電話の陰性確定で独立したフッター住所を捨てない。
const retainedScope = JSON.parse(JSON.stringify(scope));
Object.assign(retainedScope, {positiveAddress:false, structuredIdentity:{sourceRunId:run,entryKey:entry}});
Object.assign(retainedScope.entry, {scope:entryScope.observationScope,legacyComplete:true,addressComplete:true,address:'東京都千代田区1-1'});
const retained = h.pickBestContactSignals_([],retainedScope);
assert.equal(retained.hasPhone,false);
assert.equal(retained.address,retainedScope.entry.address);
retainedScope.structuredIdentity.sourceRunId='other';
assert.equal(h.pickBestContactSignals_([],retainedScope)?.address,undefined);
