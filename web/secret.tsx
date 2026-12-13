
'use client'
import {useEffect,useState} from 'react'
import {Gift,Clock,LockKeyhole,Sun} from 'lucide-react'

const local=(t:number)=>new Date(t+28800000).toISOString().slice(0,16)
const display=(t:number)=>local(t).replace('T',' ').replaceAll('-','.')
type Secret={id:string,title:string,created:number,at:number}
export function Timing(){
 const [type,choose]=useState('now')
 return <div className="timing">
  <div className="row"><Gift size={18}/>什么时候让对方看见？</div>
  <div className="options">{['直接许愿','手动揭晓','定时揭晓'].map((text,i)=>{
    const Icon=[Sun,LockKeyhole,Clock][i],value=['now','manual','timed'][i]
    return <label key={text}><input type="radio" name="visibility" value={value} checked={type===value} onChange={()=>choose(value)}/><Icon size={16}/>{text}</label>
  })}</div>
  {type==='timed'&&<label>揭晓时间（北京时间）<input type="datetime-local" name="when" min={local(Date.now()+60000)} required/></label>}
  {type!=='now'&&<small>{type==='manual'?'想好了再从秘密抽屉里揭晓。':'到点后，刷新页面或再次打开就能看见。'}揭晓前不在愿望墙和时间线显示。</small>}
  <button className="primary">{type==='now'?'许下愿望':<><LockKeyhole size={16}/>藏好愿望</>}</button>
 </div>
}

export function Drawer({nickname,actor,create,opened,saved}:{nickname:string,actor:number,create:()=>void,opened:(id:string)=>void,saved:boolean}){
 const [rows,set]=useState<Secret[]>([]),[loading,wait]=useState(true),[err,error]=useState(''),[selected,pick]=useState(''),[confirm,ask]=useState(false),[when,time]=useState(''),[message,say]=useState(saved?'藏好啦，等你选的那一刻。':'')
 async function run(action='list',id='',date=''){
  wait(true);error('')
  try{
   const r=await fetch('/drawer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,actor,id,when:date})})
   if(!r.ok){error(r.status===409?'愿望状态已经改变，请刷新查看。':'请选一个未来的北京时间。');return}
   if(action==='reveal'){opened(id);return}
   if(action==='change'){pick('');say('揭晓方式已更新。');await run();return}
   set(await r.json() as Secret[])
  }catch{error('抽屉暂时打不开，请重试。')}finally{wait(false)}
 }
 useEffect(()=>{run()},[actor])
 return <section className="drawer">
  <h2><Gift size={25}/> 秘密抽屉</h2>
  <p>{nickname} · 在网页上藏好的愿望</p>
  <small>这里只放你自己藏好的愿望。伙伴的惊喜要等揭晓后才能看到。</small>
  {err?<aside>{err} <button onClick={()=>run()}>刷新</button></aside>:message&&<p role="status" className="notice">{message}</p>}
  {!rows.length&&!err&&<div className="empty"><i className="art" style={{backgroundPosition:'100% 50%'}}/>{loading?'正在打开…':'这里还空着，藏一个小惊喜吧。'}</div>}
  {rows.map(item=><article className="parcel" key={item.id}>
   <small>{display(item.created)} 藏好</small><h3>{item.title}</h3>
   <div className="row">{item.at?<><Clock size={16}/>{display(item.at)} 揭晓（北京时间）</>:<><LockKeyhole size={16}/>等你亲手揭晓</>}</div>
   {selected!==item.id?<div className="row choices">
    <button className="append" disabled={loading} onClick={()=>{pick(item.id);ask(true);say('')}}>现在揭晓</button>
    <button disabled={loading} onClick={()=>{pick(item.id);ask(false);time(item.at?local(item.at):'');say('')}}>更改时间</button>
   </div>:confirm?<><p>揭晓后，双方都能看见这张愿望卡，无法重新藏起。</p>
    <div className="row choices"><button className="primary" disabled={loading} onClick={()=>run('reveal',item.id)}>确认揭晓</button><button onClick={()=>pick('')}>再等等</button></div></>:
    <form onSubmit={e=>{e.preventDefault();run('change',item.id,when)}}><label>北京时间<input type="datetime-local" required value={when} min={local(Date.now()+60000)} onChange={e=>time(e.target.value)}/></label>
    <div className="row choices"><button disabled={loading} className="append">保存时间</button>{!!item.at&&<button disabled={loading} type="button" onClick={()=>run('change',item.id,'manual')}>改为手动</button>}<button type="button" onClick={()=>pick('')}>取消</button></div></form>}
  </article>)}
  <button className="primary" onClick={create} disabled={loading}><Gift size={17}/>再许个愿</button>
 </section>
}
