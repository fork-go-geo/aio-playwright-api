const assert=require('node:assert/strict'),vm=require('node:vm');
const source=require('node:fs').readFileSync(require.resolve('../index.js'),'utf8');
const start=source.indexOf('  const RSS_HARD_LIMIT =');
assert(start>0);
const check=vm.runInNewContext('(function(process,global,scrapeCache,res){'+source.slice(start,source.indexOf('  let browser = null;',start))+'return 200;})');
for(const [before,after,gc,expected] of [[99,99,true,200],[101,90,true,200],[101,101,true,503],[101,101,false,503]]){
 let n=0,ran=0;
 const cache=new Map([['old',{}]]);
 const result=check({env:{RSS_HARD_LIMIT:'100'},memoryUsage:()=>({rss:n++?after:before})},gc?{gc(){ran++}}:{},cache,{status:code=>({json:()=>code})});
 assert.equal(result,expected);assert.equal(ran,Number(gc&&before>100));assert.equal(cache.size,Number(before<=100));
}
