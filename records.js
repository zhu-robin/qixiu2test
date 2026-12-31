const storageKey='qixiu2test.v2'
const blank=()=>({version:2,history:{},daily:{},session:null})
let data=blank(), bank=[], byId=new Map()
const validAnswer=(q,a)=>q && Array.isArray(a)&&a.length>0&&(q.isMultiple||a.length===1)&&
 new Set(a).size===a.length&&a.every(i=>Number.isInteger(i)&&i>=0&&i<q.options.length)
const correct=(q,a)=>keyOf(a)===q.rightKey
const review=h=>h?.wrong>0&&h.streak<3
function record(q,a,date=new Date()){
 const h=data.history[q.id]??={total:0,right:0,wrong:0,streak:0}
 h.total++
 h.last=a.slice()
 h.time=date?.toISOString()||null
 if(correct(q,a)){h.right++;h.streak++}
 else{h.wrong++;h.streak=0;h.missed=a.slice()}
 h.mastered=h.wrong>0&&h.streak>=3
 if(date){
  const day=new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,10)
  data.daily[day]=(data.daily[day]||0)+1
 }
}
function check(d){
 const obj=x=>x&&Object.getPrototypeOf(x)===Object.prototype
 const int=x=>Number.isSafeInteger(x)&&x>=0
 function need(ok){if(!ok)throw Error('版本、记录格式或题库不匹配')}
 need(obj(d)&&d.version===2&&obj(d.history)&&obj(d.daily))
 for(const [id,h] of Object.entries(d.history)){
  const q=byId.get(id)
  need(obj(h)&&validAnswer(q,h.last)&&[h.total,h.right,h.wrong,h.streak].every(int)&&h.total>0&&
   h.total===h.right+h.wrong&&h.streak<=h.right&&h.mastered===(h.wrong>0&&h.streak>=3)&&
   (h.time===null||typeof h.time==='string'&&new Date(h.time).toISOString()===h.time)&&
   (!h.wrong||validAnswer(q,h.missed)&&!correct(q,h.missed)))
 }
 for(const [day,n] of Object.entries(d.daily))need(/^\d{4}-\d\d-\d\d$/.test(day)&&new Date(day).toISOString().startsWith(day)&&int(n))
 const s=d.session
 if(s!==null){
  need(obj(s)&&Array.isArray(s.ids)&&s.ids.length&&s.ids.every(id=>byId.has(id))&&new Set(s.ids).size===s.ids.length&&
   int(s.pos)&&s.pos<s.ids.length&&[1,5,10,20,50].includes(s.size)&&typeof s.exam==='boolean'&&typeof s.done==='boolean'&&obj(s.picks)&&obj(s.lock))
  const ids=new Set(s.ids)
  for(const [id,a] of Object.entries(s.picks))need(ids.has(id)&&validAnswer(byId.get(id),a)&&(!s.done||s.lock[id]))
  for(const [id,v] of Object.entries(s.lock))need(ids.has(id)&&v===true&&s.picks[id]&&d.history[id]&&(!s.exam||s.done))
 }
 return d
}
function restore(){
 const raw=localStorage.getItem(storageKey)
 if(raw){data=check(JSON.parse(raw));return}
 const legacy=v=>{try{return JSON.parse(localStorage.getItem('autoQuizAnswers_v'+v))?.answers||{}}catch{return {}}}
 const old=legacy(2), recent=legacy(3)
 for(const q of bank){
  const a=recent[q.id]??(q.code?old[q.code]:null)
  if(validAnswer(q,a))record(q,a,null)
 }
 save()
}
function grade(id){
 const s=data.session
 if(!s.lock[id]&&s.picks[id]){
  record(byId.get(id),s.picks[id])
  s.lock[id]=true
 }
}
function sample(pool,n,random){
 const list=pool.map(q=>q.id)
 if(random)shuffle(list)
 return list.slice(0,n)
}
