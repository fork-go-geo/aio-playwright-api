'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { collectCoverageObservationsV2_ } = require('../index.js').__lightBudgetTestHooks;

// All requests are fulfilled locally; no public site or diagnostic API is used.
const origin = 'https://service-content.example.test';
const entryUrl = origin + '/landing/';
const text = '利用者向けのサービス内容と利用方法を説明します。'.repeat(35);
const body = `<section id="feature01"><h1>サービスのご案内</h1> <p>${text}</p></section>`;
const cases = [];
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    async function check(name, html, verify, routes = {}, hints = {}) {
      const context = await browser.newContext();
      const visits = [];
      let observed;
      try {
        await context.route('**/*', async route => {
          const url = route.request().url();
          assert.equal(route.request().method(),'GET');
          visits.push(url);
          const response = routes[url];
          await route.fulfill(response || { contentType: 'text/html; charset=utf-8', body: html });
        });
        const page = await context.newPage();
        await page.goto(entryUrl);
        const result = await collectCoverageObservationsV2_({ coverage: hints }, page, entryUrl, context);
        observed = result.serviceContentObservationV2;
        verify(observed, visits, result);
        cases.push({ name, pass: true });
      } catch (error) { cases.push({ name, pass: false, error: error.message, observed, visits }); }
      finally { await context.close(); }
    }
    const complete = o => { assert.equal(o.completeness, 'complete'); assert.equal(o.limited, false); assert.equal(o.fallbackApplied, false); };
    await check('literal script information links use GET without executing handlers',
      `<main>${body}<a href="javascript:doSubmit(this, document.forms[0].name, '/p/faq', '_blank');">よくある質問</a><a href="javascript:doSubmit(this, this.form, '/p/prices', '_blank');">料金とお支払い方法</a></main>`,
      (o, visits, all) => { complete(o); assert.equal(all.faqObservationV2.value,true); assert.ok(visits.includes(origin+'/p/faq')); assert.ok(visits.includes(origin+'/p/prices')); },
      { [origin+'/p/faq']:{contentType:'text/html; charset=utf-8',body:'<div class=content><h1>よくある質問</h1><dl><dt>利用できますか？</dt><dd>利用できます。</dd></dl></div>'}, [origin+'/p/prices']:{contentType:'text/html; charset=utf-8',body:`<main>${body}</main>`} });
    for (const href of ["javascript:doSubmit(this, this.form, '/submit/order', '_blank');", "javascript:doSubmit(this, this.form, '/p/prices'+userInput);", "javascript:doSubmit(this, this.form, '//other.example.test/prices');", "javascript:doSubmit(this, this.form, '/p/prices');sendOrder()"])
      await check('unsafe script is not executed '+href, `<main>${body}<a href="${href}">料金</a></main>`,(o,visits)=>{assert.equal(o.completeness,'partial');assert.equal(visits.length,1);});
    await check('FAQ chrome is excluded from non-semantic content', '<header><h2>よくある質問</h2><dl><dt>利用できますか？</dt><dd>はい</dd></dl></header><article><p>通常の本文です。</p></article>',(o,visits,all)=>{complete(o);assert.equal(all.faqObservationV2.value,false);});
    await check('hidden FAQ is excluded from non-semantic content', '<article><div hidden class="faq"><dl><dt>利用できますか？</dt><dd>はい</dd></dl></div><p>通常の本文です。</p></article>',(o,visits,all)=>{complete(o);assert.equal(all.faqObservationV2.value,false);});
    await check('FAQ link heading plus unrelated news list is not FAQ content', '<div class="content"><h3><a href="#faq">よくある質問</a></h3><dl><dt>2026年12月1日</dt><dd>お知らせ</dd></dl></div>',(o,visits,all)=>{assert.equal(all.faqObservationV2.entry.value,false);});
    await check('multiple named regions with independent prose', '<div class="main-content"><p>説明</p></div><div class="main-content"><p>補足</p></div>',o=>{complete(o);assert.equal(o.mainContentSource||o.pageObservations[0].mainContentSource,'rendered_primary_content');});
    await check('semantic main stays complete', `<main>${body}</main>`, complete);
    await check('unique named main stays complete', `<div id="main-content">${body}</div>`, complete);
    await check('section body without main', body, (o, visits, all) => {
      complete(o); assert.equal(o.serviceTextLength, text.length + 'サービスのご案内'.length + 1);
      assert.equal(visits.length, 1); assert.equal(o.observedPageCount, 1);
      assert.equal(all.breadcrumbObservationV2.completeness, 'complete');
      assert.equal(all.faqObservationV2.value, false);
    });
    await check('article body without service markers', `<article><p>${text}</p></article>`, o => {
      complete(o); assert.equal(o.serviceTextLength, 0); assert.equal(o.mainTextLength, text.length);
    });
    await check('plain body paragraph', `<div><p>${text}</p></div>`, o => { complete(o); assert.equal(o.mainTextLength, text.length); });
    await check('short body remains a measured short body', '<article><p>短い説明</p></article>', o => {
      complete(o); assert.equal(o.mainTextLength, 4); assert.equal(o.serviceTextLength, 0);
    });
    await check('nested content counted once and chrome excluded', `<div class="content"><nav>${text}</nav><article><p>${text}</p></article><footer>${text}</footer></div>`, o => {
      complete(o); assert.equal(o.mainTextLength, text.length); assert.equal(o.serviceTextLength, 0);
    });
    await check('navigation only stays partial', `<header><section>${text}</section></header><div><nav><p>${text}</p></nav></div><footer>${text}</footer>`, o => {
      assert.equal(o.completeness, 'partial'); assert.equal(o.serviceTextLength, null);
    });
    await check('hidden body cannot establish content', `<style>.concealed { display:none }</style><div><section class="concealed">${text}</section><section hidden>${text}</section></div>`, o => {
      assert.equal(o.completeness, 'partial'); assert.equal(o.serviceTextLength, null);
    });
    await check('unlabelled link-only navigation stays partial', `<div class="content"><a href="#">${text}</a><button>Menu</button></div>`, o => {
      assert.equal(o.completeness, 'partial'); assert.equal(o.serviceTextLength, null);
    });
    await check('sparse iframe shell is not promoted by body fallback', '<article>短い説明</article><iframe src="about:blank"></iframe>', (o, visits, all) => {
      assert.equal(o.completeness, 'partial');
      assert.equal(all.htmlSitemapCandidateDiscoveryV1.completeness, 'partial');
      assert.equal(all.faqObservationV2.completeness, 'partial');
    });
    await check('same-entry fragments and query do not fetch or double count', `${body}<a href="#feature01">詳細</a><a href="?campaign=1#feature01">機能</a>`, (o, visits) => {
      assert.equal(visits.length, 1); assert.equal(o.observedPageCount, 1); assert.equal(o.explicitCandidateCount, 0); complete(o);
    }, {}, { hasServiceNav: true });
    // Fixed public markup from the entry trace captured on 2026-11-16.
    // The cookie vendor is out of scope even though its URL contains products.
    const cookieVendor = '<div class="ot-pc-footer-logo"><a href="https://www.onetrust.com/products/cookie-consent/" aria-label="Powered by OneTrust 新しいタブで開く"><img alt="Powered by Onetrust"></a></div>';
    const selfFeatures = '<div class="facial-features-linkbox">' + [
      ['feature01','顔が大きい'], ['feature02','フェイスラインがもたつく'], ['feature01','エラが張っている'],
      ['feature02','二重あご'], ['feature03','横顔に自信を持てない'], ['feature03','唇が薄い']
    ].map(([id,label]) => `<a href="#${id}" class="facial-features-link">${label}</a>`).join('') + '</div>';
    await check('captured self anchors plus cookie vendor are already observed', body + selfFeatures + cookieVendor, (o, visits) => {
      complete(o); assert.equal(o.observedPageCount, 1); assert.equal(o.explicitCandidateCount, 0); assert.equal(visits.length, 1);
    });
    await check('self anchor plus any external service URL uses the same scope', body + '<a href="#feature01">機能</a><a href="https://outside.example.test/products/widget">製品</a>', (o, visits) => {
      complete(o); assert.equal(o.observedPageCount, 1); assert.equal(visits.length, 1);
    });
    await check('external-only service hint is not silently resolved', body + cookieVendor, (o, visits) => {
      assert.equal(o.completeness, 'partial'); assert.equal(o.failureKind, 'service_link_candidate_unresolved'); assert.equal(visits.length, 1);
    });
    await check('excluded external URL cannot promote navigation-only content', '<nav>' + selfFeatures + cookieVendor + '</nav>', o => {
      assert.equal(o.completeness, 'partial'); assert.equal(o.serviceTextLength, null);
    });
    await check('real internal service candidate survives external vendor removal', body + selfFeatures + cookieVendor + '<a href="/services/detail">サービス</a>', (o, visits) => {
      complete(o); assert.equal(o.observedPageCount, 2); assert.equal(o.explicitCandidateCount, 1); assert.equal(visits.length, 2);
      assert.equal(visits.filter(url => url === origin + '/services/detail').length, 1);
    }, { [origin + '/services/detail']: { contentType: 'text/html; charset=utf-8', body: `<main><p>${text}</p></main>` } });
    await check('self links do not consume the three candidate slots', `${body}<a href="#feature01">機能</a>${[1,2,3,4].map(n=>`<a href="/services/${n}">サービス${n}</a>`).join('')}`, (o, visits) => {
      complete(o); assert.equal(o.explicitCandidateCount, 3); assert.equal(o.observedPageCount, 4);
      assert.equal(visits.filter(url => /\/services\//.test(url)).length, 3);
      assert.equal(visits.filter(url => url === entryUrl).length, 1);
    });
    await check('distinct service URL remains independently observed', `${body}<a href="#feature01">機能</a><a href="/services/detail">サービス</a>`, (o, visits) => {
      complete(o); assert.equal(o.observedPageCount, 2); assert.equal(o.explicitCandidateCount, 1);
      assert.equal(visits.filter(url => url === entryUrl).length, 1);
      assert.equal(visits.filter(url => url === origin + '/services/detail').length, 1);
    }, { [origin + '/services/detail']: { contentType: 'text/html; charset=utf-8', body: `<main><p>${text}</p></main>` } });
    await check('failed distinct candidate preserves partial', `${body}<a href="/services/blocked">サービス</a>`, o => {
      assert.equal(o.completeness, 'partial'); assert.equal(o.failureKind, null);
      assert.equal(o.pageObservations.some(row => row.failureKind === 'access_denied'), true);
    }, { [origin + '/services/blocked']: { status: 403, body: 'Forbidden' } });
    await check('unresolved service hint remains partial', body, o => {
      assert.equal(o.completeness, 'partial'); assert.equal(o.failureKind, 'service_link_candidate_unresolved');
    }, {}, { hasServiceNav: true });
    if (process.env.DMAIL_EVIDENCE_DIR) {
      const fs=require('fs'), path=require('path'), dir=process.env.DMAIL_EVIDENCE_DIR;
      const context=await browser.newContext();
      const entry='https://dmail.denpo-west.ne.jp/p/P10000010P';
      const files=new Map([[entry,'entry.html'],['https://dmail.denpo-west.ne.jp/p/C1010M','faq.html'],['https://dmail.denpo-west.ne.jp/p/C80010P','pricing.html']]);
      const visits=[];
      try {
        await context.route('**/*',async route=>{
          assert.equal(route.request().method(),'GET');
          const url=route.request().url();
          if (!route.request().isNavigationRequest()) return route.fulfill({status:204});
          assert.ok(files.has(url),'unexpected document '+url); visits.push(url);
          const html=fs.readFileSync(path.join(dir,files.get(url)),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<input\b[^>]*>/gi,'');
          await route.fulfill({contentType:'text/html; charset=utf-8',body:html});
        });
        const page=await context.newPage();await page.goto(entry);
        const h=require('../index.js').__lightBudgetTestHooks;
        const links=await h.collectDiscoverLinksFromPage(page);
        const candidates=h.collectOfficialExternalOperatorProfileCandidates_(links,new URL(entry).origin);
        assert.equal(candidates.length,1);assert.equal(candidates[0].profileCompanyName,'NTT西日本株式会社');
        const observed=await collectCoverageObservationsV2_({},page,entry,context);
        complete(observed.serviceContentObservationV2);assert.equal(observed.faqObservationV2.value,true);assert.equal(observed.faqObservationV2.entry.value,false);assert.equal(observed.faqObservationV2.positiveEvidence.source,'candidate');
        assert.equal(visits.length,3);
        fs.writeFileSync(path.join(dir,'dmail-dom-replay.json'),JSON.stringify({observed,candidates,visits},null,2));
        cases.push({name:'saved D-MAIL markup replay (scripts and assets disabled)',pass:true});
      } finally {await context.close();}
    }
    console.log(JSON.stringify({ pass: cases.every(c => c.pass), cases }, null, 2));
    assert.equal(cases.filter(c => !c.pass).length, 0, 'service DOM regressions');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
