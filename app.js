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
function home(){
 active=false
 const h=summary(bank)
 $('app').innerHTML=`<section><h2>学习进度</h2>
 <div class="metrics">已练习 ${h.count} / ${bank.length} 题<strong>${rate(h.count,bank.length)}</strong></div>
 <progress value="${h.count}" max="${bank.length}"></progress>
 <div class="metrics"><div>累计正确率<b>${h.accuracy}</b></div><div>累计作答<b>${h.total}</b></div><div>待复习<b>${h.wrong}</b></div></div></section>
 <section><h2>安排练习</h2><div class="grid">
 ${select('feedback','反馈方式',['练习模式','模拟测试'])}
 ${select('scope','练习范围',['全部题库','待复习错题','未答题','历史错题'])}
 ${select('module','专业模块 / 工作表',['全部',...unique(bank.flatMap(modules))])}
 <div id="points"></div>
 ${select('kind','题型',['全部','单选','多选','判断'])}
 ${select('order','抽题顺序',['顺序','随机'])}
 ${select('amount','题目数量',['20','50','100','全部','自定义'])}
 ${select('size','每页题数',[1,5,10,20,50])}
 <label hidden id="customLabel">自定义题数<input id="custom" type="number" min="1" value="30"></label></div>
 <p id="available"></p><div class="row">${btn('start','开始练习','primary')}${data.session?btn('resume',data.session.done?'回看结果':'继续练习'):''}</div></section>
 <section class="row">${btn('wrong','错题本')}${btn('stats','学习统计')}${btn('csv','导出错题 CSV')}${btn('backup','备份 JSON')}${btn('restore','恢复数据')}${btn('clear','清空记录','bad')}</section>
 <footer>仅保存在本浏览器。更换设备前请备份。模块未配置时按工作表显示。</footer>`
 updatePoints();countPool();scrollTo(0,0)
}
function modulePool(){return bank.filter(q=>!$('module').selectedIndex||modules(q).includes($('module').value))}
function updatePoints(){$('points').innerHTML=select('point','知识点',['全部',...unique(modulePool().map(point))])}
function pool(){
 return modulePool().filter(q=>{
  const h=data.history[q.id]
  return (!$('point').selectedIndex||point(q)===$('point').value)&&(!$('kind').selectedIndex||type(q)===$('kind').value)&&
  [true,review(h),!h,h?.wrong][$('scope').selectedIndex]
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
 data.session={ids:sample(list,n,!!$('order').selectedIndex),exam:!!$('feedback').selectedIndex,size:+$('size').value,pos:0,picks:{},lock:{},done:false}
 show()
}
function question(id,i){
 const s=data.session,q=byId.get(id),a=s.picks[id]||[],locked=s.done||s.lock[id]
 return `<section id="item${i}"><small>第 ${i+1} 题 · ${type(q)}　${esc(point(q))}</small>
 <h2 style="white-space:pre-wrap">${esc(q.title)}</h2>
 ${q.options.map((v,j)=>`<button class="option ${a.includes(j)?'selected':''}" data-act="pick" data-arg="${i},${j}" aria-pressed="${a.includes(j)}" ${locked||!v?'disabled':''}>${'ABCDEF'[j]}　${esc(v||"原表选项为空")}</button>`).join('')}
 ${locked?`<p class="${correct(q,a)?'good':'bad'}">${!a.length?'未答':correct(q,a)?'正确':'错误'} · 你的答案 ${letters(a)} · 标准答案 ${letters(q.right)}</p>`:s.exam?'交卷后显示答案':btn('grade','确认答案','primary',i,!a.length)}</section>`
}
function show(jump=true){
 active=true
 const s=data.session,n=s.ids.length,k=s.pos-s.pos%s.size,graded=Object.keys(s.lock),right=graded.filter(id=>correct(byId.get(id),s.picks[id])).length
 $('app').innerHTML=`<section><h2>${s.done?'本次成绩':s.exam?'模拟测试':'练习模式'} · 已选 ${Object.keys(s.picks).length} / ${n}</h2>
 ${s.exam&&!s.done?'交卷前可修改选择':`正确 ${right} · 错误 ${graded.length-right} · 未确认 ${n-graded.length} · 正确率 ${rate(right,s.done?n:graded.length)}`}
 <div class="row">${select('pages','每页题数',[1,5,10,20,50])}${btn('home','返回首页')}</div></section>
 ${s.ids.slice(k,k+s.size).map((id,i)=>question(id,i+k)).join('')}
 <nav>${btn('prev','上一页','','',!k)}${btn('card','答题卡 '+(k/s.size+1)+'/'+Math.ceil(n/s.size))}${btn('next','下一页','','',k+s.size>=n)}${s.done?btn('home','首页','primary'):btn('submit','交卷','primary')}</nav>`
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
 <p>蓝色已选，绿色正确，红色错误</p><div class="cards">${s.ids.map((id,i)=>btn('jump',i+1,s.lock[id]?correct(byId.get(id),s.picks[id])?'good':'bad':s.picks[id]?'selected':'',i)).join('')}</div>`)
}
function stats(){
 function groups(fn){
  return unique(bank.flatMap(fn)).map(name=>({name,...summary(bank.filter(q=>fn(q).includes(name)))}))
 }
 const points=groups(q=>[point(q)])
 const weak=points.filter(p=>p.total>p.right&&p.name!=='未标注').sort((a,b)=>a.right/a.total-b.right/b.total).slice(0,3)
 const rows=list=>list.map(p=>`<article>${esc(p.name)}　${p.accuracy}（${p.right}/${p.total}）</article>`).join('')
 popup(`<h2>学习统计</h2>薄弱知识点建议复习　${weak.map(p=>esc(p.name)).join('、')||'暂无推荐'}<h3>模块正确率</h3>${rows(groups(modules))}<h3>知识点正确率</h3>${rows(points)}<h3>每日练习量</h3>${Object.keys(data.daily).sort().reverse().map(d=>`<article>${d}　${data.daily[d]} 题</article>`).join('')||'暂无数据'}`)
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
 const s=data.session
 switch(action){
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
  $('item'+i).outerHTML=question(id,i)
  document.querySelector('#app h2').textContent=(s.exam?'模拟测试':'练习模式')+' · 已选 '+Object.keys(s.picks).length+' / '+s.ids.length
  return save()
 }
 case 'grade':grade(s.ids[arg]);s.pos=+arg;return show(false)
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
  if(data.session&&!data.session.done)show()
  else home()
 }catch(err){$('notice').textContent=err.message;$('app').innerHTML=btn('reload','重新加载')}
 finally{clearTimeout(timer)}
}
init()

