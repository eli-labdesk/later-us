import type {Store,Statement} from '../server/store'
import {env} from './store'
import {z} from 'zod'
import {cipher,seal,unseal,type Plan} from '../lib/box'
import {lengths} from '../lib/decor'
export const dynamic='force-dynamic'
const num=z.number().int().nonnegative().max(8640000000000000)
const actor=num.max(1),text=z.string(),origin=z.enum(['web','mcp'])
const wish=z.object({
 id:text.regex(/^(first[012]|[a-f0-9-]{36})$/),author:actor,title:text.min(1),why:text,description:text,tags:text,
 priority:num.max(3),kind:num.max(4),state:num.max(5),
 notes:z.object({'0':text.optional(),'1':text.optional()}).strict(),
 events:z.array(z.object({at:num,actor,msg:text,body:text,source:origin.nullish()}).strict()).min(1),
 pending:z.object({origin,at:num}).strict().optional(),revealedAt:num.optional()
}).strict()
const book=z.object({id:text.uuid(),at:num,archived:actor,data:z.object({actor,title:text.min(1).max(60),note:text.max(1000),types:z.array(z.enum(['image/png','image/jpeg','image/webp','application/pdf'])).min(1).max(12)}).strict()})
const prefs=z.object({letter:text.max(3000).default(""),one:text,two:text,front:text,back:text,title:text,first:text,second:text,tone:z.enum(['sky','leaf','rose'])}).strict().refine(v=>v.one!==v.two&&Object.entries(lengths).every(([k,n])=>{
 const s=v[k as keyof typeof lengths]
 return (['front','back'].includes(k)||s.trim())&&!/[\r\n]/.test(s)&&Array.from(s).length<=n
}))
const archive=z.object({at:num,version:z.literal(1),wishes:z.array(z.object({data:wish,rev:num.min(1)})),books:z.array(book),prefs:prefs.nullable()}).strict()
const headers={'Cache-Control':'no-store','Content-Type':'application/octet-stream','X-Content-Type-Options':'nosniff'}
const fail=(status=400)=>new Response(null,{status,headers})
const encode=(x:unknown)=>new TextEncoder().encode(JSON.stringify(x)).buffer
const hash=async(x:unknown)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encode(x)))).join('-')
async function read(db:Store){
 const [w,b,p]=await db.batch<any>(['SELECT * FROM wishes ORDER BY id','SELECT * FROM shelf ORDER BY id','SELECT * FROM preferences WHERE id=1'].map(s=>db.prepare(s)))
 const parse=(r:any)=>({...r,data:JSON.parse(r.data)})
 return {w:w.results.map(parse),b:b.results.map(parse),p:p.results[0]?parse(p.results[0]):null}
}
export async function POST(req:Request){
 if(req.headers.get('content-type')!=='application/octet-stream'||req.headers.get('x-later-box')!=='1')return fail(403)
 const action=new URL(req.url).searchParams.get('action')
 if(!['export','preview','commit'].includes(action||''))return fail()
 const db=env.DB!,bytes=await req.arrayBuffer()
 if(bytes.byteLength<32)return fail()
 const key=await cipher(bytes.slice(0,32))
 const {w,b,p}=await read(db)
 if(action==='export'){
  const data=archive.parse({version:1,at:Date.now(),wishes:w,books:b.map(row=>{
   const {storage,...data}=row.data
   return {...row,data}
  }),prefs:p?.data??null})
  return new Response(await seal(key,'manifest',encode(data)),{headers})
 }
 let data:z.infer<typeof archive>
 try{
  data=archive.parse(JSON.parse(new TextDecoder().decode(await unseal(key,'manifest',bytes.slice(32)))))
  if(new Set(data.wishes.map(x=>x.data.id)).size!==data.wishes.length||new Set(data.books.map(x=>x.id)).size!==data.books.length)return fail()
 }catch{return fail()}
 const index=new Map<string,{data:unknown}>(w.map(row=>[row.id,row]))
 const existing=b.map(row=>row.id)
 const plan:Plan={at:data.at,total:data.wishes.length,books:data.books,existing,hasPrefs:!!p,prefs:!!data.prefs,newCount:0,seeds:0,duplicates:0,conflicts:0,notes:0,events:0,stamp:await hash([w.map(r=>[r.id,r.rev]),p?.rev])}
 const changes:Statement[]=[]
 for(const row of data.wishes){
  const id=row.data.id,old=index.get(id),json=JSON.stringify(row.data)
  plan.events+=row.data.events.length
  plan.notes+=Object.keys(row.data.notes).length
  if(!old){
   plan.newCount++
   changes.push(db.prepare('INSERT INTO wishes(id,data,rev) VALUES(?,?,?)').bind(id,json,row.rev))
  }else if(JSON.stringify(wish.parse(old.data))===json)plan.duplicates++
  else plan.conflicts++
 }
 if(action==='preview')return Response.json(plan,{headers:{'Cache-Control':'no-store'}})
 if(req.headers.get('x-stamp')!==plan.stamp||data.books.some(v=>!existing.includes(v.id)))return fail(409)
 const restore=data.prefs&&req.headers.get('x-decor')==='yes'
 if(restore){
  const value=JSON.stringify(data.prefs)
  changes.push(p?db.prepare('UPDATE preferences SET data=?,rev=rev+1 WHERE id=1 AND rev=?').bind(value,p.rev):db.prepare('INSERT INTO preferences(id,data,rev) VALUES(1,?,1)').bind(value))
 }
 const result=changes.length?await db.batch(changes):[]
 const saved=result.reduce((sum,r)=>sum+r.meta.changes,0)
 return Response.json({saved,planned:changes.length},{headers:{'Cache-Control':'no-store'}})
}
