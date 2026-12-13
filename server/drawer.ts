import {env} from './store'
import {webOnly,releaseAt,unveil,unveilDue} from '../lib/secrets'
export const dynamic='force-dynamic'
export async function POST(req:Request){
 const send=(x:unknown,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'no-store'}})
 if(req.headers.get('content-type')!=='application/json')return send({},400)
 const {actor,id,action,when}=await req.json() as any
 if(actor!==0)return send({},400)
 const db=env.DB!
 await unveilDue(db)
 if(action==='list'){
  const {results}=await db.prepare("SELECT id,json_extract(data,'$.title') title,json_extract(data,'$.pending.at') at,json_extract(data,'$.events[0].at') created FROM wishes WHERE "+webOnly+" ORDER BY created DESC").bind(actor).all()
  return send(results)
 }
 if(typeof id!=='string')return send({},400)
 if(action==='reveal')return (await unveil(db,id,actor)).meta.changes?send({ok:true}):send({},409)
 const at=releaseAt(when)
 if(action!=='change'||at<0)return send({},400)
 const r=await db.prepare("UPDATE wishes SET data=json_set(data,'$.pending.at',?),rev=rev+1 WHERE id=? AND "+webOnly).bind(at,id,actor).run()
 return r.meta.changes?send({ok:true}):send({},409)
}
