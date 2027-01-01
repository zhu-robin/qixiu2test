const fs=require('node:fs'),assert=require('node:assert/strict')
eval(['bank.js','records.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n')+`
bank=Array.from({length:2855},(_,i)=>({id:'q'+i,options:['A','B'],rightKey:'0'}))
byId=new Map(bank.map(q=>[q.id,q]))
const q=bank[0],day=20000
const date=n=>new Date((day+n)*86400000+3600000*12)
const play=(n,ok=true)=>record(q,[ok?0:1],date(n))
data.startDay=day
play(0,false)
const h=data.history.q0
for(const [n,level] of [[0,2],[0,2],[1,3],[2,3],[3,4],[9,4],[10,5]]){
 play(n);assert.equal(h.level,level);check(data)
}
assert(h.mastered)
uncertain(h,day+10);assert(review(h));assert.equal(plan(day+10).retry.length,1)
play(10,false);assert.equal(h.level,1)
assert.equal(plan(day+10).done,1)
const old=JSON.parse(JSON.stringify(data))
for(const k of ['level','star','guess','due','first','day'])delete old.history.q0[k]
delete old.startDay
check(old)
assert.throws(()=>check({...data,goal:0}))
data=blank();data.startDay=day
for(let n=0;n<15;n++){
 let p=plan(day+n)
 while(p.next.length){
  assert(p.next.length<=50)
  assert.equal(new Set(p.next).size,p.next.length)
  for(const question of p.next)record(question,[0],date(n))
  p=plan(day+n)
 }
 assert.equal(p.done,250)
}
assert.equal(Object.keys(data.history).length,2855)
check(data)
console.log('PASS 15-day coverage, spaced levels, legacy data, retry, unique quota')
`)
