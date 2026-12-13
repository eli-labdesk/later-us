'use client'
import {useState,useEffect,useRef} from 'react'
import {Plus,X,ChevronLeft,ChevronRight,Download,Search,Archive,BookOpen} from 'lucide-react'
type Item={id:string,title:string,note:string,types:string[],actor:number,at:number,archived:number}
const base={actor:1,at:0,archived:0}
const originals:Item[]=[
 {...base,id:'reader',title:'云住在哪里？',note:'四页小绘本',types:['application/pdf']},
 {...base,id:'hill',title:'山坡的午后',note:'山坡的午后',types:['image/png']},
 {...base,id:'plane',title:'纸飞机',note:'打开或写一封信',types:[]}
]
const category=(v:Item)=>!v.types.length?'信件':v.types[0]==='application/pdf'?'书籍':v.types.length>1?'纪念册':'照片'
const url=(v:Item,n=0)=>v.id==='hill'?'/sky.png':'/shelf?file='+v.id+'&n='+n
const date=(v:Item,names:string[])=>names[v.actor]+' · '+new Date(v.at+28800000).toISOString().slice(0,10).replaceAll('-','.')
export default function Shelf({names,actor,open}:{names:string[],actor:number,open:(m:string)=>void}){
 const [items,set]=useState<Item[]>([]),[query,search]=useState(''),[tab,choose]=useState('全部'),[item,select]=useState<Item|null>(null),[n,turn]=useState(0)
 const [busy,wait]=useState(false),[error,warn]=useState(''),[status,msg]=useState('正在整理书架…')
 const dialog=useRef<HTMLDialogElement>(null)
 async function load(){
  try{const r=await fetch('/shelf');if(!r.ok)throw Error();set(await r.json());msg('')}
  catch{msg('书架暂时没能同步，点这里重试')}
 }
 useEffect(()=>{load()},[])
 const list=[...originals,...items].filter(v=>(tab==='已收起'?v.archived:!v.archived&&(tab==='全部'||category(v)===tab))&&(v.title+' '+v.note).toLowerCase().includes(query.trim().toLowerCase()))
 function view(v:Item|null){
  if(v?.id==='plane'||v?.id==='reader')return open(v.id)
  dialog.current?.querySelector('form')?.reset();select(v);warn('');turn(0);dialog.current?.showModal();dialog.current!.scrollTop=0
 }
 async function save(form?:FormData){
  const headers:Record<string,string>={'x-shelf':'1'}
  if(form){
   const files=form.getAll('files') as File[]
   if(!String(form.get('title')).trim())return warn('给这份收藏起个名字吧。')
   if(files.length>12||files.reduce((a,b)=>a+b.size,0)>20*1024*1024)return warn('一次最多 12 张，总大小请控制在 20 MB 以内。')
   form.set('actor',String(actor))
  }else headers['content-type']='application/json'
  wait(true);warn('')
  try{
   const archived=item?.archived?0:1
   const r=await fetch('/shelf',{method:'POST',headers,body:form||JSON.stringify({id:item?.id,archived})})
   if(r.status===415)return warn('请单独选一份 PDF，或只选 JPG、PNG、WebP 图片。')
   if(!r.ok)throw Error()
   const data=await r.json() as Item
   set(prev=>form?[data,...prev]:prev.map(v=>v.id===item?.id?{...v,archived}:v))
   if(form){choose('全部');search('')}
   dialog.current?.close()
  }catch{warn('没能保存，请检查网络后再试。')}finally{wait(false)}
 }
 const file=item?url(item,n):''
 return <section className="shelf">
 <div className="shelfhead"><div><h2>共同书架</h2><p>把想再看一遍的日子，放在这一层。</p>
 <button className="primary" onClick={()=>view(null)} disabled={!!status}><Plus size={19}/>添加收藏</button></div><img src="/reading.png" alt="小熊和兔子靠在一起看书"/></div>
 <div className="shelftools"><div>{['全部','书籍','照片','纪念册','信件','已收起'].map(t=><button aria-pressed={t===tab} key={t} onClick={()=>choose(t)}>{t}</button>)}</div>
 <label><Search size={17}/><input type="search" aria-label="搜索书架" placeholder="搜索名字或小注" value={query} onChange={e=>search(e.target.value)}/></label></div>
 {status&&<button onClick={load}>{status}</button>}
 <div className="shelfgrid">{list.map(v=><button key={v.id} className="collect" onClick={()=>view(v)}>
 <span className="still">{v.id==='reader'?<img className="bookjacket" src="/reading.png" alt=""/>:v.id==='plane'?<i className="art" style={{backgroundPosition:'100% 50%'}}/>:category(v)==='书籍'?<span className="bookjacket"><BookOpen/>{v.title.slice(0,20)}</span>:<img className={v.types.length>1?'photo stack':'photo'} loading="lazy" src={url(v)} alt=""/>}</span>
 <strong>{v.title}</strong><small>{category(v)}{v.types.length>1?' · '+v.types.length+' 张':''}　{v.at?date(v,names):v.id==='hill'?'第一张合照':v.note}</small></button>)}</div>
 {!status&&!list.length&&<p className="shelfempty">{query?'没找到，换个词试试？':tab==='已收起'?'还没有收起的收藏。':'这里还空着，等你来放第一份收藏。'}</p>}
 <dialog ref={dialog} onCancel={e=>{if(busy)e.preventDefault()}}>
 <button className="close" aria-label="关闭" disabled={busy} onClick={()=>dialog.current?.close()}><X/></button>
 {item?<div className="album"><h2>{item.title}</h2><small>{item.at?date(item,names):'山坡 · 第一张合照'}</small>
 {category(item)==='书籍'?<iframe src={file} title={item.title}/>:<a href={file} target="_blank" rel="noopener"><img key={file} src={file} alt={item.title+' '+(n+1)}/></a>}
 {item.types.length>1&&<div className="row"><button aria-label="上一张" disabled={!n} onClick={()=>turn(n-1)}><ChevronLeft/></button>{n+1} / {item.types.length}<button aria-label="下一张" disabled={n===item.types.length-1} onClick={()=>turn(n+1)}><ChevronRight/></button></div>}
 <p>{item.note}</p><div className="row"><a href={file} target="_blank" rel="noopener">单独打开</a><a href={file+(item.at?'&download=1':'')} download><Download size={16}/>下载{item.types.length>1?'这一张':''}</a>{!!item.at&&<button disabled={busy} onClick={()=>save()}><Archive size={16}/>{item.archived?'放回书架':'收起'}</button>}</div></div>
 :<form onSubmit={e=>{e.preventDefault();save(new FormData(e.currentTarget))}}><h2>添加收藏</h2>
 <fieldset disabled={busy}><label>选一份 PDF 或 1–12 张照片<input required type="file" name="files" multiple accept=".pdf,.png,.jpg,.jpeg,.webp"/></label><small>支持 JPG、PNG、WebP。多张照片会装订成一本纪念册，合计最多 20 MB。</small>
 <label>名字<input name="title" maxLength={60} required placeholder="给这份收藏起个名字"/></label>
 <label>小注（选填）<textarea name="note" maxLength={1000} placeholder="那天有什么想记住的？"/></label>
 <button className="primary">{busy?'正在上架…':'放上书架'}</button></fieldset></form>}
 {error&&<p role="alert">{error}</p>}</dialog>
 </section>
}
