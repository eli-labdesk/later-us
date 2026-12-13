
'use client'
import {Decorate} from './decorate'
import {initial} from '../lib/decor'
import Shelf from './bookshelf'
import {Drawer,Timing} from './secret'
import {useState,useEffect,useRef} from 'react'
import {PackageOpen,Palette,Gift,House,Star,Mail,History,ChevronDown,Plus,Flame,Heart,Sprout,Moon,Check,X,PenLine,Feather,BookOpen,LockKeyhole} from 'lucide-react'
const nav=['首页','愿望墙','后来呢？','时间线','共同书架'],icons=[House,Star,Mail,History,BookOpen],ps=['好想现在就做','很重要','慢慢来','等一个合适的时候'],kinds=['一起做','我想为你做','希望你为我做','一起试试看','有一天去那里'],states=['想做','正在发生','我们做到了','后来呢？','暂时搁置','我们曾经想过'],pi=[Flame,Heart,Sprout,Moon]
type EventRow={source?:string,actor:number,msg:string,at:number,body:string}
type Wish={revealedAt?:number,id:string,author:number,title:string,description:string,why:string,priority:number,kind:number,tags:string,state:number,notes:Record<number,string>,rev:number,events:EventRow[]}
const date=(n:number)=>new Date(n+28800000).toISOString().slice(0,10).replaceAll('-','.')
function Art({i}:{i:number}){return <i className="art" style={{backgroundPosition:(i%3)*50+'% '+Math.floor(i/3)*50+'%'}}/>}
function Priority({p}:{p:number}){let Icon=pi[p];return <span className={'p p'+p}><Icon size={17} fill="currentColor"/>{ps[p]}</span>}
function Filters({options,value,onChange,label}:{options:string[],value:number,onChange:(v:number)=>void,label:string}){return <label className="select"><select title={options[value]||label} aria-label={label} value={value} onChange={e=>onChange(+e.target.value)}><option value={-1}>{label}</option>{options.map((v,i)=><option key={v} value={i}>{v}</option>)}</select><ChevronDown size={15}/></label>}
function Hill({open,front,backText,letter}){
 const [back,flip]=useState(false)
 const blank=!front&&!backText
 return <>
  <button type="button" className="little-plane" onClick={()=>open('plane')} aria-label={letter?'读纸飞机里的信':'给纸飞机写一封信'}>
   <span aria-hidden="true">✦</span>{!letter&&<em>写封信</em>}
  </button>
  <button type="button" className="hill-sign" onClick={()=>blank?open('sign'):flip(v=>!v)} aria-label={blank?'给木牌写字':(back?backText:front)+'，翻面'}>
   <span className="post" aria-hidden="true"/>
   <span className={'board'+(back?' turned':'')} aria-hidden="true">
    <span className="side">{front||<small>写点字</small>}</span>
    <span className="side reverse">{backText||<small>可写背面</small>}</span>
   </span>
  </button>
  {!blank&&<button className="resign" onClick={()=>open('sign')}><PenLine size={13}/>改木牌</button>}
 </>
}
function Paper({sign,decor,letter,save}){
 const [text,write]=useState(letter),[editing,setEdit]=useState(sign||!letter)
 const [a,front]=useState(decor.front),[b,back]=useState(decor.back)
 if(!editing)return <article className="airmail"><h2>纸飞机里的信</h2><p style={{whiteSpace:'pre-wrap'}}>{text}</p><button className="append" onClick={()=>setEdit(true)}>修改信件</button></article>
 return <form onSubmit={e=>{e.preventDefault();save(a.trim(),b.trim(),text.trim())}}>
 <h2>{sign?'给木牌写字':'给纸飞机写一封信'}</h2>
 {sign?<><label>正面 · 最多 4 个字<input maxLength={4} value={a} placeholder="给这里取个名字" onChange={e=>front(e.target.value)}/></label>
 <label>背面 · 最多 5 个字<input maxLength={5} value={b} placeholder="翻过来才能看见" onChange={e=>back(e.target.value)}/></label></>:<label>信的内容<textarea rows={7} maxLength={3000} value={text} placeholder="想让接住它的人读到什么？" onChange={e=>write(e.target.value)}/></label>}
 <div className="row"><button className="primary">保存{sign?'木牌':'信件'}</button><button type="button" onClick={()=>{if(sign){front('');back('')}else write('')}}>清空</button></div><small>清空后保存，就能恢复留白。</small>
 </form>
}
export default function App(){
const [list,set]=useState<Wish[]>([]),[page,go]=useState(0),actor=0,[menu,toggle]=useState(false),[mode,show]=useState(''),[id,pick]=useState(''),[busy,wait]=useState(false),[err,error]=useState(''),[loaded,ready]=useState(false),[pr,P]=useState(-1),[au,A]=useState(-1),[ki,K]=useState(-1),[st,S]=useState(-1),[tab,T]=useState(-1),[search,Q]=useState(''),dialog=useRef<HTMLDialogElement>(null)
const [decor,apply]=useState(initial),[prefs,loadedPrefs]=useState('pending')
const letter=decor.letter
const [tip,tipSet]=useState(()=>!sessionStorage.getItem('later-dismiss'))
function dismiss(){tipSet(false);sessionStorage.setItem('later-dismiss','1')}
async function savePaper(front,back,text){
 try{
 const next=mode==='sign'?{...decor,front,back}:{...decor,letter:text}
 const r=await fetch('/preferences',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(next)})
 if(!r.ok){error('内容可能已变化，请刷新核对后重试。');return}
 apply(await r.json())
 show('')
 }catch{error('暂时无法保存，请检查浏览器存储空间。')}
}
const names=[decor.one,decor.two]
async function preferences(){
 loadedPrefs('pending')
 try{
 const r=await fetch('/preferences')
 if(!r.ok)throw Error()
 apply(await r.json() as typeof initial);loadedPrefs('ready')
 }catch{loadedPrefs('error')}
}
useEffect(()=>{document.title='Later, Us · '+decor.title},[decor.title])
const w=list.find(v=>v.id===id),edit=mode==='edit'?w:undefined
async function sync(action='',body='',data?:unknown,refresh=false){
 if(!refresh)wait(true);error('')
 try{
 let r=await fetch('/api',action?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,body,data,actor,id,rev:w?.rev})}:{cache:'no-store'})
 if(r.status===409){await sync();error('这张卡有了新变化，请核对后再试。');return}
 if(r.status===400&&action==='new'){error('请检查愿望标题和揭晓时间，定时揭晓需要选择未来的北京时间。');return}
 if(!r.ok)throw Error()
 const response=await r.json() as Wish[]|{hidden:boolean}
 if(action==='new')dismiss()
 if(!Array.isArray(response)){show('saved');return}
 let next=response;next.sort((a,b)=>(b.revealedAt??b.events[0].at)-(a.revealedAt??a.events[0].at));set(next);ready(true)
 if(action==='delete'){pick('');show('')}else if(action==='new'){pick(r.headers.get('X-Wish-Id')||next[0].id);show('view')}
 else if(action)show('view')
 }catch{error('未能同步，请检查本机服务或刷新后重新登录。')}finally{if(!refresh)wait(false)}
}
useEffect(()=>{
 preferences()
 if(new URLSearchParams(location.search).has('shelf'))go(4)
 sync()},[])
useEffect(()=>{
 if(mode)return
 const refresh=()=>{if(!document.hidden)sync('', '', undefined,true)}
 const timer=window.setInterval(refresh,60000)
 window.addEventListener('focus',refresh)
 return ()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh)}
},[mode])
// Refresh only an open, completed card. Never replace a draft or open a letter.
useEffect(()=>{
 if(mode!=='view'||busy||w?.state!==2||w.notes[1])return
 const controller=new AbortController()
 let pending=false
 const check=async()=>{
  if(pending||document.hidden)return
  pending=true
  try{
   const r=await fetch('/api',{cache:'no-store',signal:controller.signal})
   if(!r.ok)return
   const cards:Wish[]=await r.json()
   const newer=cards.find(card=>card.id===id)
   if(controller.signal.aborted||!newer)return
   set(old=>old.map(card=>card.id===id&&card.rev<newer.rev?newer:card))
  }catch{/* An explicit refresh is also available. */}
  finally{pending=false}
 }
 const timer=window.setInterval(check,10000)
 window.addEventListener('focus',check)
 return ()=>{controller.abort();window.clearInterval(timer);window.removeEventListener('focus',check)}
},[mode,id,busy,w?.state,w?.notes[1]])
useEffect(()=>{let d=dialog.current!;if(mode){if(!d.open)d.showModal();d.scrollTop=0}else d.close()},[mode,id])
function view(v:Wish){pick(v.id);show('view')}
function change(n:number){history.replaceState(null,'',location.pathname+(n===4?'?shelf=1':''));go(n);P(-1);A(-1);K(-1);S(-1);T(-1);Q('');toggle(false);window.scrollTo(0,0)}
function card(v:Wish){
 let i=['first0','first1','first2'].indexOf(v.id)
 return <button key={v.id} className={'card c'+(i<0?v.priority:i)} onClick={()=>view(v)}>
 <span className="card-top"><Priority p={v.priority}/>{v.revealedAt&&<span className="book-tab"><Gift size={16}/>秘密揭晓</span>}</span><h3>{v.title}</h3><span className={'status s'+v.state}>{states[v.state]}</span><Art i={i<0?[6,5,5,8,7][v.kind]:i}/>
 <footer><Art i={v.author+3}/><span className="shortname" title={names[v.author]}>{names[v.author]}</span><time>{date(v.events[0].at)}</time></footer></button>
}
function notes(v:Wish){return <div className="notes">{names.map((n,i)=><section key={n}><b><Art i={i+3}/>{n}</b><p>{v.notes[i]}</p>
{v.events.filter(e=>e.msg==='追加了后记'&&e.actor===i).map((e,j)=>
  <div className="postscript" key={j}>
    <time>后记 · {date(e.at)} {new Date(e.at+28800000).toISOString().slice(11,16)}</time>
    <p>{e.body}</p>
  </div>)}
{actor===i&&<button className="append" onClick={()=>{pick(v.id);show('postscript')}}><Feather size={16}/>追加后记</button>}
</section>)}</div>}
const events=list.flatMap(v=>v.events.map(e=>({...e,v}))).sort((a,b)=>b.at-a.at)
function log(only?:Wish){return <div className="log">{events.filter(e=>!only||e.v===only).map((e,i)=><article key={i}><time>{date(e.at)}　{new Date(e.at+28800000).toISOString().slice(11,16)}</time><div>{names[e.actor]}{e.source==='mcp'?'（插件）':''} · {e.msg} {!only&&<button onClick={()=>view(e.v)}>《{e.v.title}》</button>}</div>{e.body&&<p>{e.body}</p>}</article>)}</div>}
let visible=page===0?list.filter(v=>tab<0?v.state<=2:tab===2?[2,3].includes(v.state):v.state===tab).sort((a,b)=>tab===2?completed(b)-completed(a):0).slice(0,6):list.filter(v=>(pr<0||pr===v.priority)&&(au<0||au===v.author)&&(ki<0||ki===v.kind)&&(st<0||v.state===st)&&[v.title,v.tags,v.why,v.description].join(' ').includes(search.trim()))
function completed(v:Wish){return v.events.find(e=>e.msg==='我们做到了')?.at||0}
function drawer(){pick('');show('drawer')}
const add=<button className="primary" disabled={!loaded} onClick={()=>{pick('');show('new')}}><Plus size={21}/>添加愿望</button>
const empty=(s:string)=><div className="empty"><Art i={5}/>{loaded?s:'正在打开抽屉…'}</div>
const warning=err&&<aside>{err} <button onClick={()=>sync()}>重新同步</button></aside>
return <div className="homebase" data-tone={decor.tone} onClick={()=>menu&&toggle(false)}>
<header><div className="wrap"><button className="logo" onClick={()=>change(0)}><svg width="44" height="44" viewBox="0 0 50 50"><g stroke="#456481" strokeWidth="1.7" strokeLinejoin="round"><path fill="#d3e5ef" d="M3 22L45 6 32 39 22 29 14 36 14 26Z"/><path fill="#fffaf1" d="M3 22L45 6 14 26ZM14 36L19 27 45 6 22 29Z"/></g><path fill="#dfa440" d="M10 3Q11 10 17 11Q11 12 10 19Q9 12 3 11Q9 10 10 3"/></svg>Later, Us</button>
<nav>{nav.map((n,i)=>{let I=icons[i];return <button key={n} className={page===i?'active':''} onClick={()=>change(i)}><I size={19}/>{n}</button>})}</nav>
<div className="identity"><button title={names[actor]} aria-expanded={menu} onClick={e=>{e.stopPropagation();toggle(!menu)}}><Art i={actor+3}/><span className="shortname">{names[actor]}</span><ChevronDown size={16}/></button>{menu&&<div className="menu"><small>我的小家</small><button className="manage" onClick={()=>{pick("");show("decorate")}}><Palette size={16}/>装扮小家</button><button className="manage" onClick={drawer}><Gift size={16}/>秘密抽屉</button>
<button className="manage" onClick={()=>{pick('');show('access')}}><LockKeyhole size={16}/>MCP 权限</button>
<button className="manage" onClick={()=>{pick('');show('move')}}><PackageOpen size={16}/>搬家小箱子</button>
<button className="manage" onClick={async()=>{if((await fetch('/logout',{method:'POST'})).ok)location.reload()}}>退出登录</button></div>}</div></div></header>
<main className="wrap">{!mode&&warning}
{page===0?<><section className="hero"><h1 className={decor.title.length>5?"long":""}>{decor.title}</h1><p>{decor.first}<br/>{decor.second}</p>{add}<Hill key={decor.front+"|"+decor.back} front={decor.front} backText={decor.back} letter={letter} open={m=>{pick("");show(m)}}/></section>
<div className="row tabs">{['最近的愿望','正在发生','我们做到了'].map((n,i)=><button key={n} className={tab===[-1,1,2][i]?'chosen':''} onClick={()=>T([-1,1,2][i])}>{!i&&<Star size={23} color="#c58b31" fill="#ffda84"/>}{n}</button>)}<button className="all" onClick={()=>change(1)}>查看全部</button></div></>:page===4?<Shelf names={names} actor={actor} open={m=>{pick("");show(m)}}/>:<div className="row title"><h2>{nav[page]}</h2>{page===1&&<div className="row wall-actions"><button className="append" onClick={drawer}><Gift size={16}/>秘密抽屉</button>{add}</div>}</div>}
{page===1&&<div className="row filters"><input placeholder="搜索愿望或标签" value={search} onChange={e=>Q(e.target.value)}/><Filters label="全部优先级" options={ps} value={pr} onChange={P}/><Filters label="全部提出者" options={names} value={au} onChange={A}/><Filters label="全部类型" options={kinds} value={ki} onChange={K}/><Filters label="全部状态" options={states} value={st} onChange={S}/></div>}
{page<2&&(loaded&&tip&&!list.length&&tab===-1&&!search&&pr+au+ki+st===-4?<div className="invitation"><button onClick={()=>{pick('');show('new')}}><Art i={6}/><span><strong>来尝试一下吧！</strong><small>点这里，写下第一个愿望</small></span><Plus size={22}/></button><button aria-label="收起引导" onClick={dismiss}><X size={17}/></button></div>:visible.length?<div className="grid">{visible.map(card)}</div>:empty(page?'没有找到符合条件的愿望。':'这一页还空着，慢慢来。'))}
{page===2&&<><p>发生以后，我们记住了什么？</p>{list.some(v=>v.state===3)?list.filter(v=>v.state===3).sort((a,b)=>completed(b)-completed(a)).map(v=><article key={v.id} className="memory"><time>{date(v.events[0].at)} 提出　·　{date(completed(v))} 做到了</time><h3>{v.title}</h3>{notes(v)}<button onClick={()=>view(v)}><BookOpen size={16}/>回看与续写</button></article>):empty('等两张纸条一起打开，回忆就会留在这里。')}{[2,4,5].map((s,i)=>list.some(v=>v.state===s)&&<section key={s}><h3>{['等着拆开的信','暂时搁置','我们曾经想过'][i]}</h3><div className="grid">{list.filter(v=>v.state===s).map(card)}</div></section>)}</>}
{page===3&&(events.length?log():empty("写下愿望后，时间线就从这里开始。"))}
<div className="end">✧　我们还有很多以后。　✧</div></main>
<dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)show('')}}><button className="close" disabled={busy} aria-label="关闭" onClick={()=>show('')}><X/></button>{warning}
<fieldset disabled={busy}>

{mode==='access'&&<Access name={names[1]}/>}
{mode==='move'&&<Moving wait={wait}/>}
{mode==='decorate'&&(prefs==='ready'?<Decorate current={decor} wait={wait} apply={v=>{apply(v);show('')}}/>:prefs==='error'?<button onClick={preferences}>未能读取装扮，点此重试</button>:<p>正在打开颜料盒…</p>)}
{(mode==='drawer'||mode==='saved')&&<Drawer nickname={names[actor]} actor={actor} saved={mode==='saved'} create={()=>{pick('');show('new')}} opened={async key=>{await sync();pick(key);show('view')}}/>}
{mode==='reader'&&<Reader label={w?'回到愿望卡':page===4?'回到书架':'关闭'} back={()=>show(w?'view':'')}/>}
{mode==="photo"&&<div className="story"><h2>山坡的午后</h2><img src="/sky.png" alt="小熊和小兔坐在山顶"/></div>}
{(mode==="plane"||mode==="sign")&&<Paper sign={mode==="sign"} decor={decor} letter={letter} save={savePaper}/>}

{(mode==='new'||mode==='edit')&&<form onSubmit={e=>{e.preventDefault();let f=Object.fromEntries(new FormData(e.currentTarget));sync(mode,'',{...f,kind:+f.kind,priority:+f.priority})}}>
<h2>{edit?'修改愿望':'添加愿望'}</h2><b><Art i={actor+3}/>{names[actor]} · {edit?'正在修改':'提出愿望'}</b>
<label>愿望<input name="title" required pattern=".*\S.*" maxLength={100} defaultValue={edit?.title} placeholder="以后想一起做什么？"/></label>
<div className="pair">{[ps,kinds].map((opts,j)=><label key={j}>{j?'愿望类型':'优先级'}<select name={j?'kind':'priority'} defaultValue={(j?edit?.kind:edit?.priority)??(j?0:1)}>{opts.map((o,i)=><option key={o} value={i}>{o}</option>)}</select></label>)}</div>
<label>为什么想做<textarea name="why" maxLength={2000} defaultValue={edit?.why} placeholder="写下现在的心情…"/></label>
<label>愿望描述<textarea name="description" maxLength={2000} defaultValue={edit?.description}/></label>
<label>标签<input name="tags" maxLength={200} defaultValue={edit?.tags} placeholder="用空格或逗号分隔"/></label>{edit?<button className="primary">保存修改</button>:<Timing/>}</form>}
{!w&&mode==='view'&&<p>这张愿望卡已不在列表中，请关闭后查看愿望墙。</p>}
{w&&mode==='view'&&<>
<Priority p={w.priority}/><h2>{w.title}</h2><b><Art i={3+w.author}/>{names[w.author]} · {date(w.events[0].at)} · {kinds[w.kind]}</b>
{w.revealedAt&&<div className="notice row"><Gift size={18}/>{date(w.revealedAt)} · 藏在抽屉里的愿望揭晓啦</div>}

<p>{w.description}</p>{w.why&&<div className="why">为什么想做<p>{w.why}</p></div>}<p>{w.tags.split(/[，,\s]+/).filter(Boolean).map(t=>'#'+t+' ')}</p>
<div className="row actions"><span className={'status s'+w.state}>{states[w.state]}</span>
{w.state<2&&<><button className="primary" onClick={()=>sync(w.state?'done':'start')}>{w.state?'我们做到了':'开始一起做'}</button><button onClick={()=>show('pause')}>搁置</button><button onClick={()=>show('stop')}>不做了</button></>}
{w.state>=4&&<button className="primary" onClick={()=>sync('resume')}>重新点亮</button>}
<button onClick={()=>show('edit')}><PenLine size={16}/>修改</button><button onClick={()=>{if(confirm('删除这条愿望和它的纸条、时间记录？'))sync('delete')}}>删除愿望</button></div>
{w.state===2&&<section className="seal"><Art i={5}/><h3>给彼此的小纸条</h3>{names.map((n,i)=><button key={n} className={actor===i?'on':''} type='button' disabled>{n} · {w.notes[i]?'已封好':'待写'}</button>)}
{w.notes[0]&&w.notes[1]?<p><button className="primary" onClick={()=>sync('open')}>现在一起打开</button></p>:w.notes[actor]?<div role="status"><p>你的纸条已经放进去了。<br/>等 {names[1]} 封好另一张，就能一起拆开。</p><small>停留在这里，每 10 秒检查一次。</small><button type="button" onClick={()=>sync()}>现在刷新</button></div>:<button className="primary" onClick={()=>show('note')}>以 {names[actor]} 的身份写纸条</button>}</section>}
{w.state===3&&notes(w)}
<div className="row title"><h3>时间记录</h3><button onClick={()=>show('comment')}><Feather size={16}/>{w.state===3?'续写回忆':'写留言'}</button></div>{log(w)}</>}
{w&&['note','pause','stop','comment','postscript'].includes(mode)&&<form onSubmit={e=>{e.preventDefault();const body=String(new FormData(e.currentTarget).get('body'));if(mode==='postscript'&&!body.trim()){error('写下一点想说的话再保存吧。');return}sync(mode,body)}}><h2>{{postscript:'追加后记',note:'给彼此的小纸条',pause:'暂时搁置',stop:'我们决定不做了',comment:w.state===3?'续写回忆':'写留言'}[mode]}</h2><b><Art i={3+actor}/>{names[actor]} · {w.title}</b>
<p>{mode==='postscript'?'原信会原样保留。后记会署上你的名字和时间，保存在你的纸条下方和共同时间线上。':mode==='note'?'封好后无法修改。等两张都放进来，再一起打开。':mode==='comment'?'这段话会出现在共同时间线上。':'愿望和记录会保留，以后还可以重新点亮。'}</p>
<textarea rows={6} required={['note','comment','postscript'].includes(mode)} maxLength={4000} name="body" placeholder={mode==='postscript'?'读完彼此的信，还有什么想告诉对方？':mode==='note'?'真的做到了，哪一刻和想象中不一样？':mode==='comment'?'想说些什么？':'为什么改变了想法？（可选）'}/><div className="row"><button className="primary">{mode==='note'?<><LockKeyhole size={16}/>封好纸条</>:mode==='postscript'?'保存后记':'确认保存'}</button><button type="button" onClick={()=>show('view')}>返回</button></div></form>}
</fieldset></dialog></div>}

import {Reader} from './reader'
import {Login,Access} from './login'
import Moving from './moving'
import {createRoot} from 'react-dom/client'
createRoot(document.getElementById('root')!).render(<Login><App/></Login>)