import {cipher,derive,magic,seal,unseal,type Book,type Plan} from './box'
type Progress=(msg:string)=>void
const broken='文件不完整或格式不对。请选择原始 .later 搬家包。'
async function request(action:string,body:Blob,extra:Record<string,string>={}){
 const r=await fetch('/move?action='+action,{method:'POST',headers:{'Content-Type':'application/octet-stream','x-later-box':'1',...extra},body,redirect:'error'})
 if(r.status===409)throw Error('站点内容已变化，请重新预览。已加入的收藏会自动跳过。')
 if(r.status===400)throw Error('密码不正确、文件受损或版本不兼容，请重新检查。')
 if(!r.ok)throw Error('暂时无法完成，请检查连接后重试。')
 return r
}
const preview=async(body:Blob)=>await (await request('preview',body)).json() as Plan
function frame(data:ArrayBuffer){
 const size=new ArrayBuffer(4)
 new DataView(size).setUint32(0,data.byteLength)
 return new Blob([size,data])
}
const label=(b:Book,i:number)=>b.id+'/'+i
export async function pack(password:string,progress:Progress){
 const salt=crypto.getRandomValues(new Uint8Array(16))
 const raw=await derive(password,salt),key=await cipher(raw)
 const manifest=await (await request('export',new Blob([raw]))).arrayBuffer()
 const plan=await preview(new Blob([raw,manifest]))
 const parts:BlobPart[]=[magic,salt,frame(manifest)]
 for(const [k,b] of plan.books.entries()){
  progress('正在打包收藏 '+(k+1)+' / '+plan.books.length)
  for(const [i,type] of b.data.types.entries()){
   const r=await fetch('/shelf?file='+b.id+'&n='+i,{redirect:'error'})
   if(!r.ok||r.headers.get('content-type')?.split(';')[0]!==type)throw Error('有附件未能读取，已停止打包。请检查书架后重试。')
   parts.push(frame(await seal(key,label(b,i),await r.arrayBuffer())))
  }
 }
 return {file:new Blob(parts,{type:'application/octet-stream'}),plan}
}
export async function inspect(file:Blob,password:string,progress:Progress){
 if(await file.slice(0,4).text()!==magic||file.size<52)throw Error(broken)
 const raw=await derive(password,new Uint8Array(await file.slice(4,20).arrayBuffer())),key=await cipher(raw)
 let offset=20
 async function next(){
  if(offset+4>file.size)throw Error(broken)
  const size=new DataView(await file.slice(offset,offset+4).arrayBuffer()).getUint32(0)
  offset+=4
  if(size<28||offset+size>file.size)throw Error(broken)
  const part=file.slice(offset,offset+size)
  offset+=size
  return part
 }
 const body=new Blob([raw,await next()])
 const plan=await preview(body)
 const start=offset
 async function walk(write:boolean){
  offset=start
  for(const [k,b] of plan.books.entries()){
   progress((write?'正在迁入':'正在校验')+'收藏 '+(k+1)+' / '+plan.books.length)
   const skip=plan.existing.includes(b.id)
   const f=new FormData()
   for(const [i,type] of b.data.types.entries()){
    const block=await next()
    if(write&&skip)continue
    const plain=await unseal(key,label(b,i),await block.arrayBuffer()).catch(()=>{throw Error('附件校验失败，请使用未被修改的原始搬家包。')})
    if(write)f.append('files',new Blob([plain],{type}),'file')
   }
   if(!write||skip)continue
   for(const [k,v] of Object.entries({restore:b.id,at:b.at,archived:b.archived,title:b.data.title,actor:b.data.actor,note:b.data.note}))f.set(k,String(v))
   const r=await fetch('/shelf',{method:'POST',headers:{'x-shelf':'1'},body:f,redirect:'error'})
   if(!r.ok)throw Error('收藏迁入中断。已迁入的会保留，请重新预览后继续。')
  }
  if(offset!==file.size)throw Error(broken)
 }
 await walk(false)
 return {plan,commit:async(decor:boolean)=>{
  await walk(true)
  progress('正在安放愿望与纸条…')
  const r=await request('commit',body,{'x-stamp':plan.stamp,'x-decor':decor?'yes':'no'})
  const {saved,planned}=await r.json() as {saved:number,planned:number}
  if(saved!==planned)throw Error('部分记录刚有变化，已保留当前版本。请重新预览。')
 }}
}
