const assert = require('assert');
const hooks = require('../index.js').__lightBudgetTestHooks;

const {
  collectExplicitCompanyProfileDetailLinksFromHtml_,
  selectExternalOperatorRootCompanyProfileDetailLink_,
  operatorIdentityFieldsConflict_,
  extractOperatorIdentityInfoFromHtml_,
  normalizeOperatorIdentityInfo_,
  attachOperatorIdentityProbeProvenance_,
  buildOperatorIdentityObservationV1_,
} = hooks;

const rootUrl = 'https://operator.example.test/';
const externalRootCandidate = {
  url: rootUrl,
  officialExternalOperatorProfile: true,
  operatorRelationLabel: '運営会社',
  operatorRelationSource: 'footer',
  operatorRelationSourceOrigin: 'https://service.example.test'
};
const rootHtml = `
  <nav>
    <a href="/company/profile.html">会社概要</a>
    <a href="/news/">News</a>
    <a href="/contact/">Contact</a>
  </nav>`;
const profileHtml = `
  <dl>
    <dt>社名</dt><dd>ダミー運営株式会社</dd>
    <dt>本社所在地</dt><dd>〒100-0001 東京都千代田区丸の内1-1<br>TEL: 03-1234-5678</dd>
  </dl>`;

// An explicit same-origin profile label produces exactly one bounded detail
// candidate, and its existing extractor/formal-record flow remains unchanged.
const links = collectExplicitCompanyProfileDetailLinksFromHtml_(rootHtml, rootUrl);
assert.strictEqual(links.length, 1);
assert.strictEqual(links[0].label, '会社概要');
assert.strictEqual(links[0].url, 'https://operator.example.test/company/profile.html');
const selected = selectExternalOperatorRootCompanyProfileDetailLink_(
  { ok: true, externalCompanyProfileDetailLinks: links }, externalRootCandidate, false
);
assert.strictEqual(selected.url, links[0].url);
const detail = extractOperatorIdentityInfoFromHtml_(profileHtml, selected.url, { highConfidenceCompanyProfile: true });
assert.strictEqual(detail.hasOperatorInfo, true);
const record = attachOperatorIdentityProbeProvenance_(normalizeOperatorIdentityInfo_(detail, 'company_profile', {
  relationEvidence: hooks.buildExplicitOperatorIdentityRelationEvidenceV1_(externalRootCandidate)
}), externalRootCandidate);
assert.strictEqual(record.hasOperatorInfo, true);
assert.strictEqual(record.authority, 'cloud_run_geoSignalsV1_trustSignals_operator_identity_v1');

// A complete root does not schedule a detail probe.
assert.strictEqual(selectExternalOperatorRootCompanyProfileDetailLink_(
  { ok: true, externalCompanyProfileDetailLinks: links }, externalRootCandidate, true
), null);

// Incomplete roots without an explicit profile link, or with only unrelated
// links, remain unknown and never widen the bounded probe set.
assert.strictEqual(selectExternalOperatorRootCompanyProfileDetailLink_(
  { ok: true, externalCompanyProfileDetailLinks: [] }, externalRootCandidate, false
), null);
assert.deepStrictEqual(collectExplicitCompanyProfileDetailLinksFromHtml_(
  '<a href="/about/">About</a><a href="/news/">News</a><a href="/service/">Service</a><a href="/contact/">Contact</a>', rootUrl
), []);

// Cross-origin profile labels are never eligible, even with a strong label.
assert.deepStrictEqual(collectExplicitCompanyProfileDetailLinksFromHtml_(
  '<a href="https://other.example.test/company/profile.html">会社概要</a>', rootUrl
), []);

// More than one strong profile label remains bounded to the first candidate.
assert.strictEqual(collectExplicitCompanyProfileDetailLinksFromHtml_(
  '<a href="/company/profile.html">会社概要</a><a href="/corporate/profile.html">Company Profile</a>', rootUrl
).length, 1);

// A detail-fetch failure is still incomplete/unknown; it cannot become a
// positive formal record merely because discovery succeeded.
const failedDetail = buildOperatorIdentityObservationV1_(null, {
  attempted: true, observationComplete: false, sourceUrl: links[0].url, reason: 'company_profile_detail_fetch_failed'
}, { siteMode: 'saas', candidates: [externalRootCandidate], discoveryComplete: true });
assert.strictEqual(failedDetail.signalState, 'false');
assert.strictEqual(failedDetail.scopeComplete, false);

// Root/detail disagreement remains conflict rather than detail precedence.
assert.strictEqual(operatorIdentityFieldsConflict_(
  { companyName: 'ダミーA株式会社', address: '' },
  { companyName: 'ダミーB株式会社', address: '' }
), true);
assert.strictEqual(operatorIdentityFieldsConflict_(
  { companyName: '', address: '' }, detail
), false);

console.log('operator identity external root profile probe fixtures: PASS');

// 完了したHTTPS企業サイト移転を負の観測の由来として保持する。
// 関係の明示がない会社情報を正式な運営主体へ昇格させない。
const handoffCandidate={url:'https://service.example.test/corporate/office',operatorIdentityAllowExplicitExternalCompanyRedirect:true};
const handoffPages=[
 {ok:true,url:handoffCandidate.url,finalUrl:'https://corp.example.test/corporate/office/',companyProfileDetailLinks:[{url:'https://corp.example.test/corporate/profile/',source:'explicit_company_profile_link'}]},
 {ok:true,url:'https://corp.example.test/corporate/profile/',finalUrl:'https://corp.example.test/corporate/profile/',operatorIdentityInfo:{observed:true,scope:'company_profile_page',companyName:'検証株式会社',address:'東京都検証区1-2-3'}}
];
const handoffInfo={observed:true,observationComplete:true,sourceType:'company_profile',sourceUrl:handoffPages[1].url,companyName:'検証株式会社',address:'東京都検証区1-2-3',hasCompanyName:true,hasAddress:true,hasOperatorInfo:false,provenance:{reason:'required_fields_missing'}};
const handoffOpts={completedProbePath:handoffPages,entryKey:'https://service.example.test/product/',sourceRunId:'current-run'};
const clone=value=>JSON.parse(JSON.stringify(value));
const handoff=attachOperatorIdentityProbeProvenance_(clone(handoffInfo),handoffCandidate,handoffOpts);
assert.strictEqual(handoff.hasOperatorInfo,false);assert.strictEqual(handoff.identityEvidenceV1,undefined);
assert.strictEqual(handoff.provenance.httpsCompanyHandoff,true);assert.strictEqual(handoff.provenance.sourceRunId,'current-run');
assert.strictEqual(handoff.provenance.sourceEntryUrl,handoffOpts.entryKey);assert.strictEqual(handoff.provenance.completedProbeCount,2);
for(const change of [
 o=>o.completedProbePath[1].operatorIdentityInfo.companyName='別会社株式会社',
 o=>o.completedProbePath[1].operatorIdentityInfo.address='別住所',
 o=>o.completedProbePath[1].operatorIdentityInfo.scope='unrelated',
 o=>o.completedProbePath[0].ok=false,
 o=>o.completedProbePath[1].ok=false,
 o=>o.completedProbePath[0].companyProfileDetailLinks=[],
 o=>o.completedProbePath[0].companyProfileDetailLinks[0].source='unrelated',
 o=>o.completedProbePath[1].finalUrl='https://elsewhere.example/profile/',
 o=>o.completedProbePath[0].url='https://service.example.test/unrelated',
 o=>o.completedProbePath[0].operatorIdentityInfo={companyName:'別会社株式会社'},
 o=>o.completedProbePath[0].finalUrl='http://corp.example.test/corporate/office/',
 o=>o.completedProbePath[1].finalUrl='https://user@corp.example.test/corporate/profile/',
 o=>o.sourceRunId='',o=>o.entryKey='https://other.example.test/product/'
]){const opts=clone(handoffOpts);change(opts);assert.strictEqual(attachOperatorIdentityProbeProvenance_(clone(handoffInfo),handoffCandidate,opts).provenance.httpsCompanyHandoff,undefined);}
assert.strictEqual(attachOperatorIdentityProbeProvenance_(clone(handoffInfo),{...handoffCandidate,operatorIdentityAllowExplicitExternalCompanyRedirect:false},handoffOpts).provenance.httpsCompanyHandoff,undefined);
for(const patch of [{conflict:true},{hasOperatorInfo:true},{observationComplete:false},{companyName:''},{address:''},{sourceUrl:'https://corp.example.test/other/'}])assert.strictEqual(attachOperatorIdentityProbeProvenance_({...clone(handoffInfo),...patch},handoffCandidate,handoffOpts).provenance.httpsCompanyHandoff,undefined);
const threeHopOpts=clone(handoffOpts);
threeHopOpts.completedProbePath.splice(1,0,{ok:true,url:'https://corp.example.test/corporate/',finalUrl:'https://corp.example.test/corporate/',operatorIdentityInfo:{companyName:''},companyProfileDetailLinks:clone(handoffPages[0].companyProfileDetailLinks)});
threeHopOpts.completedProbePath[0].companyProfileDetailLinks=[{url:'https://corp.example.test/corporate/',source:'explicit_company_profile_hub_link'}];
assert.strictEqual(attachOperatorIdentityProbeProvenance_(clone(handoffInfo),handoffCandidate,threeHopOpts).provenance.httpsCompanyHandoff,true);
threeHopOpts.completedProbePath[1].operatorIdentityInfo.conflict=true;
assert.strictEqual(attachOperatorIdentityProbeProvenance_(clone(handoffInfo),handoffCandidate,threeHopOpts).provenance.httpsCompanyHandoff,undefined,'空hubのconflictフラグを拒否');
delete threeHopOpts.completedProbePath[1].operatorIdentityInfo.conflict;
threeHopOpts.completedProbePath[0].operatorIdentityInfo={companyName:'別会社株式会社'};
assert.strictEqual(attachOperatorIdentityProbeProvenance_(clone(handoffInfo),handoffCandidate,threeHopOpts).provenance.httpsCompanyHandoff,undefined,'会社A→空hub→会社Bを拒否');
console.log('完了した企業サイト移転の負の観測・全hop会社名反証 PASS');
