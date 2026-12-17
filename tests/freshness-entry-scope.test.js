const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const s=fs.readFileSync('index.js','utf8'),ctx={URL,cheerio:require('cheerio'),normalizeSubpageJsonLdText:x=>String(x||'').trim(),Date,setTimeout,clearTimeout,AbortController};
vm.createContext(ctx);
for(const [a,b] of [['const SITEMAP_DISCOVERY_PATHS =','function attachSitemapDiscoveryToGeoSignals_'],['function normalizeFreshnessDateYmd_','const LIGHT_MEDIA_FRESHNESS_ARTICLE_MAX_COUNT'],['function isNewsIndexFreshnessCandidate_','function attachMediaArticleLinkFreshnessSignals_']])vm.runInContext(s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a))),ctx);
(async()=>{
 const origin='https://sample.example',entryUrl=origin+'/a';
 for(const [loc,date,ok] of [['/a','2025-03-01',true],['/b','2025-03-01',false],['/a','2025-02-29',false],['/a','2099-01-01',false]]){
 const r=await ctx.discoverSitemapFromOrigin_(origin,async u=>({status:200,ok:true,finalUrl:u,text:'<urlset><url><loc>'+origin+loc+'</loc><lastmod>'+date+'</lastmod></url></urlset>'}),{entryUrl,robots:{ok:true,status:200,sitemapUrls:[]}});
 assert.equal(r.exists,true);assert.equal(r.entryLastmod,ok?date:undefined);
 }
 const day='2025-02-01', row='<url><loc>'+entryUrl+'</loc><lastmod>'+day+'</lastmod></url>';
 const child=origin+'/catalog.xml',urlset='<urlset>'+row+'</urlset>';
 const index='<sitemapindex><sitemap><loc>https://other.example/a.xml</loc></sitemap><sitemap><loc>'+child+'</loc><lastmod>2024-01-01</lastmod></sitemap></sitemapindex>';
 const inspect=(patch,fetchChild)=>ctx.discoverSitemapFromOrigin_(origin,async u=>({status:200,ok:true,finalUrl:u,text:index,...patch}),{entryUrl,robots:{ok:true,status:200,sitemapUrls:[]},deadlineAt:Date.now()+1500,fetchChild});
 let requests=[];
 const found=await inspect({},async url=>{requests.push(url);return {ok:true,status:200,finalUrl:url,text:urlset}});
 assert.deepEqual(requests,[child]);assert.equal(found.entryLastmod,day);
 assert.ok(!(await inspect({},async()=>({status:403}))).entryLastmod);
 assert.equal((await inspect({sitemapRootObserved:true,text:'',sitemapPrefix:'<urlset>'+row+'<url>'})).entryLastmod,day);
 assert.ok(!(await inspect({sitemapRootObserved:true,text:'',sitemapPrefix:'<urlset>'+row.slice(0,-7)})).entryLastmod);
 assert.equal((await inspect({entryHref:entryUrl,entryDate:day})).entryLastmod,day);
 for(const [label,expected] of [['2024年12月1日 更新','2024-12-01'],['2024年2月31日',null],['調査 2025年1月1日',null]]){
 const g={},page={evaluate:async(fn,entry)=>{ctx.location={href:entry};ctx.getComputedStyle=()=>({visibility:'visible'});ctx.document={body:{},querySelectorAll:()=>[{getClientRects:()=>[1],tagName:'H2',innerText:'新着情報',nextElementSibling:{matches:()=>true,innerText:label}}]};return fn(entry)}};
 const r=await ctx.attachNewsIndexFreshnessSignalsLight_(g,[],{entryUrl,page});
 assert.equal(r&&r.latestDate,expected);
 assert.equal(g.freshnessProbe.entry,expected?'observed':'no_date');
 }
 for(const [state,primary,busy,prefix,expected] of [
 ['interactive',true,false,'',true],['interactive',false,false,'',false],['loading',true,false,'',false],
 ['complete',true,true,'',false],['interactive',true,false,'Access denied',false],['complete',true,false,'',true]]){
 const g={renderedDomObservationV1:{navigationCompleted:true,domContentObserved:true,primaryContentObserved:primary}};
 const page={evaluate:async(fn,entry)=>{ctx.location={href:entry};ctx.document={readyState:state,body:{innerText:prefix+'本文'.repeat(90)},querySelector:()=>busy,querySelectorAll:()=>[]};return fn(entry)}};
 await ctx.attachNewsIndexFreshnessSignalsLight_(g,[],{entryUrl,page});
 assert.equal(g.freshnessProbe.visibleTextChecked,expected);
 }
 const g={};await ctx.attachNewsIndexFreshnessSignalsLight_(g,[],{entryUrl,page:{evaluate:async()=>{throw Error()}}});
 assert.equal(g.freshnessProbe.entry,'failed');
 console.log('更新日と取得失敗の区別を確認');
})().catch(e=>{console.error(e);process.exitCode=1});
