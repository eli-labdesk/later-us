import {useState,useEffect} from 'react'
import {initial,type Decor} from '../lib/decor'
import {ArrowRight,Check,Copy,Download,Feather,Plug,RotateCcw} from 'lucide-react'
type Mode='off'|'read'|'write'
const modes:Mode[]=['off','read','write']
const labels={off:'关闭',read:'只读',write:'读写'}
const details={
 off:'伙伴暂时不能访问愿望。你可以先自己写，之后从头像菜单开启。',
 read:'伙伴可查看愿望、已拆的纸条和待揭晓惊喜的编号与时间，不能写入。',
 write:'伙伴还可以许愿、藏好与揭晓惊喜、封纸条和追加后记。只有你能从网页拆信。'
}
async function load(path:string,value?:unknown){
 const r=await fetch(path,value===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)})
 if(!r.ok)throw Error(r.status===409?'另一页已经保存过设置。请刷新后重新进入。':'无法读取或保存，请检查启动窗口并刷新页面。')
 return await r.json()
}
function Choices({mode,select,disabled=false}:{mode:Mode,select:(value:Mode)=>void,disabled?:boolean}){
 return <><div className="choices9">{modes.map(k=><button type="button" key={k} disabled={disabled} aria-pressed={mode===k} onClick={()=>select(k)}>{mode===k&&<Check size={15}/>}{labels[k]}</button>)}</div>
 <p role="status">{details[mode]}</p>
 <small>只连接可信的本机客户端。客户端可能把读到的内容发给模型服务商。退出网页不会停用已开启的接口。</small></>
}
function Connect({mode}:{mode:Mode}){
 const [config,set]=useState(''),[info,say]=useState(''),[checking,wait]=useState(false),[result,report]=useState('')
 useEffect(()=>{load('/client-config').then(x=>set(JSON.stringify(x,null,2))).catch(()=>say('配置读取失败，请刷新后重试。'))},[])
 async function check(){
  wait(true);report('')
  try{
   const r=await fetch('/check-bridge',{method:'POST',headers:{'x-later-check':'1'}})
   if(!r.ok)throw Error()
   const data=await r.json()
   if(!data.ok)throw Error()
   report(data.mode!==mode?'权限刚刚发生变化，请刷新后重试。':mode==='off'?'本机桥接正常。权限关闭，当前没有可用工具。':'本机桥接正常 · '+labels[mode]+' · '+data.count+' 个工具。还需在客户端确认工具已出现。')
  }catch{report('未能完成自检。请确认服务仍在运行，bridge.mjs 与 mcp.key 可用，重新登录后再试。')}
  finally{wait(false)}
 }
 function download(){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([config],{type:'application/json'}))
  link.download='later-us-mcp.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000)
 }
 return <section className="connect9">
 <h3>连接本机 AI 客户端</h3>
 <p>将配置中的 later-us 合并到客户端的 mcpServers，保留其他服务。若使用表单，选 stdio，填入命令、参数和环境变量。</p>
 <details><summary>查看本机配置</summary><textarea readOnly rows={8} aria-label="本机 MCP 配置" value={config} onFocus={e=>e.currentTarget.select()}/></details>
 <div className="row"><button disabled={!config} onClick={async()=>{try{await navigator.clipboard.writeText(config);say('已复制，可粘贴到本机客户端。')}catch{say('请展开配置，手动选中复制。')}}}><Copy size={16}/>复制配置</button>
 <button disabled={!config} onClick={download}><Download size={16}/>下载 JSON</button></div>
 <small>配置含本机路径，不含密钥。仅供本机使用，请勿公开。云端聊天无法直接访问本机地址。</small>
 <div role="status">{info}</div>
 <button className="append" disabled={checking} onClick={check}><Plug size={17}/>{checking?'正在检查桥接…':'运行本机自检'}</button>
 <div role="status">{result}</div>
 </section>
}
export function Setup({prefs,done}:{prefs:Decor,done:()=>void}){
 const [step,go]=useState(0),[one,first]=useState(''),[two,second]=useState(''),[mode,select]=useState<Mode>('off')
 const [err,warn]=useState(''),[busy,wait]=useState(false),[saved,setSaved]=useState<Decor>(prefs)
 async function next(){
  warn('')
  if(!one.trim()||!two.trim()||one.trim()===two.trim())return warn('给两位各取一个不同的名字吧。')
  if(!step){go(1);return}
  wait(true)
  try{
   const current=await load('/preferences',{...saved,one:one.trim(),two:two.trim()})
   setSaved(current)
   await load('/access',mode)
   go(2)
  }catch(e){warn(e instanceof Error?e.message:'保存失败，请重试。')}finally{wait(false)}
 }
 return <main className="welcome9 wrap"><div className="illustration9"><img src="/reading.png" alt="小熊和兔子一起翻书"/><h1>后来呢？</h1><p>把「以后一起」写下来。<br/>等它真的变成「我们做过」。</p></div>
 <section className="sheet9">
 <div className="steps9">{['取名字','选权限','开始使用'].map((t,i)=><span key={t} aria-current={step===i?'step':undefined}>{i+1}　{t}</span>)}</div>
 {step===0?<><h2>先认识一下你们</h2><p>名字会出现在愿望卡、时间线和 AI 的回复数据里。以后可以随时改。</p>
 <label>你的昵称<input maxLength={64} value={one} onChange={e=>first(e.target.value)} placeholder="怎么称呼你？"/></label>
 <label>AI 伙伴的昵称<input maxLength={64} value={two} onChange={e=>second(e.target.value)} placeholder="给伙伴取个名字"/></label></>:
 step===1?<><h2>让 {two.trim()} 参与到哪一步？</h2><Choices mode={mode} select={select} disabled={busy}/></>:
 <><h2>准备好啦，{one.trim()}。</h2>{mode==='off'?<p>你可以先写一张愿望卡。想邀请 {two.trim()} 时，点右上角头像，打开「MCP 权限」。</p>:<Connect mode={mode}/>}</>}
 {err&&<aside role="alert">{err}</aside>}
 <div className="row next9">{step===1&&<button disabled={busy} onClick={()=>{warn('');go(0)}}>上一步</button>}
 {step===0&&<button onClick={done}>稍后设置</button>}
 <button className="primary" disabled={busy} onClick={step===2?done:next}>{busy?'保存中…':['下一步','保存设置','进入小家'][step]}<ArrowRight size={17}/></button></div>
 </section></main>
}
export function Login({children}){
 const [state,set]=useState('pending'),[prefs,init]=useState<Decor>(initial)
 async function inspect(){
  try{
   if(!(await fetch('/session')).ok){set('login');return}
   const p=await load('/preferences')
   const access=await load('/access')
   init(p);set(p.rev===0&&!access.records.length?'setup':'ready')
  }catch{set('offline')}
 }
 useEffect(()=>{inspect()},[])
 if(state==='ready')return children
 if(state==='setup')return <Setup prefs={prefs} done={()=>set('ready')}/>
 return <main className="entry wrap"><section className="hero">
 <h1>后来呢？</h1><p>把「以后一起」写下来。<br/>等它真的变成「我们做过」。</p></section>
 {state==='pending'?<p>正在打开…</p>:<form onSubmit={async e=>{
  e.preventDefault()
  const key=String(new FormData(e.currentTarget).get('key')).trim()
  try{const r=await fetch('/login',{method:'POST',body:key});if(!r.ok)set('invalid');else await inspect()}catch{set('offline')}
 }}>
 <h2>打开我的小家</h2>
 <label>一次性登录码或网页密钥<input name="key" autoComplete="off" type="password" required placeholder="输入启动窗口里的 8 位数字"/></label>
 <small>登录码 5 分钟内有效，只能用一次。也可以粘贴启动窗口提示的 web.key 文件内容。请勿使用伙伴的密钥。</small>
 {state==='offline'&&<aside>没有连上本机服务，请检查启动窗口。</aside>}
 {state==='invalid'&&<aside>请检查登录码是否过期或已使用，也可以改用网页密钥。</aside>}
 <button className="primary"><Feather size={17}/>进入小家</button>
 </form>}</main>
}
export function Access({name}){
 const [v,set]=useState<{mode:Mode,records:{at:number,action:string,target:string}[]}|null>(null),[busy,wait]=useState(false),[err,warn]=useState('')
 async function refresh(mode?:Mode){
  wait(true);warn('')
  try{set(await load('/access',mode))}catch{warn('未能确认当前权限，请重新登录后查看。')}finally{wait(false)}
 }
 useEffect(()=>{refresh()},[])
 return <section className="access"><h2>{name} · MCP 权限</h2>
 {v&&<><Choices mode={v.mode} select={refresh} disabled={busy}/><Connect key={v.mode} mode={v.mode}/></>}
 {err&&<aside>{err}<button onClick={()=>refresh()}><RotateCcw size={16}/>重试</button></aside>}
 <h3>最近的权限变更和查询</h3>{v?.records.slice(0,15).map((r,i)=><p key={i}><time>{new Date(r.at).toLocaleString()}</time>　{r.action} {r.target}</p>)}</section>
}
