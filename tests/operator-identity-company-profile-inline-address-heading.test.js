const assert = require('assert');
const hooks = require('../index.js').__lightBudgetTestHooks;

const parseProfile = html => hooks.extractOperatorIdentityInfoFromHtml_(html,
  'https://brand.fixture.invalid/company/', {
    highConfidenceCompanyProfile: true,
    selectedOperatorIdentityHub: true
  });

const companyRow = '<table><tr><th>会社名</th><td>架空運営株式会社</td></tr></table>';
const inlineAddress = '〒000-0000 架空県架空市1-2-3';

const complete = parseProfile(`<main>${companyRow}<h3>本社 ${inlineAddress}</h3></main>`);
assert.strictEqual(complete.hasCompanyName, true);
assert.strictEqual(complete.hasAddress, true);
assert.strictEqual(complete.hasOperatorInfo, true);
assert.ok(complete.evidenceLabels.includes('本社'));

const absent = parseProfile(`<main>${companyRow}<h3>本社</h3></main>`);
assert.strictEqual(absent.hasAddress, false);
assert.strictEqual(absent.hasOperatorInfo, false);

const unlabeled = parseProfile(`<main>${companyRow}<p>${inlineAddress}</p></main>`);
assert.strictEqual(unlabeled.hasAddress, false, 'an unlabeled address-like string must not become a formal field');
assert.strictEqual(unlabeled.hasOperatorInfo, false);

const normalized = hooks.normalizeOperatorIdentityInfo_(complete, 'company_profile', {
  relationEvidence: hooks.buildExplicitOperatorIdentityRelationEvidenceV1_({
    url: 'https://brand.fixture.invalid/company/', officialSameOriginOperatorProfile: true,
    operatorRelationLabel: '運営会社', operatorRelationSource: 'explicit_body_company_profile_relation',
    operatorRelationSourceOrigin: 'https://brand.fixture.invalid'
  })
});
assert.strictEqual(hooks.isFormalOperatorIdentityRecord_(normalized), true);

console.log(JSON.stringify({
  pass: true,
  fixture: 'operator_identity_company_profile_inline_address_heading_v1',
  cases: { inlineHeading: true, addressAbsent: true, unlabeledAddressRejected: true, formalRecord: true }
}));

// Explicit profile headings can own one inseparable legal-name/postal block.
const profileBlock='<section><h2>会社概要</h2><div><p>架空合同会社 部門名<br>〒100-0001<br>東京都千代田区架空1-2-3</p></div></section>';
const block=parseProfile('<main>'+profileBlock+'</main>');
assert.equal(block.companyName,'架空合同会社 部門名');
assert.equal(block.address,'〒100-0001 東京都千代田区架空1-2-3');
assert.equal(block.hasOperatorInfo,true);
for(const html of [
 profileBlock.replace('会社概要','店舗一覧'),
 profileBlock.replace('架空合同会社 部門名','店舗名'),
 profileBlock.replace('〒100-0001<br>',''),
 '<footer>'+profileBlock+'</footer>',
 '<nav>'+profileBlock+'</nav>',
 '<div hidden>'+profileBlock+'</div>',
 profileBlock+profileBlock.replace('架空合同会社','別合同会社'),
 profileBlock.replace('</div>','<p>別合同会社<br>〒100-0001<br>東京都千代田区架空4-5</p></div>'),
 profileBlock.replace('架空合同会社 部門名','<a href="/company">架空合同会社 部門名</a>')
]) assert.equal(parseProfile(html).hasOperatorInfo,false,html);

// 同一の会社概要リスト内に限定し、本社と他拠点を連結しない。
const nameItem='<li><p>会社名</p><div><p>株式会社 架空運営</p></div></li>';
const officeItem='<li><p>会社所在地</p><div><div><p>東京本社</p><p>〒100-0001 東京都千代田区千代田1-1</p></div><div><p>大阪支社</p><p>大阪府大阪市中央区1-1</p></div></div></li>';
const grouped='<ul>'+nameItem+officeItem+'</ul>';
assert.strictEqual(parseProfile(grouped).address,'〒100-0001 東京都千代田区千代田1-1');
for(const invalid of [grouped+grouped,'<nav>'+grouped+'</nav>',grouped.replace('東京本社','導入事例'),grouped.replace('</li><li>','</li></ul><ul><li>'),grouped.replace('<p>東京本社','<p hidden>東京本社')]){
 assert.strictEqual(parseProfile(invalid).hasOperatorInfo,false);
}
const seller='<p><strong>販売事業者名</strong><br>株式会社架空</p><p><strong>販売事業者所在地</strong><br>東京都千代田区千代田1-1</p>';
const legalPage=body=>hooks.extractLegalOperatorInfoFromHtml_('<title>特定商取引法に基づく表記</title>'+body,'https://fixture.invalid/trade/');
assert.strictEqual(legalPage(seller).address,'東京都千代田区千代田1-1');
assert.strictEqual(legalPage(seller).hasOperatorInfo,false);
for(const invalid of [seller+seller,seller.replace('</p><p>','</p><p>他社</p><p>'),'<footer>'+seller+'</footer>']){
 assert.strictEqual(legalPage(invalid).hasAddress,false);
}
