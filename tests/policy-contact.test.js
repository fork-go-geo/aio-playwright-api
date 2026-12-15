const assert = require('node:assert/strict');
const h = require('../index.js').__lightBudgetTestHooks;
const entry = 'https://example.org/', url = entry+'policy/';
const link = {href:'/policy/',text:'個人情報保護に関する基本方針等'};
const parse = (s,mode='corporate') => h.parseSubpageJsonLdLightHtml(url,url,200,
  '<title>個人情報保護方針</title><body><p>■問合せ先</p><p>内部統制室<br>'+s+'</p></body>',mode);
(async()=>{
  for(const mode of ['corporate','saas','shop_facility','media','ec']){
    const page=parse('TEL：０３－１２３４－５６７８<br>FAX: 03-1234-9999',mode);
    assert.deepEqual(await h.observePolicyContactV1_(entry,link,[page],mode),{scope:'privacy_contact',telephone:'0312345678',sourceUrl:url});
    assert.equal(page.contactSignals,null);
  }
  for(const text of ['FAX: 03-1111-2222','パスワード<br>TEL: 0120-123456','<footer>TEL: 0120-123456</footer>','<span hidden>TEL: 0120-123456</span>']){
    assert.equal(parse(text).policyContactV1,null);
  }
  for(const href of ['//other.example/policy/','https://user@example.org/policy/','/policy/?id=123','/privacy.pdf','#here']){
    assert.equal(h.policyContactUrlV1_({...link,href},entry),null);
  }
  assert.equal(await h.observePolicyContactV1_(entry,link,[{url,ok:false}],'media'),null);
  console.log('個人情報窓口の分離・同一オリジン・全サイト種別 PASS');
})().catch(e=>{console.error(e);process.exitCode=1;});
