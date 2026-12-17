const assert=require('node:assert/strict');
const h=require('../index').__lightBudgetTestHooks;
const ch=require('cheerio');
const base='https://example.org';
const links=['/cdn/products/x.jpg?v=1','/products/detail/a','/products/b'].map(href=>({href:base+href}));
assert.deepEqual(h.selectCoverageObservationV2Candidates_(base,links,'service',2),links.slice(1).map(x=>x.href));
const date=html=>h.pickArticleVisibleDate_(h.extractArticleVisibleDateCandidatesFromCheerio_(ch.load(html)));
assert.equal(date('<article><h1>記事</h1><p class="date">2025年1月3日</p></article>').value,'2025-01-03');
assert.equal(date('<article><div class="related"><h1>関連記事</h1><p class="date">2025年1月3日</p></div></article>'),null);

const entry=base+'/news/1', url=base+'/about/', run='11223344-1111-4111-8111-000000000000';
const nav={source:'nav',label:'企業情報',navigationScope:true,footerScope:false,sourceEntryUrl:entry};
const foot={...nav,source:'footer',footerScope:true};
const profile={url,label:'企業情報',operatorRelationSourceOrigin:base,entryKey:entry,sourceRunId:run};
const identity={observed:true,scope:'company_profile_page',sourceUrl:url,companyName:'株式会社テスト',address:'東京都港区',telephone:'03-0000-0000'};
function relation(w,mode='media',r=run){
 return h.buildObservedCompanyProfileRelationEvidenceV1_({...profile,operatorIdentityNavigationWitnesses:w},{ok:true},identity,mode,{sourceRunId:r,entryKey:entry});
}
assert.ok(relation([nav,foot]));
assert.equal(relation([nav]),null);
assert.equal(relation([{...foot,source:'nav'},foot]),null);
assert.equal(relation([nav,foot],'ec'),null);
assert.equal(relation([nav,foot],'media','old'),null);
assert.equal(relation([nav,{...foot,sourceEntryUrl:base}]),null);
const productUrl=base+'/products/test';
const product={'@type':'Product',name:'商品',description:'説明',offers:{'@type':'Offer',price:100,priceCurrency:'JPY'}};
function quality(node,suffix=''){
 const html='<body><h1>商品</h1><script type="application/ld+json">'+JSON.stringify(node)+'</script>'+suffix+'</body>';
 const p=h.parseSubpageJsonLdLightHtml(productUrl,productUrl,200,html,'ec');
 return h.compactSubpageJsonLdObservation_(p).productDetailQualityV1;
}
assert.equal(quality(product).missingDescriptionCount,0);
assert.equal(quality({'@graph':[{...product,description:''}]}).missingDescriptionCount,1);
assert.equal(quality(product.offers),null);
assert.equal(quality(product,'<script type="application/ld+json">{</script>'),null);
const terms='株式会社テスト（以下「当社」といいます。）が提供、運営する『テスト』（以下「本サイト」といいます。）';
const parse=text=>h.parseSubpageJsonLdLightHtml(entry,entry,200,'<body>'+text+'</body>','media',{mediaTermsProbe:true}).mediaSiteOperatorV1;
assert.equal(parse(terms),'株式会社テスト');
assert.equal(parse(terms+terms),null);
assert.equal(parse('株式会社テストの広告掲載について'),null);
const publisher={mediaTermsName:'株式会社テスト',mediaTermsUrl:base+'/terms/',operatorRelationSourceOrigin:base,url:'https://publisher.example/company/'};
const resolve=p=>h.resolveMediaTermsIdentityV1_(publisher,p,entry,run);
const nameOnly=resolve(null).info;
assert.ok(nameOnly.hasOperatorInfo && !nameOnly.hasAddress && !nameOnly.hasTelephone);
assert.equal(nameOnly.identityEvidenceV1.sourceRunId,run);
assert.equal(nameOnly.sourceUrl,publisher.mediaTermsUrl);
assert.equal(resolve({...identity,companyName:'株式会社別会社'}).info,null);
const matched={...identity,sourceUrl:publisher.url,hasCompanyName:true,hasOperatorInfo:true,hasAddress:true,observationComplete:true};
assert.equal(resolve(matched).info.address,identity.address);
assert.equal(resolve({...matched,sourceUrl:base}).info.hasAddress,false);
{
  const shop=name=>'<p>'+name+'店<br>住所：東京都港区南青山5-8-1<br><a href="tel:0312345678">TEL：03-1234-5678</a><br>営業時間：11時</p>';
  const pair=shop('青山')+shop('東京');
  const scan=(html,mediaTermsName='株式会社出版社')=>h.extractContactSignalsFromHtml_('<html><body><article>'+html+'</article></body></html>',base,200,{currentEntryScope:true,mediaTermsName});
  assert.equal(scan(pair).articleStoreBlocks,2);
  assert.equal(scan(pair,null).articleStoreBlocks,0);
  assert.equal(scan(shop('青山')).articleStoreBlocks,0);
  assert.equal(scan(pair+shop('出版社')).articleStoreBlocks,2);
  assert.equal(scan(pair+'<iframe src="/unknown"></iframe>').addressObservationComplete,false);
}
{
 const url=base+'/products/1';
 const scan=raw=>h.parseSubpageJsonLdLightHtml(url,url,200,'<body>商品情報<script type="application/ld+json">'+raw+'</script></body>','ec');
 for(const [raw,complete,product] of [['{"@type":"Offer","price":200}',true,false],['{"@type":"Product","name":"机"}',true,true],['{',false,false],['',false,false],[JSON.stringify(Array.from({length:13}).reduce(x=>({child:x}),{'@type':'Product'})),false,false]]){
  const parsed=scan(raw),page=h.buildSubpageSignalsV1FromSubpageObservation_({observations:[h.compactSubpageJsonLdObservation_(parsed)]}).pages[0];
  assert.equal(page.productScanComplete,complete,raw);
  assert.equal(page.hasProductJsonLd===true,product,raw);
 }
}
