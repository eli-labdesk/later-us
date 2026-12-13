import {env} from './store'
import {initial,lengths} from '../lib/decor'
export const dynamic='force-dynamic'
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
export async function GET(){
 const row=await env.DB!.prepare('SELECT data,rev FROM preferences WHERE id=1').first<{data:string,rev:number}>()
 return reply(row?{...initial,...JSON.parse(row.data),rev:row.rev}:initial)
}
export async function POST(req:Request){
 if(req.headers.get('content-type')!=='application/json')return reply({},415)
 const value=await req.json().catch(()=>null) as any
 if(!Number.isSafeInteger(value?.rev)||value.rev<0||!['sky','leaf','rose'].includes(value.tone))return reply({},400)
 const data:Record<string,string>={tone:value.tone}
 for(const [key,max] of Object.entries(lengths)){
  const s=value[key]
  if(typeof s!=='string'||(!['front','back'].includes(key)&&!s.trim())||((key==='one'||key==='two')?Array.from(s).length:s.length)>max||/[\r\n]/.test(s))return reply({},400)
  data[key]=s.trim()
 }
 if(data.one===data.two)return reply({},400)
 if(typeof value.letter!=='string'||value.letter.length>3000)return reply({},400)
 data.letter=value.letter
 const rev=value.rev
 const result=await (rev===0?
  env.DB!.prepare('INSERT OR IGNORE INTO preferences(id,data,rev) VALUES(1,?,1)').bind(JSON.stringify(data)):
  env.DB!.prepare('UPDATE preferences SET data=?,rev=rev+1 WHERE id=1 AND rev=?').bind(JSON.stringify(data),rev)).run()
 return result.meta.changes?reply({...data,rev:rev+1}):reply({},409)
}
