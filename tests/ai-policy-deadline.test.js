'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../index.js'),'utf8');
const hooks=require('../index.js').__lightBudgetTestHooks;
const origin='https://fixture.invalid';
async function observe(available,delay,auth=null,status=404,body=null,redirected=false) {
  let calls=0;
  const ctx={URL,Date,fetch:()=>{throw Error('経路外の取得')},AbortController,setTimeout,clearTimeout,
    LIGHT_CORE_RESPONSE_RESERVE_MS:11000,getLightBudgetRemainingMs_:(budget,reserve)=>budget.deadlineAt-Date.now()-reserve,
    buildAiPolicyTrustSignalV1_:hooks.buildAiPolicyTrustSignalV1_,
    fetchPublicSiteTextV1_:async(url,opts)=>{
      calls++;
      assert.equal(opts.policyStatusOnly,!auth);
      if(body!==null) return {url,redirected,status,ok:status===200,headers:{get:()=>'text/plain'},text:async()=>body};
      return new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>resolve({ok:false,status}),delay);
        opts.signal.addEventListener('abort',()=>{clearTimeout(timer);reject(Error('request_aborted'));},{once:true});
      });
    }};
  vm.runInNewContext(src.slice(src.indexOf('async function collectAiPolicyTrustSignalV1_('),src.indexOf('function attachAiPolicyTrustSignalToGeoSignalsV1_')),ctx);
  const out=await ctx.collectAiPolicyTrustSignalV1_(origin,1500,auth,{sourceRunId:'local',lightBudget:{deadlineAt:Date.now()+11000+available}});
  assert.equal(calls,available>0?3:0,'再試行しない');
  return out;
}
// 公開AI方針のエラー応答は本文が停止しても受信済みのHTTP状態を失わない。
async function stalledBody(status,policy,peer='93.184.216.34'){
  const https=require('node:https'),{EventEmitter}=require('node:events');
  const original=https.request,controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),80);
  let attempts=0;
  https.request=(_options,onResponse)=>{
    attempts++;
    const req=new EventEmitter();
    req.destroy=()=>{};
    req.end=()=>onResponse(Object.assign(new EventEmitter(),{
      statusCode:status,headers:{},socket:{remoteAddress:peer},destroy(){},resume(){}
    }));
    return req;
  };
  try{
    return await hooks.fetchValidatedTextResponseV1_(origin+'/llms.txt',{
      signal:controller.signal,policyStatusOnly:policy,
      dnsLookup:(_host,_options,cb)=>cb(null,[{address:'93.184.216.34',family:4}])
    });
  }finally{
    clearTimeout(timer);
    https.request=original;
    assert.equal(attempts,1);
  }
}
(async()=>{
  for(const status of [404,410,403,429,503]){
    const result=await stalledBody(status,true);
    assert.equal(result.status,status);
    assert.equal(result.ok,false);
  }
  await assert.rejects(stalledBody(200,true),/request_aborted/);
  await assert.rejects(stalledBody(404,false),/request_aborted/);
  await assert.rejects(stalledBody(404,true,'127.0.0.1'),/connected_peer_mismatch/);

  for(const [body,status,redirect,expected] of [['# Heading',200,false,true],['# Heading',200,true,false],
    ['# Heading'+' '.repeat(120000),200,false,false],['# Error',200,false,false],['',404,false,true],['',403,false,false]]){
    const result=await observe(8000,0,null,status,body,redirect);
    assert.equal(!!result.llmsTxt.directComplete,expected);
  }
  const [slow,limited,expired,denied,authenticated,late]=await Promise.all([
    observe(8000,1800),observe(120,500),observe(0,10),observe(8000,5,null,403),observe(8000,1800,{}),observe(8000,4500)
  ]);
  assert.equal(slow.llmsTxt.status,'not_found');
  assert.equal(slow.llmsFullTxt.status,'not_found');
  assert.equal(denied.llmsTxt.status,'access_denied');
  for(const failed of [limited,expired,authenticated,late]){
    assert.equal(failed.observationComplete,false);
    assert.equal(failed.llmsTxt.status,'timeout');
  }
  console.log('AI方針の残時間、認証、拒否、上限の試験に合格');
})().catch(e=>{console.error(e);process.exitCode=1;});
