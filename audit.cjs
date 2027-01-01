const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm')
const XLSX=require('./xlsx.full.min.js')
const workbook=XLSX.read(fs.readFileSync('题库.xls'),{cellNF:true})
function read(src,w=workbook){return vm.runInNewContext(src+';parseWorkbook(w)',{XLSX,w})}
const src=fs.readFileSync('bank.js','utf8')
const r=read(src),questions=r.questions
const rows=workbook.SheetNames.map(s=>XLSX.utils.sheet_to_json(workbook.Sheets[s],{header:1,raw:false,defval:''}))
const codes=new Set()
for(const q of questions){
 const row=rows[workbook.SheetNames.indexOf(q.sheet)][Number(q.loc.split(' ')[2])-1]
 const offset=q.sheet==='Sheet2'?1:0
 assert.equal(q.title,row[5-offset].trim().replace(/<br\s*\/?>/gi,'\n').replaceAll('\u00a0',' '))
 assert.equal(q.rightKey,row[13-offset].trim().split('|').filter(Boolean).map(i=>Number(i)-1).sort().join(','))
 assert(q.right.every(i=>q.options[i]))
 assert(!codes.has(q.id));codes.add(q.id)
}
const converted=read(src,XLSX.read(XLSX.write(workbook,{bookType:'xlsx',type:'buffer'})))
const keys=list=>list.map(q=>q.id+':'+q.rightKey).join('/')
assert(keys(questions)===keys(converted.questions))
let before=''
if(process.argv[2]){
 const html=require('node:child_process').execFileSync('git',['show',process.argv[2]+':index.html'],{encoding:'utf8'})
 const start=html.indexOf('function cellText')
 const parser=start<0?require('node:child_process').execFileSync('git',['show',process.argv[2]+':bank.js'],{encoding:'utf8'}):html.slice(start,html.indexOf('function statsSummary',start))
 const old=read(parser).questions
 if(start<0)assert.equal(keys(questions),keys(old))
 const kept=old.filter(q=>codes.has(q.id))
 assert(kept.every(q=>questions.find(t=>t.id===q.id).rightKey===q.rightKey))
 before='旧版 '+old.length+' 题，共用 ID '+kept.length+' 题，答案差异 0。旧版独有 '+(old.length-kept.length)+' 题，新版独有 '+(questions.length-kept.length)+' 题。'
}
const lines=['# 题库校验',before,'Sheet1 双表头，Sheet2 无题号、无表头，Sheet3 空表。旧版按 D/F/H/N 列读取 Sheet2，误读了题干和答案。新版按 C/E/G/M 读取，不推算缺失答案。','有效去重 '+questions.length+' 题，单选 '+questions.filter(q=>!q.isJudge&&!q.isMultiple).length+'，多选 '+questions.filter(q=>q.isMultiple).length+'，判断 '+questions.filter(q=>q.isJudge).length+'。已逐题比对源题干和答案、检查 ID 唯一并验证 XLSX 转换一致。','同题干同选项保留首条，冲突待教师复核。数字编码 0/1/2 对应单选、多选、判断，沿用多答案按多选处理。空白行和表头不计。',JSON.stringify(r.stats),'## 工作表与原始行号',...r.issues.map(i=>'- '+i)]
console.log(lines.slice(0,6),r.issues.filter(i=>i.includes('不一致')))
if(before&&process.argv[2]==='38fbd2f')fs.writeFileSync('AUDIT.md',lines.join('\n\n'))




