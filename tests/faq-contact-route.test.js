const assert=require('node:assert/strict');
const vm=require('node:vm');
const h=require('../index.js').__lightBudgetTestHooks;
const origin='https://brand.example', faq='https://help.example/faq/', contact=origin+'/contact_us/email/input/';
function pick(rows,fromFaq=false) {
  const anchors=rows.map(([innerText,href,hidden])=>({innerText,href,getClientRects:()=>hidden?[]:[{}],
    getAttribute:()=>null,querySelector:()=>null,closest:()=>null}));
  const context={anchors,URL,location:{href:origin+'/'},document:{querySelectorAll:()=>anchors},getComputedStyle:()=>({visibility:'visible',opacity:'1'})};
  return vm.runInNewContext('('+h.visibleHelpLinkV1_.toString()+')',context)(anchors,fromFaq?origin:null);
}
assert.equal(pick([['商品に関するよくあるご質問',faq+'product'],['よくあるご質問',faq]]),faq);
assert.equal(pick([['FAQ',faq,true]]),null);
assert.equal(pick([['ご意見・ご質問はこちら',contact]],true),contact);
for(const link of [['よくあるご質問',contact],['お問い合わせ',faq+'contact'],['採用のお問い合わせ',contact],['問い合わせ',contact,true],['問い合わせ',contact+'?key=x'],['問い合わせ',origin+'/ir/contact'],['お問い合わせ',origin+'/news']])assert.equal(pick([link],true),null);
const geo={trustSignals:{hasContactLink:false},observed:{links:{hasContactLikeLink:false,navigationPathObservationsV1:{kinds:{contact:{matchedCount:0}}}},navigationPathObservationsV1:{kinds:{contact:{matchedCount:0}}}}};
const page={url:contact,finalUrl:contact,status:200,ok:true,title:'お問い合わせフォーム',pageType:'contact'};
for (const p of [{...page,status:404,ok:false},{...page,finalUrl:faq},{...page,title:'404 Not Found'}]) {
  const bad=h.evaluateContactDestinationPages_(origin,[p],'candidate_probe',[contact]);
  bad.evidence.viaFaq=faq;
  assert.equal(h.applyHelpContactV1_(geo,bad),false);
}
const good=h.evaluateContactDestinationPages_(origin,[page],'candidate_probe',[contact]);
assert.equal(h.applyHelpContactV1_(geo,good),false);
assert.equal(geo.trustSignals.hasContactLink,false);
good.evidence.viaFaq=faq;
assert.ok(h.applyHelpContactV1_(geo,good));
h.attachContactDestination_(geo,good);
assert.equal(geo.observed.navigationPathObservationsV1.kinds.contact.matchedCount,1);
assert.equal(geo.contactDestination.evidence.viaFaq,faq);
assert.equal(geo.trustSignals.hasContactLink,true);
assert.equal(geo.observed.links.hasContactLikeLink,true);
assert.equal(geo.observed.links.navigationPathObservationsV1.kinds.contact.matchedCount,1);
assert.equal(geo.coverage.hasContactNav,true);
assert.equal(geo.trustSignals.contactPathHintOnly,false);
console.log('FAQ経由の導線・誤判定防止・観測反映 OK');
(async()=>{
  const source=require('fs').readFileSync(require.resolve('../index.js'),'utf8');
  let closed=0, opened=0;
  const env={URL,Date,validateOutboundHttpUrlV1_:async()=>({ok:true}),assertSafeMainNavigationV1_:async()=>true,
    LIGHT_CORE_RESPONSE_RESERVE_MS:2000,evaluateContactDestinationPages_:h.evaluateContactDestinationPages_,
    fetchSubpageHtmlLightUrls_:async urls=>{assert.equal(urls[0],contact);return {pages:[page]}}};
  vm.runInNewContext(source.slice(source.indexOf('function visibleHelpLinkV1_'),source.indexOf('function applyHelpContactV1_')),env);
  const entry={url:()=>origin,locator:()=>({evaluateAll:async()=>faq})};
  const opts={trace:{},deadline:Date.now()+9000,context:{newPage:async()=>{opened++;return {
    goto:async u=>({status:()=>200,ok:()=>u===faq}),url:()=>faq,
    locator:()=>({evaluateAll:async(fn,host)=>host===origin?contact:null}),close:async()=>{closed++}
  }}}};
  assert.equal((await env.observeHelpContactV1_(entry,origin,opts)).evidence.viaFaq,faq);
  assert.equal(await env.observeHelpContactV1_({...entry,locator:()=>({evaluateAll:async()=>null})},origin,opts),null);
  assert.equal(await env.observeHelpContactV1_({...entry,url:()=>faq},origin,opts),null);
  assert.equal(opened,1);assert.equal(closed,1);
  const direct={trustSignals:{hasContactLink:true}};
  await h.resolveContactDestinationLight_(origin,[page],true,{geo:direct,page:entry,context:opts.context});
  assert.equal(opened,1);
})().catch(e=>{console.error(e);process.exitCode=1});
