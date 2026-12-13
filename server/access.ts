import {env} from './store'
import {access,record} from '../lib/access'
export const dynamic='force-dynamic'
export async function GET(){
 const db=env.DB!
 const {results}=await db.prepare('SELECT at,action,target FROM agent_activity ORDER BY id DESC LIMIT 100').all()
 return Response.json({mode:await access(db),records:results},{headers:{'Cache-Control':'no-store'}})
}
export async function POST(req:Request){
 if(req.headers.get('content-type')!=='application/json')return new Response(null,{status:400})
 const mode=await req.json()
 if(!['off','read','write'].includes(String(mode))||typeof mode!=='string')return new Response(null,{status:400})
 await record(env.DB!,'permission',mode)
 return GET()
}
