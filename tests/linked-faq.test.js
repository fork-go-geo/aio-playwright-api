const assert=require('node:assert/strict')
const h=require('../index.js').__lightBudgetTestHooks
const origin='https://example.com',href='https://example.org/questions'
async function check(url,hasAnswer,expected){
 let closed=false
 const page={goto:async()=>({status:()=>200}),url:()=>url,close:async()=>{},evaluate:async()=>({url,readyState:'complete',mainContentObserved:true,mainTextLength:550,faqDetector:{mainObserved:true,faqHeading:true,pairCount:hasAnswer?1:0}})}
 const ctx={browser:()=>({newContext:async()=>({route:async()=>{},newPage:async()=>page,close:async()=>{closed=true}})})}
 const result=await h.linkedFaqEvidenceV2_({url:origin+'/',checked:true,renderComplete:true,frameComplete:true,faqLinks:[{text:'FAQ',href:origin+'/support'},{text:'よくあるご質問',href}]},origin,ctx,null,{value:false,candidates:{discoveredCount:2}})
 assert.equal(closed,true)
 assert.equal(!!result,expected)
}
;(async()=>{await check(href,true,true);await check(href+'?disp&r=12345',true,true);await check(href+'/sorry',true,false);await check(href,false,false);await check(origin,true,false);console.log('PASS')})().catch(e=>{console.error(e);process.exitCode=1})
