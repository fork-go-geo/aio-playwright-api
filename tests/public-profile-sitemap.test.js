'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), Module = require('node:module'), cheerio = require('cheerio');
const file = require.resolve('../index.js');
const mod = new Module(file, module);
mod.filename = file;
mod.paths = Module._nodeModulePaths(require('node:path').dirname(file));
mod._compile(fs.readFileSync(file,'utf8') + `
module.exports = {decodePublicHtmlV1_,extractOperatorIdentityInfoFromHtml_,collectHtmlSitemapCoverageSignalV1_,discoverSubpageCandidatesLightData_,buildLightCoverageObservationPlan_,detectBreadcrumbUiFromCheerio_,collectReusableBreadcrumbObservationV2Rows_,buildBreadcrumbObservationV2_,
  mock(fetch) {
    fetchPublicSiteTextV1_ = fetch;
    collectDiscoverSitemapCandidates = async () => {};
    collectDiscoverFallbackCandidates = async () => [];
  }
};`, file);
const h=mod.exports, live=process.argv[2];
const origin=live?'https://www.77bank.co.jp':'https://example.org';
const path=live?'/77bank/company/profile.html':'/company/profile.html';
const read=name=>h.decodePublicHtmlV1_(fs.readFileSync(live+'-'+name+'.html'),'text/html');
const title=Buffer.from('835483438367837d83628376','hex');
assert.equal(h.decodePublicHtmlV1_(title,'text/html; charset=Shift_JIS'),'サイトマップ');
assert.equal(h.decodePublicHtmlV1_(Buffer.concat([Buffer.from('<meta charset="windows-31j">'),title]),'text/html').endsWith('サイトマップ'),true);
assert.equal(h.decodePublicHtmlV1_(Buffer.from('<meta charset=Shift_JIS>日本語'),'text/html;charset=UTF-8'),'<meta charset=Shift_JIS>日本語');
const map=live?read('map'):'<html><title>サイトマップ</title><ul><li><a href="'+path+'">会社概要</a></li>'+ '<li><a href="/p/">項目</a></li>'.repeat(5)+'</ul></html>';
const home=live?read('home'):'<nav><a href="'+path+'">会社概要</a></nav>';
const profile=live?read('profile'):'<title>会社概要</title><div class="l-breadcrumb"><ul><li><a href="/">ホーム</a></li><li><a href="/about/">企業情報</a></li><li>会社概要</li></ul></div><table><tr><th>名称</th><td>株式会社<br>例示銀行</td></tr><tr><th>本店</th><td>仙台市青葉区中央三丁目<br>3番20号</td></tr></table>';
const extract=html=>h.extractOperatorIdentityInfoFromHtml_(html,origin+path,{highConfidenceCompanyProfile:true});
const info=extract(profile);
assert.equal(info.hasOperatorInfo,true);
assert.equal(info.address,'仙台市青葉区中央三丁目3番20号');
assert.equal(info.companyName,live?'株式会社七十七（しちじゅうしち）銀行':'株式会社例示銀行');
assert.equal(extract(profile.replace('>本店<','>支店<')).hasOperatorInfo,false);
assert.equal(extract(profile.replace('>本店<','>本店営業時間<')).hasOperatorInfo,false);
const $=cheerio.load(home);
const links=$('nav a[href],header a[href]').toArray().filter(a=>$(a).text().trim()==='会社概要').map(a=>({nav:true,text:'会社概要',href:new URL($(a).attr('href'),origin).href,sourceEntryUrl:origin+'/'}));
links.push({href:origin+'/sitemap/',text:'サイトマップ'});
const requests=[];
h.mock(async url=>(requests.push(url),{ok:url===origin+'/sitemap/',status:url===origin+'/sitemap/'?200:404,url,headers:{get:()=> 'text/html'},text:async()=>map}));
(async()=>{
 const ctx={};
 const result=await h.collectHtmlSitemapCoverageSignalV1_(origin+'/',{evaluate:async()=>links},1000,null,ctx);
 assert.equal(result.hasHtmlSitemap,true);
 assert.deepEqual(requests,[origin+'/sitemap/']);
 const discover=profileContext=>h.discoverSubpageCandidatesLightData_(origin+'/',origin,20,{profileContext,siteMode:'corporate',sourceRunId:'run'});
 const d=await discover(ctx);
 assert.equal(d.operatorIdentityCandidates[0]?.url,origin+path);
 assert.equal(h.buildLightCoverageObservationPlan_(d.candidates,{siteMode:'corporate',maxObserve:2}).candidates[0]?.url,origin+path);
 assert.equal((await discover({})).totalCandidates,0);
 assert.equal((await discover({...ctx,nav:{...ctx.nav,sourceEntryUrl:origin+'/other'}})).totalCandidates,0);
 const breadcrumb=h.detectBreadcrumbUiFromCheerio_(cheerio.load(profile),origin+path).hasBreadcrumbUi;
 assert.equal(breadcrumb,true);
 const rows=h.collectReusableBreadcrumbObservationV2Rows_({subpageSignals:{pages:[{url:origin+path,hasBreadcrumbUi:breadcrumb}]}},origin+'/');
 assert.equal(rows[0]?.breadcrumbUi,true);
 for(const code of [200,403,429,404]){
  const calls=[];
  h.mock(async url=>(calls.push(url),{ok:code===200,status:code,url,headers:{get:()=> 'text/html'},text:async()=>map}));
  const entryLink={href:origin+'/#sitemap',text:'サイトマップ'};
  const signal=await h.collectHtmlSitemapCoverageSignalV1_(origin+'/',{evaluate:async()=>[entryLink,entryLink]});
  assert.equal(calls[0],origin+'/');
  assert.equal(calls.length,code===404?9:1);
  assert.equal(signal.hasHtmlSitemap,code===200?true:code===404?false:null);
 }
 console.log('PASS',info.companyName,info.address,result.result,rows[0].url);
})().catch(e=>{console.error(e);process.exitCode=1;});
