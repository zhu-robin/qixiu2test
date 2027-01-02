const storageKey='qixiu2test.v2'
const blank=()=>({version:2,history:{},daily:{},session:null})
let data=blank(), bank=[], byId=new Map()
const validAnswer=(q,a)=>q && Array.isArray(a)&&a.length>0&&(q.isMultiple||a.length===1)&&
 new Set(a).size===a.length&&a.every(i=>Number.isInteger(i)&&i>=0&&i<q.options.length)
const correct=(q,a)=>keyOf(a)===q.rightKey
const review=h=>h?.wrong>0&&!h.mastered
function record(q,a,date=new Date()){
 const h=data.history[q.id]??={total:0,right:0,wrong:0,streak:0}
 h.total++
 h.last=a.slice()
 h.time=date?.toISOString()||null
 if(correct(q,a)){h.right++;h.streak++}
 else{h.wrong++;h.streak=0;h.missed=a.slice()}
 h.mastered=h.wrong>0&&h.streak>=3
 if(date){
  schedule(h,correct(q,a),localDay(date))
  const day=new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,10)
  data.daily[day]=(data.daily[day]||0)+1
 }
}
function check(d){
 const obj=x=>x&&Object.getPrototypeOf(x)===Object.prototype
 const int=x=>Number.isSafeInteger(x)&&x>=0
 function need(ok){if(!ok)throw Error('版本、记录格式或题库不匹配')}
 need(obj(d)&&d.version===2&&obj(d.history)&&obj(d.daily))
 for(const k of ['startDay','goal'])if(k in d)need(int(d[k])&&(k==='goal'?d[k]>=10&&d[k]<=500:d[k]<=99999))
 if('auto' in d)need(typeof d.auto==='boolean')
 for(const [id,h] of Object.entries(d.history)){
  const q=byId.get(id)
  need(obj(h))
  for(const k of ['star','guess'])if(k in h)need(typeof h[k]==='boolean')
  if("level" in h)need(int(h.level)&&h.level<=5&&int(h.due)&&int(h.day)&&int(h.first)&&typeof h.guess==="boolean"&&typeof h.star==="boolean")
  need(obj(h)&&validAnswer(q,h.last)&&[h.total,h.right,h.wrong,h.streak].every(int)&&h.total>0&&
   h.total===h.right+h.wrong&&h.streak<=h.right&&h.mastered===(h.wrong>0&&(h.level===undefined?h.streak>=3:h.level>=4))&&
   (h.time===null||typeof h.time==='string'&&new Date(h.time).toISOString()===h.time)&&
   (!h.wrong||validAnswer(q,h.missed)&&!correct(q,h.missed)))
 }
 for(const [day,n] of Object.entries(d.daily))need(/^\d{4}-\d\d-\d\d$/.test(day)&&new Date(day).toISOString().startsWith(day)&&int(n))
 const s=d.session
 if(s!==null){
  need(obj(s)&&Array.isArray(s.ids)&&s.ids.length&&s.ids.every(id=>byId.has(id))&&new Set(s.ids).size===s.ids.length&&
   int(s.pos)&&s.pos<s.ids.length&&[1,5,10,20,50].includes(s.size)&&typeof s.exam==='boolean'&&typeof s.done==='boolean'&&obj(s.picks)&&obj(s.lock))
  if('paused' in s)need(typeof s.paused==='boolean')
  if('fast' in s)need(typeof s.fast==='boolean'&&!(s.fast&&s.exam))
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


function localDay(date=new Date()){
 return Math.floor((+date-date.getTimezoneOffset()*60000)/86400000)
}
function levelOf(h){
 if(!h)return 0
 return h.level??(h.mastered?4:h.streak?2:1)
}
function schedule(h,ok,day){
 const old=h.level??(h.total===1?1:h.wrong&&h.streak>3?4:1)
 h.first??=h.total===1?day:0
 h.star??=false
 h.guess=false
 if(!ok)h.level=1
 else if(old<2)h.level=2
 else if(h.level===undefined)h.level=old
 else if(day>h.day&&day>=h.due)h.level=Math.min(5,old+1)
 else h.level=old
 if(!ok||!h.due||day>=h.due||old<2)h.due=day+[0,0,1,2,7,14][h.level]
 h.day=day
 h.mastered=h.wrong>0&&h.level>=4
}
function uncertain(h,day=localDay()){
 h.guess=true;h.mastered=false;h.level=1;h.day=day;h.due=day
 h.first??=0;h.star??=false
}
const levels=['未学习','需复习','初步掌握','基本掌握','熟练掌握','稳定掌握']
function plan(day=localDay()){
 const index=Math.max(1,day-(data.startDay??day)+1)
 const phase=index<=15?'全题覆盖':index<=35?'错题巩固':index<=55?'专项强化':index<=75?'模拟训练':index<=85?'考前冲刺':'自主复习'
 const goal=data.goal??(index<=15?250:index<=55?250:index<=75?150:100)
 const seen=[],fresh=[],due=[],later=[],retry=[]
 for(const q of bank){
  const h=data.history[q.id]
  if(!h){fresh.push(q);continue}
  if(h.day===day){
   seen.push(q)
   if(h.due<=day)retry.push(q)
  }else if((h.due??0)<=day)due.push(q)
  else later.push(q)
 }
 const rank=q=>{
  const h=data.history[q.id]
  return (h.guess?100:0)+(review(h)?50:0)+Math.min(h.wrong,20)+(h.star?10:0)-levelOf(h)
 }
 due.sort((a,b)=>rank(b)-rank(a))
 later.sort((a,b)=>data.history[a.id].due-data.history[b.id].due)
 const done=seen.length
 const newDone=seen.filter(q=>data.history[q.id].first===day).length
 const remaining=Math.max(0,goal-done)
 const quota=Math.min(fresh.length,remaining,Math.max(0,Math.ceil(goal*.8)-newDone))
 const reviewCount=Math.min(due.length,remaining-quota)
 const list=[]
 // 每组穿插复习和新题，已做题只在需要订正时再次出现。
 while(list.length<Math.max(quota,0)+reviewCount){
  const i=list.length
  const used=Math.floor(i*reviewCount/(quota+reviewCount))
  list.push(Math.floor((i+1)*reviewCount/(quota+reviewCount))>used?due[used]:fresh[i-used])
 }
 list.push(...due.slice(reviewCount),...fresh.slice(quota),...later)
 return {index,phase,goal,done,newDone,due:due.length,retry,
  next:[...retry.slice(0,10),...list.slice(0,remaining),...retry.slice(10)].slice(0,50)}
}
