const assert = require('assert');
const hooks = require('../index.js').__lightBudgetTestHooks;

const entryOrigin = 'https://brand.fixture.invalid';
const companyUrl = `${entryOrigin}/company/overview.html`;

function candidate(overrides = {}) {
  return Object.assign({
    url: companyUrl,
    label: '会社概要',
    source: 'nav',
    sources: ['nav', 'footer'],
    operatorRelationSourceOrigin: entryOrigin,
    operatorIdentityNavigationWitnesses: [
      { source: 'nav', label: '会社概要', navigationScope: true, footerScope: false },
      { source: 'footer', label: '会社概要', navigationScope: false, footerScope: true }
    ]
  }, overrides);
}

function identity(overrides = {}) {
  return Object.assign({
    observed: true,
    scope: 'company_profile_page',
    sourceUrl: companyUrl,
    companyName: '架空運営株式会社',
    address: '東京都港区架空町1-2-3',
    hasCompanyName: true,
    hasAddress: true,
    hasTelephone: false,
    conflict: false
  }, overrides);
}

function evidenceFor(c, i, opts = {}) {
  return hooks.buildObservedCompanyProfileRelationEvidenceV1_(c, opts.page || { ok: true }, i, opts.siteMode || 'corporate');
}

// Corporate, same-origin, independently-rendered nav/footer links, a fetched
// company-profile scope, and a formal company name create the existing
// same-origin relation-evidence contract without a telephone requirement.
const positiveCandidate = candidate();
const positiveIdentity = identity();
const positiveEvidence = evidenceFor(positiveCandidate, positiveIdentity);
assert.ok(positiveEvidence);
assert.equal(positiveEvidence.kind, 'explicit_same_origin_company_profile_relation');
assert.equal(positiveEvidence.currentRun, true);
assert.equal(positiveEvidence.candidateSourceUrl, companyUrl);
assert.equal(positiveEvidence.relationSource, 'nav_footer_corroborated_company_profile_relation');
const positiveRelationAudit = hooks.operatorIdentityRelationAuditV1_(positiveCandidate, 'fixture-key', {
  relationEvidence: positiveEvidence
});
assert.equal(positiveRelationAudit.relationEvidenceEligible, true);
assert.equal(positiveRelationAudit.relationEvidenceReason, 'ready');

const normalized = hooks.normalizeOperatorIdentityInfo_(positiveIdentity, 'company_profile', {
  relationEvidence: positiveEvidence
});
assert.ok(normalized);
assert.equal(normalized.hasOperatorInfo, true);
assert.equal(normalized.hasTelephone, false);
const record = hooks.attachOperatorIdentityProbeProvenance_(normalized, positiveCandidate);
assert.equal(record.identityEvidenceV1.candidateSourceUrl, record.provenance.candidateSourceUrl);
assert.equal(record.hasOperatorInfo, true);

// Every relaxed-looking case below remains fail-closed.
const navOnlyCandidate = candidate({
  sources: ['nav'],
  operatorIdentityNavigationWitnesses: [{ source: 'nav', label: '会社概要', navigationScope: true, footerScope: false }]
});
const navOnlyEvidence = evidenceFor(navOnlyCandidate, identity());
assert.ok(navOnlyEvidence, 'an explicit same-origin company-profile nav with fetched name/address is an operating relation');
const navOnlyFormal = hooks.normalizeOperatorIdentityInfo_(identity(), 'company_profile', { relationEvidence: navOnlyEvidence });
assert.equal(navOnlyFormal.hasOperatorInfo, true, 'nav-only evidence reaches the existing formal operator record');
const companyGuideCandidate = candidate({
  label: '会社案内TOP',
  sources: ['nav'],
  operatorIdentityNavigationWitnesses: [{ source: 'nav', label: '会社案内TOP', navigationScope: true, footerScope: false }]
});
assert.ok(evidenceFor(companyGuideCandidate, identity()), 'an explicit company-guide nav label reaches the existing same-origin relation');
assert.ok(evidenceFor(candidate({
  label: '会社案内',
  sources: ['nav'],
  operatorIdentityNavigationWitnesses: [{ source: 'nav', label: '会社案内', navigationScope: true, footerScope: false }]
}), identity()), 'a company-guide nav label is recognized without a footer witness');
['サービス案内', '採用案内', 'IR案内', '製品案内'].forEach(label => {
  assert.equal(evidenceFor(candidate({
    label,
    sources: ['nav'],
    operatorIdentityNavigationWitnesses: [{ source: 'nav', label, navigationScope: true, footerScope: false }]
  }), identity()), null, `${label} is not a company-profile relation`);
});
assert.equal(evidenceFor(candidate({
  label: 'グループ会社案内', operatorIdentityMixedEntity: true,
  sources: ['nav'],
  operatorIdentityNavigationWitnesses: [{ source: 'nav', label: 'グループ会社案内', navigationScope: true, footerScope: false }]
}), identity()), null, 'mixed-company guide remains fail-closed');
assert.equal(evidenceFor(companyGuideCandidate, identity(), { page: { ok: false } }), null, 'an unfetched company guide is not evidence');
assert.equal(evidenceFor(candidate({
  sources: ['footer'],
  operatorIdentityNavigationWitnesses: [{ source: 'footer', label: '会社概要', navigationScope: false, footerScope: true }]
}), identity()), null, 'footer only is not an operating relation');
assert.equal(evidenceFor(candidate({
  url: `${entryOrigin}/company/news/`,
  operatorIdentityNavigationWitnesses: [{ source: 'nav', label: '会社概要', navigationScope: true, footerScope: false }]
}), identity({ sourceUrl: `${entryOrigin}/company/news/` })), null, 'company-named content routes are not company-profile relations');
assert.equal(evidenceFor(candidate({
  operatorIdentityNavigationWitnesses: [{ source: 'nav', label: '会社概要', navigationScope: true, footerScope: false }]
}), identity({ address: '', hasAddress: false })), null, 'nav-only relation requires an observed address');
assert.equal(evidenceFor(candidate({
  label: 'お知らせ',
  operatorIdentityNavigationWitnesses: [
    { source: 'nav', label: 'お知らせ', navigationScope: true, footerScope: false },
    { source: 'footer', label: 'お知らせ', navigationScope: false, footerScope: true }
  ]
}), identity()), null, 'generic links are not company-profile relations');
assert.equal(evidenceFor(candidate(), identity({ conflict: true })), null, 'company-name conflict remains fail-closed');
assert.equal(evidenceFor(candidate({ operatorIdentityMixedEntity: true }), identity()), null, 'mixed-company evidence remains fail-closed');
assert.equal(evidenceFor(candidate({
  operatorIdentityNavigationWitnesses: [
    { source: 'nav', label: 'FC会社概要', navigationScope: true, footerScope: false },
    { source: 'footer', label: 'FC会社概要', navigationScope: false, footerScope: true }
  ]
}), identity()), null, 'franchise context is not adopted');
assert.equal(hooks.buildExplicitOperatorIdentityRelationEvidenceV1_(candidate(), {
  siteMode: 'corporate', currentRunFetched: true, companyProfileScope: true,
  observedIdentity: identity(), provenanceCandidateUrl: `${entryOrigin}/company/other.html`
}), null, 'provenance URL must be exact');
assert.equal(evidenceFor(candidate({ operatorRelationSourceOrigin: 'https://other.fixture.invalid' }), identity()), null, 'external origin is not this relation');
assert.equal(evidenceFor(candidate(), identity(), { page: { ok: false } }), null, 'unfetched candidates are not evidence');
assert.equal(evidenceFor(candidate({
  operatorIdentityNavigationWitnesses: [
    { source: 'nav', label: '会社概要', navigationScope: true, footerScope: true },
    { source: 'footer', label: '会社概要', navigationScope: true, footerScope: true }
  ]
}), identity()), null, 'one footer-contained navigation anchor is not independent corroboration');
assert.equal(evidenceFor(candidate(), identity(), { siteMode: 'generic' }), null, 'corporate mode is required');

// A bounded landing/hub may disclose exactly one explicit formal detail.  It
// does not inherit nav/footer status: the current-run hub and detail must be
// same-origin, and the detail must itself have a conflict-free company name.
const detailUrl = `${entryOrigin}/company/profile.html`;
const detailLink = { url: detailUrl, label: '会社概要', source: 'explicit_company_profile_link' };
const hubDetailEvidence = hooks.buildObservedCompanyProfileHubDetailRelationEvidenceV1_(
  positiveCandidate,
  { ok: true, finalUrl: companyUrl },
  detailLink,
  { ok: true, finalUrl: detailUrl },
  identity({ sourceUrl: detailUrl }),
  'corporate'
);
assert.ok(hubDetailEvidence, 'explicit current-run hub/detail chain is accepted');
assert.equal(hubDetailEvidence.candidateSourceUrl, detailUrl);
assert.equal(hubDetailEvidence.relationSource, 'nav_footer_corroborated_company_profile_hub_detail_relation');
const hubDetailFormal = hooks.normalizeOperatorIdentityInfo_(identity({ sourceUrl: detailUrl }), 'company_profile', {
  relationEvidence: hubDetailEvidence
});
const hubDetailRecord = hooks.attachOperatorIdentityProbeProvenance_(hubDetailFormal, positiveCandidate, {
  candidateSourceUrl: hubDetailEvidence.candidateSourceUrl,
  candidateSource: hubDetailEvidence.relationSource,
  relationLabel: hubDetailEvidence.relationLabel,
  relationSourceOrigin: hubDetailEvidence.relationSourceOrigin,
  relation: hubDetailEvidence.relationSource
});
assert.equal(hubDetailRecord.provenance.candidateSourceUrl, detailUrl);
assert.equal(hubDetailRecord.identityEvidenceV1.candidateSourceUrl, hubDetailRecord.provenance.candidateSourceUrl);
assert.equal(hooks.buildObservedCompanyProfileHubDetailRelationEvidenceV1_(
  positiveCandidate, { ok: true, finalUrl: companyUrl },
  Object.assign({}, detailLink, { source: 'body_link' }), { ok: true, finalUrl: detailUrl },
  identity({ sourceUrl: detailUrl }), 'corporate'
), null, 'unclassified detail links are not evidence');
assert.equal(hooks.buildObservedCompanyProfileHubDetailRelationEvidenceV1_(
  positiveCandidate, { ok: true, finalUrl: companyUrl }, detailLink,
  { ok: true, finalUrl: 'https://other.fixture.invalid/company/profile.html' },
  identity({ sourceUrl: 'https://other.fixture.invalid/company/profile.html' }), 'corporate'
), null, 'cross-origin detail is not evidence');
assert.equal(hooks.buildObservedCompanyProfileHubDetailRelationEvidenceV1_(
  candidate({ operatorIdentityNavigationWitnesses: [{ source: 'nav', label: '会社概要', navigationScope: true, footerScope: false }] }),
  { ok: true, finalUrl: companyUrl }, detailLink, { ok: true, finalUrl: detailUrl },
  identity({ sourceUrl: detailUrl }), 'corporate'
), null, 'hub/detail route still needs independent nav/footer evidence');
assert.equal(hooks.buildObservedCompanyProfileHubDetailRelationEvidenceV1_(
  positiveCandidate, { ok: true, finalUrl: companyUrl }, detailLink, { ok: true, finalUrl: detailUrl },
  identity({ sourceUrl: detailUrl, conflict: true }), 'corporate'
), null, 'conflicted detail remains fail-closed');

// Existing explicit paths remain unchanged.
const existingSameOrigin = {
  url: `${entryOrigin}/company/`, label: '運営会社',
  officialSameOriginOperatorProfile: true,
  operatorRelationSource: 'explicit_body_company_profile_relation',
  operatorRelationSourceOrigin: entryOrigin
};
assert.ok(hooks.buildExplicitOperatorIdentityRelationEvidenceV1_(existingSameOrigin));
const existingExternal = {
  url: 'https://operator.fixture.invalid/company/', label: '運営会社',
  officialExternalOperatorProfile: true, operatorRelationSource: 'footer',
  operatorRelationSourceOrigin: entryOrigin
};
assert.ok(hooks.buildExplicitOperatorIdentityRelationEvidenceV1_(existingExternal));

// Exercise the bounded producer path with a fetched HTML company profile,
// rather than treating a hand-built identity object as the sole positive.
const response = (status, text) => ({
  status,
  ok: status >= 200 && status < 300,
  headers: { get: () => '' },
  text: async () => text
});

(async () => {
  const page = await hooks.fetchSubpageHtmlLightOnce_(companyUrl, {
    siteMode: 'corporate',
    operatorIdentitySourceType: 'company_profile',
    operatorIdentitySelectedHub: true,
    highConfidenceCompanyProfile: true,
    fetchImpl: async url => {
      assert.equal(String(url), companyUrl);
      return response(200, '<main><h1>会社概要</h1><dl><dt>会社名</dt><dd>架空運営株式会社</dd><dt>所在地</dt><dd>東京都港区架空町1-2-3</dd></dl></main>');
    }
  });
  assert.equal(page.ok, true);
  assert.equal(page.operatorIdentityInfo.scope, 'company_profile_page');
  assert.equal(page.operatorIdentityInfo.hasCompanyName, true);
  assert.equal(page.operatorIdentityInfo.hasTelephone, false);
  const evidence = hooks.buildObservedCompanyProfileRelationEvidenceV1_(positiveCandidate, page, page.operatorIdentityInfo, 'corporate');
  const formal = hooks.normalizeOperatorIdentityInfo_(page.operatorIdentityInfo, 'company_profile', { relationEvidence: evidence });
  const formalRecord = hooks.attachOperatorIdentityProbeProvenance_(formal, positiveCandidate);
  assert.equal(formalRecord.hasOperatorInfo, true);
  assert.equal(formalRecord.identityEvidenceV1.candidateSourceUrl, formalRecord.provenance.candidateSourceUrl);
  const navOnlyPathEvidence = hooks.buildObservedCompanyProfileRelationEvidenceV1_(navOnlyCandidate, page, page.operatorIdentityInfo, 'corporate');
  const navOnlyPathFormal = hooks.normalizeOperatorIdentityInfo_(page.operatorIdentityInfo, 'company_profile', { relationEvidence: navOnlyPathEvidence });
  const navOnlyPathRecord = hooks.attachOperatorIdentityProbeProvenance_(navOnlyPathFormal, navOnlyCandidate);
  assert.equal(navOnlyPathRecord.hasOperatorInfo, true, 'fetched nav-only company profile reaches the formal operator record');
  assert.equal(navOnlyPathRecord.identityEvidenceV1.candidateSourceUrl, navOnlyPathRecord.provenance.candidateSourceUrl);
  console.log('operator identity corporate same-origin relation fixtures: PASS');
})().catch(error => { console.error(error); process.exitCode = 1; });

// Non-corporate root entries need explicit current-run entry identity and
// two independent company-information navigation witnesses.
const rootRun = '11111111-1111-4111-8111-111111111111';
const rootContext = { entryKey: entryOrigin + '/', sourceRunId: rootRun };
const rootCandidate = candidate({ ...rootContext, operatorIdentityNavigationWitnesses:
  candidate().operatorIdentityNavigationWitnesses.map(w => ({...w, sourceEntryUrl: entryOrigin + '/'})) });
const rootEvidence = (c = rootCandidate, i = identity(), context = rootContext, mode = 'saas', page = {ok:true}) =>
  hooks.buildObservedCompanyProfileRelationEvidenceV1_(c, page, i, mode, context);
for (const mode of ['saas','ec','media','shop_facility','generic']) assert.ok(rootEvidence(rootCandidate,identity(),rootContext,mode), mode);
assert.equal(rootEvidence({...rootCandidate, sourceRunId:'22222222-2222-4222-8222-222222222222'}), null);
assert.equal(rootEvidence(rootCandidate,identity(),{...rootContext,sourceRunId:''}), null);
assert.equal(rootEvidence({...rootCandidate,entryKey:entryOrigin+'/store/'}), null);
assert.equal(rootEvidence(rootCandidate,identity(),{...rootContext,entryKey:entryOrigin+'/store/'}), null);
assert.equal(rootEvidence({...rootCandidate,operatorIdentityNavigationWitnesses:rootCandidate.operatorIdentityNavigationWitnesses.slice(0,1)}), null);
assert.equal(rootEvidence({...rootCandidate,operatorIdentityNavigationWitnesses:rootCandidate.operatorIdentityNavigationWitnesses.map(w=>({...w,sourceEntryUrl:entryOrigin+'/other/'}))}), null);
assert.equal(rootEvidence({...rootCandidate,operatorIdentityNavigationWitnesses:rootCandidate.operatorIdentityNavigationWitnesses.map(w=>({...w,navigationScope:true,footerScope:true}))}), null);
assert.equal(rootEvidence(rootCandidate,identity({conflict:true})), null);
assert.equal(rootEvidence(rootCandidate,identity({address:''})), null);
assert.equal(rootEvidence(rootCandidate,identity({sourceUrl:'https://other.fixture.invalid/company/'})), null);
assert.equal(rootEvidence(rootCandidate,identity(),rootContext,'saas',{ok:false}), null);
assert.equal(rootEvidence(rootCandidate,identity(),rootContext,'invalid'), null);
console.log('root current-run relation boundary PASS');

assert.ok(rootEvidence({...rootCandidate,operatorIdentityNavigationWitnesses:rootCandidate.operatorIdentityNavigationWitnesses.map(w=>w.source==='footer'?{...w,navigationScope:true}:w)}),'separate top nav plus footer-contained nav is independent');

const summaryUrl = entryOrigin + '/company/summary/';
const summary = hooks.parseSubpageJsonLdLightHtml(summaryUrl, summaryUrl, 200,
  '<dl><dt>名称</dt><dd>一般社団法人 ＮＴＴグループ共済会</dd><dt>所在地</dt><dd>〒108-0023<br>東京都港区芝浦3丁目4番1号</dd></dl>', 'corporate', {}).operatorIdentityInfo;
assert.equal(summary.companyName, '一般社団法人 ＮＴＴグループ共済会');
function overviewCandidate(label, url = summaryUrl) {
  return candidate({label, url, operatorIdentityNavigationWitnesses: candidate().operatorIdentityNavigationWitnesses.map(w => ({...w, label}))});
}
const selected = c => hooks.selectOperatorIdentityProbeCandidates_([c], 'corporate', 2).length;
for (const label of ['共済会の概要', '協会の概要', '財団の概要', '概要']) {
  const c = overviewCandidate(label);
  assert.equal(selected(c), 1);
  assert.ok(evidenceFor(c, summary));
  assert.equal(evidenceFor(c, {...summary, address:'', hasAddress:false}), null);
  assert.equal(evidenceFor(c, summary, {page:{ok:false}}), null);
}
for (const label of ['事業概要','事業の概要','商品概要','サービスの概要','制度の概要','概要ニュース']) {
  assert.equal(selected(overviewCandidate(label)), 0, label);
}
for (const path of ['/company/news/', '/company/product/', '/service/', '/company/group/sub/']) {
  assert.equal(selected(overviewCandidate('概要', entryOrigin + path)), 0, path);
}
const savedLink = {...overviewCandidate('共済会の概要'), sources:['nav','footer','sitemap'], score:100};
assert.equal(selected(savedLink), 1);
for (const mode of ['ec','media','saas','shop_facility','generic']) {
  assert.equal(hooks.selectOperatorIdentityProbeCandidates_([savedLink], mode, 2).length, 0);
}

{
 const run='edaa544b-1432-45ef-82d8-10532e225977',entry=entryOrigin+'/service/';
 const c=candidate({sourceRunId:run,entryKey:entry});
 c.operatorIdentityNavigationWitnesses.forEach(w=>w.sourceEntryUrl=entry);
 const args={entryKey:entry,sourceRunId:run,homeLink:{href:entryOrigin+'/',text:'株式会社検証'}};
 const test=(change={},data={},mode='saas')=>hooks.buildObservedCompanyProfileHubDetailRelationEvidenceV1_(c,{ok:true,finalUrl:companyUrl},detailLink,
   {ok:true,finalUrl:detailUrl},identity({companyName:'株式会社検証',sourceUrl:detailUrl,...data}),mode,{...args,...change});
 const ec=(change={},data={})=>test(change,{telephone:'03-1234-5678',...data},'ec');
 assert.ok(ec());
 for(const patch of [{sourceRunId:'old'},{homeLink:null},{homeLink:{href:entryOrigin+'/',text:'販売店」株式会社検証'}}])assert.equal(ec(patch),null);
 for(const patch of [{address:''},{telephone:''},{conflict:true},{companyName:'株式会社別会社'}])assert.equal(ec({},patch),null);
 assert.ok(test());
 for(const patch of [{sourceRunId:'old'},{entryKey:entryOrigin+'/'},{homeLink:null},{homeLink:{href:entryOrigin+'/partners',text:'株式会社検証'}},{homeLink:{href:entryOrigin+'/',text:'代理店」株式会社検証'}}])
  assert.equal(test(patch),null);
 for(const patch of [{address:''},{conflict:true},{companyName:'株式会社検証別社'}]) assert.equal(test({},patch),null);
 c.operatorIdentityNavigationWitnesses[1].navigationScope=true;
 assert.ok(test(),'独立した上部ナビがあればフッター内のnavもフッター根拠になる');
 c.operatorIdentityNavigationWitnesses[0].footerScope=true;
 assert.equal(test(),null,'同一フッター内のnavだけでは不十分');
 c.operatorIdentityNavigationWitnesses[0].footerScope=false;
 c.operatorIdentityNavigationWitnesses.pop();assert.equal(test(),null);
}
