import {visible,releaseAt,unveilDue} from '../lib/secrets'
import {env} from './store'
import {z} from 'zod'
export const dynamic='force-dynamic'
const fields=z.object({title:z.string().trim().min(1).max(100),why:z.string().max(2000),description:z.string().max(2000),priority:z.number().int().min(0).max(3),kind:z.number().int().min(0).max(4),tags:z.string().max(200)})
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
const event=(actor:number,msg:string,at=Date.now(),body='')=>({actor,msg,at,body})
const db=()=>env.DB!
async function list(newId=''){
 await unveilDue(db())
 let rows=(await db().prepare('SELECT * FROM wishes WHERE '+visible).all<{data:string,rev:number}>()).results
 const response=reply(rows.map(r=>{let w=JSON.parse(r.data);if(w.state!==3)w.notes=Object.fromEntries(Object.keys(w.notes).map(k=>[k,true]));return {...w,rev:r.rev}}))
 if(newId)response.headers.set('X-Wish-Id',newId)
 return response
}
export async function GET(){return list()}
export async function POST(req:Request){
 if(!req.headers.get('content-type')?.startsWith('application/json'))return reply({},400)
 const {id,rev,actor,action,body='',data}=await req.json() as any
 if(actor!==0||typeof body!=='string'||body.length>4000)return reply({},400)
 let f=fields.safeParse(data)
 if(action==='new'&&f.success){
 const hidden=data.visibility!==undefined&&data.visibility!=='now'
 const at=data.visibility==='manual'?0:data.visibility==='timed'?releaseAt(data.when):-1
 if(hidden&&(at<0||(data.visibility==='timed'&&!at)))return reply({},400)
 const pending=hidden?{origin:'web',at}:undefined
 let key=crypto.randomUUID()
 await db().prepare('INSERT INTO wishes VALUES(?,?,1)').bind(key,JSON.stringify({...f.data,pending,id:key,state:0,author:actor,events:[event(actor,hidden?'藏好秘密愿望':'许下愿望')],notes:{}})).run()
 return hidden?reply({hidden:true}):list(key)
 }
 if(typeof id!=='string')return reply({},400)
 let row=await db().prepare('SELECT * FROM wishes WHERE id=? AND '+visible).bind(id).first<{data:string,rev:number}>()
 if(!row||row.rev!==rev)return reply({},409)
 if(action==='delete'){
  const result=await db().prepare('DELETE FROM wishes WHERE id=? AND rev=? AND '+visible).bind(id,rev).run()
  return result.meta.changes?list():reply({},409)
 }
 let w=JSON.parse(row.data),s=w.state,msg='',detail=body.trim()
 if(action==='edit'&&f.success){detail=Object.entries(f.data).filter(([k,v])=>w[k]!==v).map(([k])=>({title:'原愿望',description:'原描述',why:'原初衷',tags:'原标签',kind:'原类型',priority:'原优先级'}[k]+' · '+(k==='kind'?['一起做','我想为你做','希望你为我做','一起试试看','有一天去那里'][w[k]]:k==='priority'?['好想现在就做','很重要','慢慢来','等一个合适的时候'][w[k]]:w[k]||'未填写'))).join('\n');Object.assign(w,f.data);msg='修改了愿望'}
 if(action==='start'&&s===0){w.state=1;msg='我们开始了'}
 if(action==='done'&&s===1){w.state=2;msg='我们做到了'}
 if(action==='note'&&s===2&&detail&&!w.notes[actor]){w.notes[actor]=detail;detail='';msg='放入一张纸条'}
 if(action==='open'&&s===2&&w.notes[0]&&w.notes[1]){w.state=3;msg='一起揭开了纸条'}
 if(action==='pause'&&s<2){w.state=4;msg='暂时搁置'}
 if(action==='stop'&&s<2){w.state=5;msg='决定不做了'}
 if(action==='resume'&&s>=4){w.state=0;msg='重新点亮'}
 if(action==='postscript'&&s===3&&w.notes[actor]&&detail)msg='追加了后记'
 if(action==='comment'&&detail)msg=s===3?'回望这一天':'留下了留言'
 if(!msg)return reply({},400)
 w.events.push(event(actor,msg,Date.now(),detail))
 let r=await db().prepare('UPDATE wishes SET data=?,rev=rev+1 WHERE id=? AND rev=?').bind(JSON.stringify(w),id,rev).run()
 return r.meta.changes?list():reply({},409)
}
