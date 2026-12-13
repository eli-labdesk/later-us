import {env} from './store'
export const dynamic='force-dynamic'
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
const limit=20*1024*1024
const key=(id:string,n:number)=>'shelf/'+id+'/'+n
export async function GET(req:Request){
 const q=new URL(req.url).searchParams,id=q.get('file'),db=env.DB!
 if(!id){
  const {results}=await db.prepare('SELECT * FROM shelf ORDER BY at DESC').all<{id:string,data:string,at:number,archived:number}>()
  return reply(results.map(({data,...rest})=>({...rest,...JSON.parse(data)})))
 }
 const n=Number(q.get('n'))
 const row=await db.prepare('SELECT data FROM shelf WHERE id=?').bind(id).first<{data:string}>()
 const meta=row&&JSON.parse(row.data)
 const type=meta&&Number.isInteger(n)&&meta.types[n]
 if(!type)return reply({},404)
 const obj=await env.BUCKET!.get(key(meta.storage||id,n))
 if(!obj)return reply({},404)
 return new Response(obj.body,{headers:{'Content-Type':type,'Content-Disposition':(q.has('download')?'attachment':'inline')+'; filename="later-us-'+(n+1)+'.'+type.split('/')[1]+'"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}})
}
async function detect(file:File){
 const s=String.fromCharCode(...new Uint8Array(await file.slice(0,12).arrayBuffer()))
 if(s.startsWith('%PDF-'))return 'application/pdf'
 if(s.startsWith('\xff\xd8\xff'))return 'image/jpeg'
 if(s.startsWith('\x89PNG\r\n\x1a\n'))return 'image/png'
 if(s.startsWith('RIFF')&&s.slice(8)==='WEBP')return 'image/webp'
 return ''
}
export async function POST(req:Request){
 if(req.headers.get('x-shelf')!=='1')return reply({},403)
 const db=env.DB!
 if(req.headers.get('content-type')==='application/json'){
  const {id,archived}=await req.json() as any
  if(typeof id!=='string'||![0,1].includes(archived))return reply({},400)
  const r=await db.prepare('UPDATE shelf SET archived=? WHERE id=?').bind(archived,id).run()
  return r.meta.changes?reply({ok:true}):reply({},404)
 }
 if(Number(req.headers.get('content-length'))>limit+65536)return reply({},413)
 const f=await req.formData(),title=String(f.get('title')||'').trim(),note=String(f.get('note')||'').trim(),actor=f.get('actor')
 const files=f.getAll('files').filter((v):v is File=>typeof v!=='string')
 if(!title||title.length>60||note.length>1000||!['0','1'].includes(String(actor))||!files.length||files.length>12||files.reduce((a,b)=>a+b.size,0)>limit)return reply({},400)
 const types=await Promise.all(files.map(detect))
 if(types.includes('')||(types.includes('application/pdf')&&types.length>1))return reply({},415)
 const restore=f.has('restore')
 const id=restore?String(f.get('restore')):crypto.randomUUID()
 const at=restore?Number(f.get('at')):Date.now(),archived=restore?Number(f.get('archived')):0
 if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)||!Number.isSafeInteger(at)||at<0||at>8640000000000000||![0,1].includes(archived))return reply({},400)
 if(restore&&await db.prepare('SELECT id FROM shelf WHERE id=?').bind(id).first())return reply({skipped:true})
 // A unique storage namespace prevents concurrent imports from replacing live objects.
 const storage=restore?crypto.randomUUID():id
 const data={title,note,actor:Number(actor),types,storage}
 const written:string[]=[]
 try{
  for(const [i,file] of files.entries()){
   await env.BUCKET!.put(key(storage,i),await file.arrayBuffer())
   written.push(key(storage,i))
  }
  await db.prepare('INSERT INTO shelf(id,at,data,archived) VALUES(?,?,?,?)').bind(id,at,JSON.stringify(data),archived).run()
  return reply({id,at,...data,archived})
 }catch{
  if(written.length)await env.BUCKET!.delete(written)
  return reply({},503)
 }
}
