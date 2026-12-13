'use client'
import {useState} from 'react'
import {Download,Upload,LockKeyhole,PackageOpen,Check} from 'lucide-react'
import {inspect,pack} from '../lib/transfer'
type Preview=Awaited<ReturnType<typeof inspect>>
export default function Moving({wait}:{wait:(b:boolean)=>void}){
 const [incoming,choose]=useState(false),[message,say]=useState(''),[error,warn]=useState(''),[preview,show]=useState<Preview|null>(null),[decor,set]=useState(false),[done,finish]=useState(false)
 const p=preview?.plan
 const added=p?.books.filter(b=>!p.existing.includes(b.id)).length||0
 function clear(){show(null);say('');warn('');set(false)}
 async function run(task:()=>Promise<void>){
  wait(true);warn('')
  try{await task()}catch(e){show(null);say('');warn(e instanceof Error&&/[一-龥]/.test(e.message)?e.message:'连接中断或浏览器不支持加密。请重新打开后再试，已有的记录不会被重复添加。')}finally{wait(false)}
 }
 function start(f:FormData){
  const password=String(f.get('pass'))
  clear()
  if(password.trim().length<8)return warn('请用至少 8 个字符的密码。')
  if(!incoming&&password!==f.get('again'))return warn('两次输入的密码不一致。')
  run(async()=>{
   if(incoming){
    say('正在核对密码和文件…')
    const result=await inspect(f.get('file') as File,password,say)
    show(result);set(result.plan.prefs&&!result.plan.hasPrefs);say('')
   }else{
    say('正在封装回忆…')
    const {file,plan}=await pack(password,say)
    const link=document.createElement('a')
    link.href=URL.createObjectURL(file)
    link.download='Later-Us-'+new Date(plan.at+28800000).toISOString().slice(0,10)+'.later'
    document.body.appendChild(link);link.click();link.remove()
    setTimeout(()=>URL.revokeObjectURL(link.href),60000)
    say('已发起下载 · '+plan.total+' 个愿望、'+plan.notes+' 张纸条、'+plan.books.length+' 份收藏。请确认文件已保存，可用「导入预览」检查。')
   }
  })
 }
 return <section className="moving">
 <h2><PackageOpen size={26}/>搬家小箱子</h2>
 {done?<div className="packed"><Check/>迁入完成，原有记录已保留。<button className="primary" onClick={()=>location.reload()}>刷新看看</button></div>:<>
 <div className="move-tabs">{['加密备份','导入预览'].map((label,i)=><button key={label} aria-pressed={incoming===!!i} onClick={()=>{if(incoming!==!!i){clear();choose(!!i)}}}>{i?<Upload size={17}/>:<Download size={17}/>}{label}</button>)}</div>
 <div className="box-intro"><i className="art" style={{backgroundPosition:'50% 0%'}}/><div>{incoming?'先检查，再决定搬不搬。':'把小家装进行李箱。'}<small>{incoming?'预览只核对数量和附件，不写入，也不展示秘密正文。':'愿望、时间线、纸条、未揭晓的惊喜、装扮和上传的收藏原件（含已收起）。'}</small></div></div>
 <form key={String(incoming)} onChange={clear} onSubmit={e=>{e.preventDefault();start(new FormData(e.currentTarget))}}>
 {incoming&&<label>选择搬家包<input type="file" name="file" required accept=".later"/></label>}
 <label>{incoming?'备份密码':'设置备份密码'}<input name="pass" type="password" autoComplete={incoming?'current-password':'new-password'} placeholder="至少 8 个字符" required/></label>
 {!incoming&&<label>再输入一次<input type="password" required name="again" autoComplete="new-password"/></label>}
 {!p&&<button className="primary"><LockKeyhole size={16}/>{incoming?'校验并预览':'下载加密搬家包'}</button>}
 </form>
 {p&&preview&&<div className="checklist">
 <b>备份于 {new Date(p.at+28800000).toISOString().slice(0,16).replace('T',' ')}（北京时间）</b>
 <p>{p.total} 个愿望 · {p.events} 条时间记录 · {p.notes} 张纸条</p>
 <p>新增 {p.newCount} 个愿望，恢复 {p.seeds} 张从未编辑的初始卡。跳过 {p.duplicates} 个重复项、{p.conflicts} 个同编号冲突项。</p>
 <p>新增 {added} 份收藏，跳过 {p.books.length-added} 份同编号收藏。</p>
 {p.prefs&&<label><input type="checkbox" checked={decor} onChange={e=>set(e.target.checked)}/>{p.hasPrefs?'用备份装扮替换当前装扮和昵称':'同时迁入装扮和昵称'}</label>}
 <small>同编号的已有内容优先。定时惊喜沿用原时间，已到期的会在刷新后揭晓。中断后可重新预览续传。</small>
 <button className="primary" disabled={!added&&!p.newCount&&!p.seeds&&!decor} onClick={()=>run(async()=>{await preview.commit(decor);say('');finish(true)})}>{!added&&!p.newCount&&!p.seeds&&!decor?'没有待迁入的内容':'确认迁入'}</button>
 </div>}
 {message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}
 <small className="move-hint">{incoming?'仅导入自己信任的 .later 文件。旧版 JSON 只供查看。':'请单独保管密码，遗失无法找回。持有文件和密码的人可以解密全部内容，包括未拆的信。'} 站点自带的书和插画随程序提供。插件权限与访问日志不迁移。</small>
 </>}</section>
}
