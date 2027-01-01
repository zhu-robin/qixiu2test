const $=id=>document.getElementById(id)
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const rate=(a,b)=>b?(100*a/b).toFixed(1)+'%':'暂无数据'
const type=q=>q.isJudge?'判断':q.isMultiple?'多选':'单选'
const point=q=>labels.points[q.knowledge]||q.knowledge||'未标注'
const modules=q=>[...new Set(q.sources.map(s=>labels.modules[q.code||q.id]||s))]
const letters=a=>a?.map(i=>'ABCDEF'[i]).sort().join('、')||'未答'
const unique=a=>[...new Set(a)]
const btn=(action,title,cls='',arg='',disabled=false)=>`<button data-act="${action}" data-arg="${arg}" class="${cls}" ${disabled?'disabled':''}>${title}</button>`
const select=(id,name,opts)=>`<label>${name}<select id="${id}">${opts.map(x=>`<option>${esc(x)}</option>`).join('')}</select></label>`
let active=false,blocked=false
function save(){
 try{if(blocked)throw Error();localStorage.setItem(storageKey,JSON.stringify(data))}
 catch{$('notice').textContent='无法保存进度，请导出备份并检查浏览器存储。'}
}
function summary(list){
 let total=0,right=0,count=0,wrong=0
 for(const q of list){
  const h=data.history[q.id]
  if(h){count++;total+=h.total;right+=h.right;if(review(h))wrong++}
 }
 return {total,right,count,wrong,accuracy:rate(right,total)}
}
let advance
function dashboard(h){
 const p=plan(),s=data.session,resume=s&&!s.done
 const pct=Math.min(100,Math.floor(100*p.done/p.goal))
 const count=fn=>bank.filter(q=>fn(data.history[q.id])).length
 return `<section class="hero"><div><div class="phase">第${p.index}天 · ${p.phase} · 目标210分</div>
 <h2>今日训练</h2>
 <div class="desc">新题 ${p.newDone}　复习 ${p.done-p.newDone}　待订正 ${p.retry.length}</div>
 ${resume?btn('resume','继续练习 · 第 '+(s.pos+1)+' 题  →','launch'):p.next.length?btn('today','开始训练 · '+p.next.length+' 题  →','launch'):btn('stats','今日完成 · 查看统计','launch')}
 </div><div class="dial" style="--fill:${pct*3.6}deg"><div><b>${p.done}</b><span>/ ${p.goal} 题</span></div></div>
 <div class="herofoot"><span>每题每天计一次 · 到期未练 ${p.due} 题</span>${btn('settings','计划设置')}</div></section>
 <section class="overview"><div class="metrics"><b>题库进度</b><span>${h.count} / ${bank.length}　${rate(h.count,bank.length)}</span></div>
 <progress value="${h.count}" max="${bank.length}"></progress>
 <div class="metrics"><div>累计正确率<b>${h.accuracy}</b></div><div>待复习错题<b>${h.wrong}</b></div><div>稳定掌握<b>${count(x=>x?.level===5)}</b></div></div></section>
 <div class="tools">${btn('wrong','错题本 · '+h.wrong)}${btn('special','蒙对 · '+count(x=>x?.guess),'','guess') }${btn('special','收藏 · '+count(x=>x?.star),'','star') }${btn('stats','学习报告')}</div>`
}
function settings(){
 popup(`<h2>85 天训练计划</h2><label>每天练习的不同题数（10–500）<input id="goal" type="number" min="10" max="500" value="${plan().goal}"></label>
 <label>起始日期<input type="date" id="since" max="${dateLabel(localDay())}" value="${dateLabel(data.startDay??localDay())}"></label>
 <p>第 1–15 天覆盖全库，16–35 天巩固错题，36–55 天专项强化，56–75 天模拟，最后 10 天冲刺。按起始日期计算，非官方倒计时。</p>
 <p>自动目标依次为 250、250、250、150、100 题。每日新题优先占八成，剩余名额按到期情况补足。每组最多 50 题。</p>
 ${btn('setGoal','保存固定目标','primary')} ${btn('resetGoal','使用自动目标')}`)
}
function dateLabel(n){return new Date(n*86400000).toISOString().slice(0,10)}
function quick(list){
 if(!list.length)return alert('暂无符合条件的题目')
 if(data.session&&!data.session.done&&!confirm('替换未完成的练习？已确认的记录会保留。'))return
 data.session={ids:list.slice(0,50).map(q=>q.id),exam:false,fast:true,size:1,pos:0,picks:{},lock:{},done:false}
 show()
}
function feedback(id,i){
 const h=data.history[id]
 return `<div class="row"><small>${levels[levelOf(h)]}</small>${correct(byId.get(id),data.session.picks[id])?btn('guess',h.guess?'已加入复习':'蒙对了','',i,h.guess):''}${btn('star',h.star?'★ 已收藏':'☆ 收藏','',i)}</div>`
}
function confirmOne(i){
 const s=data.session,id=s.ids[i]
 if(s.lock[id])return
 grade(id);s.pos=i;show(false)
 if(s.fast&&data.auto&&s.size===1&&i+1<s.ids.length&&correct(byId.get(id),s.picks[id])){
  advance=setTimeout(()=>{if(active&&data.session===s&&!s.done&&s.pos===i&&!$('dialog').open)act('next')},1500)
 }
}

function home(){
 clearTimeout(advance);document.body.classList.remove('playing')
 if(data.startDay==null)data.startDay=localDay()
 active=false
 const h=summary(bank)
 $('app').innerHTML=`${dashboard(h)}<section><h2>自选练习</h2><div class="grid">
 ${select('feedback','反馈方式',['练习模式','模拟测试','极速刷题'])}
 ${select('scope','练习范围',['全部题库','待复习错题','未答题','历史错题','顽固错题','蒙对的题','我的收藏','到期复习'])}
 ${select('module','专业模块 / 工作表',['全部',...unique(bank.flatMap(modules))])}
 <div id="points"></div>
 ${select('kind','题型',['全部','单选','多选','判断'])}
 ${select('order','抽题顺序',['顺序','随机'])}
 ${select('amount','题目数量',['20','50','100','全部','自定义'])}
 ${select('size','每页题数',[1,5,10,20,50])}
 <label hidden id="customLabel">自定义题数<input id="custom" type="number" min="1" value="30"></label></div>
 <p id="available"></p><div class="row">${btn('start','开始练习','primary')}${data.session?btn('resume',data.session.done?'回看结果':'继续练习'):''}</div></section>
 <section class="row">${btn('csv','导出错题 CSV')}${btn('backup','备份 JSON')}${btn('restore','恢复数据')}${btn('clear','清空记录','bad')}</section>
 <footer>仅保存在本浏览器。更换设备前请备份。模块未配置时按工作表显示。</footer>`
 updatePoints();countPool();scrollTo(0,0)
}
function modulePool(){return bank.filter(q=>!$('module').selectedIndex||modules(q).includes($('module').value))}
function updatePoints(){$('points').innerHTML=select('point','知识点',['全部',...unique(modulePool().map(point))])}
function pool(){
 return modulePool().filter(q=>{
  const h=data.history[q.id]
  return (!$('point').selectedIndex||point(q)===$('point').value)&&(!$('kind').selectedIndex||type(q)===$('kind').value)&&
  [true,review(h),!h,h?.wrong,review(h)&&h.wrong>=3,h?.guess,h?.star,h&&(h.due??0)<=localDay()][$('scope').selectedIndex]
 })
}
function countPool(){
 $('customLabel').hidden=$('amount').value!=='自定义'
 $('available').textContent='符合条件 '+pool().length+' 题，数量不足时取全部。'
}
function start(){
 const list=pool(),v=$('amount').value,n=v==='全部'?list.length:Number(v==='自定义'?$('custom').value:v)
 if(!list.length)return alert('当前范围没有题目')
 if(!Number.isSafeInteger(n)||n<1)return alert('请输入正整数')
 if(data.session&&!data.session.done&&!confirm('替换上次练习？已确认的成绩会保留。'))return
 data.session={ids:sample(list,n,!!$('order').selectedIndex),exam:$('feedback').selectedIndex===1,fast:$('feedback').selectedIndex===2,size:+$('size').value,pos:0,picks:{},lock:{},done:false}
 show()
}
function question(id,i){
 const s=data.session,q=byId.get(id),a=s.picks[id]||[],locked=s.done||s.lock[id]
 return `<section id="item${i}"><small>第 ${i+1} 题 · ${type(q)}　${esc(point(q))}</small>
 <h2 style="white-space:pre-wrap">${esc(q.title)}</h2>
 ${q.options.map((v,j)=>`<button class="option ${a.includes(j)?'selected':''}" data-act="pick" data-arg="${i},${j}" aria-pressed="${a.includes(j)}" ${locked||!v?'disabled':''}>${'ABCDEF'[j]}　${esc(v||"原表选项为空")}</button>`).join('')}
 ${locked?`<p class="${correct(q,a)?'good':'bad'}">${!a.length?'未答':correct(q,a)?'正确':'错误'} · 你的答案 ${letters(a)} · 标准答案 ${letters(q.right)}</p>`:s.exam?'交卷后显示答案':btn('grade','确认答案','primary',i,!a.length)}${s.lock[id]?feedback(id,i):''}</section>`
}
function show(jump=true){
 clearTimeout(advance);document.body.classList.add("playing");active=true
 const s=data.session,n=s.ids.length,k=s.pos-s.pos%s.size,graded=Object.keys(s.lock),right=graded.filter(id=>correct(byId.get(id),s.picks[id])).length
 $('app').innerHTML=`<section><h2>${s.done?'本次成绩':s.exam?'模拟测试':s.fast?'极速刷题':'练习模式'} · 已选 ${Object.keys(s.picks).length} / ${n}</h2>
 ${s.exam&&!s.done?'交卷前可修改选择':`正确 ${right} · 错误 ${graded.length-right} · 未确认 ${n-graded.length} · 正确率 ${rate(right,s.done?n:graded.length)}`}
 <div class="row">${select('pages','每页题数',[1,5,10,20,50])}${btn('home','返回首页')}${s.fast&&!s.done&&s.size===1?btn('auto',data.auto?'答对自动跳题：开':'答对自动跳题：关'):''}${s.done?btn('today','下一组训练','primary'):''}</div></section>
 ${s.ids.slice(k,k+s.size).map((id,i)=>question(id,i+k)).join('')}
 <nav>${btn('prev',s.size===1?'上题':'上一页','','',!k)}${btn('card','答题卡 '+(k/s.size+1)+'/'+Math.ceil(n/s.size))}${btn('next',s.size===1?'下题':'下一页','','',k+s.size>=n)}${s.done?btn('home','首页','primary'):btn('submit',s.fast?'完成本组':'交卷','primary')}</nav>`
 $('pages').value=s.size
 save()
 if(jump)scrollTo(0,0)
}
function popup(html){
 $('panel').innerHTML=html
 $('dialog').showModal();$('dialog').scrollTop=0
}
function card(){
 const s=data.session
 popup(`<h2>答题卡</h2><input id="jump" aria-label="题号" type="number" min="1" max="${s.ids.length}" value="${s.pos+1}">${btn('go','跳题')}
 <p>深色已选，绿色正确，红色错误</p><div class="cards">${s.ids.map((id,i)=>btn('jump',i+1,s.lock[id]?correct(byId.get(id),s.picks[id])?'good':'bad':s.picks[id]?'selected':'',i)).join('')}</div>`)
}
function stats(){
 function groups(fn){
  return unique(bank.flatMap(fn)).map(name=>({name,...summary(bank.filter(q=>fn(q).includes(name)))}))
 }
 const points=groups(q=>[point(q)])
 const weak=points.filter(p=>p.total>p.right&&p.name!=='未标注').sort((a,b)=>a.right/a.total-b.right/b.total).slice(0,3)
 const rows=list=>list.map(p=>`<article>${esc(p.name)}　${p.accuracy}（${p.right}/${p.total}）</article>`).join('')
 popup(`<h2>学习统计</h2><p>累计作答 ${summary(bank).total} 次</p>${levels.map((v,i)=>`<article>${v}　${bank.filter(q=>levelOf(data.history[q.id])===i).length} 题</article>`).join('')}<p>答对后间隔 1、2、7 天复习并升级，同日重复答对不升级。蒙对或答错重新复习。</p>薄弱知识点建议复习　${weak.map(p=>esc(p.name)).join('、')||'暂无推荐'}<h3>模块正确率</h3>${rows(groups(modules))}<h3>知识点正确率</h3>${rows(points)}<h3>每日练习量</h3>${Object.keys(data.daily).sort().reverse().map(d=>`<article>${d}　${data.daily[d]} 题</article>`).join('')||'暂无数据'}`)
}
const mistakes=()=>bank.filter(q=>data.history[q.id]?.wrong)
function wrong(){
 popup('<h2>错题本</h2>'+btn('review','练习待复习题')+(mistakes().map(q=>{
  const h=data.history[q.id]
  return `<article><b>${h.mastered?'已掌握':'待复习'} · ${esc(point(q))}</b><p>${esc(q.title)}</p>${q.options.map((x,i)=>'ABCDEF'[i]+'. '+esc(x)).join('<br>')}<p>上次错选 ${letters(h.missed)} · 标准答案 ${letters(q.right)}</p>累计 ${h.total} 次，正确 ${h.right}，错误 ${h.wrong}，连续正确 ${h.streak}<br>最近作答 ${h.time?new Date(h.time).toLocaleString():'旧版未记录'}</article>`
 }).join('')||'<p>暂无错题</p>'))
}
function download(name,content){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([content],{type:'application/octet-stream'}))
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function csv(){
 const rows=[['题干','A','B','C','D','E','F','学生答案（最近错选）','标准答案','知识点','原始编号','状态']]
 for(const q of mistakes()){
  const h=data.history[q.id]
  rows.push([q.title,...Array.from({length:6},(_,i)=>q.options[i]||''),letters(h.missed),letters(q.right),point(q),q.knowledge,h.mastered?'已掌握':'待复习'])
 }
 const cell=v=>'"'+(/^[\s]*[=+@-]/.test(v)?"'":'')+v.replaceAll('"','""')+'"'
 download('错题.csv','\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n'))
}
function act(action,arg){
 clearTimeout(advance)
 const s=data.session
 switch(action){
 case 'settings':return settings()
 case 'setGoal':case 'resetGoal':{
  const day=$('since').valueAsNumber/86400000,n=+$('goal').value
  if(!Number.isInteger(day)||day<0||day>localDay())return alert('请填写有效的起始日期')
  if(action==='setGoal'){
   if(!Number.isInteger(n)||n<10||n>500)return alert('请输入 10–500 的整数')
   data.goal=n
  }else delete data.goal
  data.startDay=day;$('dialog').close();save();return home()
 }
 case 'today':{
  const next=plan().next
  if(!next.length){home();return alert('今日任务已完成，可继续自选练习。')}
  return quick(next)
 }
 case 'special':return quick(bank.filter(q=>data.history[q.id]?.[arg]))
 case 'auto':data.auto=!data.auto;return show(false)
 case 'guess':case 'star':{
  const h=data.history[s.ids[arg]]
  if(action==='guess')uncertain(h)
  else h.star=!h.star
  return show(false)
 }
 case 'start':return start()
 case 'resume':return show()
 case 'home':return home()
 case 'pick':{
  const [i,j]=arg.split(',').map(Number),id=s.ids[i],a=s.picks[id]||[]
  if(s.lock[id]||s.done)return
  const next=byId.get(id).isMultiple?a.includes(j)?a.filter(x=>x!==j):[...a,j]:[j]
  if(next.length)s.picks[id]=next
  else delete s.picks[id]
  s.pos=i
  if(s.fast&&!byId.get(id).isMultiple)return confirmOne(i)
  $('item'+i).outerHTML=question(id,i)
  document.querySelector('#app h2').textContent=(s.exam?'模拟测试':s.fast?'极速刷题':'练习模式')+' · 已选 '+Object.keys(s.picks).length+' / '+s.ids.length
  return save()
 }
 case 'grade':return confirmOne(+arg)
 case 'submit':
  if(!confirm('还有 '+(s.ids.length-Object.keys(s.picks).length)+' 题未选。交卷将确认所有已选答案，未答题计零分。继续？'))return
  s.ids.forEach(grade);s.done=true;s.pos=0;return show()
 case 'prev':case 'next':{
  const pos=s.pos-s.pos%s.size+(action==='prev'?-s.size:s.size)
  if(pos>=0&&pos<s.ids.length){s.pos=pos;show()}
  return
 }
 case 'card':return card()
 case 'go':case 'jump':{
  const n=action==='go'?+$('jump').value-1:+arg
  if(!Number.isInteger(n)||n<0||n>=s.ids.length)return alert('题号超出范围')
  $('dialog').close();s.pos=n;show();$('item'+n).scrollIntoView();return
 }
 case 'wrong':return wrong()
 case 'review':$('dialog').close();$('scope').selectedIndex=1;countPool();return start()
 case 'stats':return stats()
 case 'csv':return csv()
 case 'backup':return download('qixiu2test.json',JSON.stringify(data))
 case 'restore':return $('importFile').click()
 case 'clear':
  if(confirm('清空本项目学习记录？')&&confirm('确认清空？本操作无法撤销。')){
   localStorage.setItem(storageKey,JSON.stringify(blank()))
   data=blank();blocked=false;home()
  }
  return
 case 'reload':return location.reload()
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b)act(b.dataset.act,b.dataset.arg)})
$('app').onchange=e=>{
 if(e.target.id==='pages'){data.session.size=+e.target.value;show()}
 else if(!active){if(e.target.id==='module')updatePoints();countPool()}
}
$('close').onclick=()=>$('dialog').close()
document.onkeydown=e=>{
 if($('dialog').open){if(e.key==='Enter'&&e.target.id==='jump')act('go');return}
 if(!active||e.target.matches('input,select'))return
 if(['ArrowLeft','PageUp','ArrowRight','PageDown'].includes(e.key)){e.preventDefault();act(['ArrowLeft','PageUp'].includes(e.key)?'prev':'next')}
 if(e.key==='Enter'&&!e.target.matches('button')&&!data.session.done)act('submit')
}
$('importFile').onchange=async e=>{
 const f=e.target.files[0];e.target.value=''
 if(!f)return
 try{
  if(f.size>8000000)throw Error('文件过大')
  const next=check(JSON.parse(await f.text()))
  if(confirm('用备份替换当前记录？')){
   localStorage.setItem(storageKey,JSON.stringify(next))
   data=next;blocked=false;$('notice').textContent='已恢复';home()
  }
 }catch{alert('恢复失败，请检查版本、题库、文件格式及存储空间。')}
}
try{document.body.classList.toggle('dark',localStorage.getItem(storageKey+'.dark')==='true'||(!localStorage.getItem(storageKey+'.dark')&&matchMedia('(prefers-color-scheme:dark)').matches))}catch{}
$('theme').onclick=()=>{const on=document.body.classList.toggle('dark');try{localStorage.setItem(storageKey+'.dark',on)}catch{}}
async function init(){
 const timer=setTimeout(()=>$('notice').textContent='网络较慢，仍在加载题库，请稍候…',2500)
 try{
  if(!window.XLSX)throw Error('本地 Excel 解析库加载失败')
  for(const ext of ['xls','xlsx']){
   try{
    const r=await fetch('./题库.'+ext,{signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(180000):undefined,cache:'default'})
    if(!r.ok)continue
    const bytes=await r.arrayBuffer()
    if(![208,80].includes(new Uint8Array(bytes)[0]))continue
    bank=parseWorkbook(XLSX.read(bytes,{type:'array',cellHTML:false})).questions
    if(bank.length)break
   }catch(err){console.warn(err)}
  }
  if(!bank.length)throw Error('题库读取失败，请检查网络、题库文件和表格格式，并使用 HTTP 网站打开')
  byId=new Map(bank.map(q=>[q.id,q]))
  $('notice').textContent=''
  try{restore()}catch{
   blocked=true;$('notice').textContent='本地记录无法读取，暂不覆盖。请恢复兼容备份或清空记录。'
  }
  if(data.startDay==null&&!blocked){data.startDay=localDay();save()}
  if(data.session&&!data.session.done)show()
  else home()
 }catch(err){$('notice').textContent=err.message;$('app').innerHTML=btn('reload','重新加载')}
 finally{clearTimeout(timer)}
}
init()





