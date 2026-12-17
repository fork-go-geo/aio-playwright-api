const assert=require('node:assert/strict');
const h=require('../index').__lightBudgetTestHooks;
const ch=require('cheerio');
const base='https://example.org';
const links=['/cdn/products/x.jpg?v=1','/products/detail/a','/products/b'].map(href=>({href:base+href}));
assert.deepEqual(h.selectCoverageObservationV2Candidates_(base,links,'service',2),links.slice(1).map(x=>x.href));
const date=html=>h.pickArticleVisibleDate_(h.extractArticleVisibleDateCandidatesFromCheerio_(ch.load(html)));
assert.equal(date('<article><h1>記事</h1><p class="date">2025年1月3日</p></article>').value,'2025-01-03');
assert.equal(date('<article><div class="related"><h1>関連記事</h1><p class="date">2025年1月3日</p></div></article>'),null);
