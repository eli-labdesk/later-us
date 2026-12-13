
'use client'
import {useState} from 'react'
import {initial,lengths,type Decor} from '../lib/decor'
import {Check,RotateCcw} from 'lucide-react'
export function Decorate({current,apply,wait}:{current:Decor,apply:(v:Decor)=>void,wait:(busy:boolean)=>void}){
 const [v,set]=useState(current),[err,warn]=useState(''),[conflict,flag]=useState(false)
 const input=(key:keyof typeof lengths,label:string)=><label>{label}<input required={key!=="front"&&key!=="back"} maxLength={lengths[key]} value={v[key]} onChange={e=>set({...v,[key]:e.target.value})}/></label>
 const nickname=(key:'one'|'two',label:string)=>{
  const count=Array.from(v[key]).length
  return <label>{label}<span aria-hidden="true">{count} / {lengths[key]}</span>
   <textarea rows={2} required aria-label={label} aria-invalid={count>lengths[key]} value={v[key]} onChange={e=>set({...v,[key]:e.target.value.replace(/[\r\n]+/g,' ')})}/></label>
 }
 const tooLong=Array.from(v.one).length>lengths.one||Array.from(v.two).length>lengths.two
 async function submit(){
  if(tooLong)return
  if(Object.keys(lengths).some(k=>k!=="front"&&k!=="back"&&!String(v[k as keyof Decor]).trim()))return warn('还有一处空白，填好就能保存啦。')
  if(v.one.trim()===v.two.trim())return warn('两个昵称要能分得清哦。')
  wait(true);warn('')
  try{
   const r=await fetch('/preferences',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(v)})
   if(r.status===409){flag(true);return warn('其他页面刚改过设置。请刷新页面后重新编辑。')}
   if(!r.ok)throw Error()
   apply(await r.json() as Decor)
  }catch{warn('没能保存，检查网络后再试试。')}finally{wait(false)}
 }
 return <form className="decorate" data-tone={v.tone} onSubmit={e=>{e.preventDefault();submit()}}>
 <h2>装扮小家</h2>
 <div className="sample"><strong>{v.title}</strong><div>{v.first}<br/>{v.second}</div><span>{v.one}　♡　{v.two}</span></div>
 <div className="tones">{[['sky','晴空蓝'],['leaf','松针绿'],['rose','山茶红']].map(([tone,name])=><button key={tone} type="button" data-tone={tone} aria-pressed={tone===v.tone} onClick={()=>set({...v,tone})}><i>{tone===v.tone&&<Check size={15}/>}</i>{name}</button>)}</div>
 {input('title','首页标题')}
 <div className="pair">{input('first','第一行寄语')}{input('second','第二行寄语')}</div>
 <div className="pair">{input('front','木牌正面（选填）')}{input('back','翻到背面（选填）')}</div>
 <div className="pair nicknames">{nickname('one','你的昵称')}{nickname('two','AI 伙伴昵称')}</div>
 {tooLong&&<p role="alert">每个昵称最多 64 个字符，请缩短后再保存。</p>}
 <small>昵称同步到愿望卡与 MCP 返回结果。改名不会改变双方权限。</small>
 {err&&<p role="alert">{err}</p>}
 <div className="row"><button type="button" onClick={()=>{set({...initial,letter:v.letter,rev:v.rev});if(!conflict)warn('')}}><RotateCcw size={15}/>恢复默认</button><button disabled={conflict||tooLong} className="primary">保存装扮</button></div>
 </form>
}
