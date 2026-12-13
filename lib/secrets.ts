import type {Store} from '../server/store'
// A missing pending field is public within this private site, including all legacy rows.
export const visible="json_extract(data,'$.pending') IS NULL"
export const pluginOnly="json_extract(data,'$.pending.origin')='mcp' AND json_extract(data,'$.author')=1"
export const webOnly="json_extract(data,'$.pending.origin')='web' AND json_extract(data,'$.author')=?"
export function releaseAt(value:unknown){
 if(value==='manual')return 0
 if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value))return -1
 const at=Date.parse(value+':00+08:00')
 return at>Date.now()&&new Date(at+28800000).toISOString().slice(0,16)===value?at:-1
}
const due="json_extract(data,'$.pending.at')"
const reveal=(at:string,how:string)=>`UPDATE wishes SET data=json_insert(json_remove(data,'$.pending'),'$.revealedAt',${at},'$.events[#]',json_object('at',${at},'actor',json_extract(data,'$.author'),'msg','${how}','body','','source',json_extract(data,'$.pending.origin'))),rev=rev+1`
export async function unveilDue(db:Store){
 await db.prepare(reveal(due,'定时揭晓了秘密愿望')+' WHERE '+due+' BETWEEN 1 AND ?').bind(Date.now()).run()
}
export function unveil(db:Store,id:string,actor:number|null,guard=''){
 const selector=actor===null?pluginOnly:webOnly
 const at=Date.now()
 return db.prepare(reveal(String(at),'亲手揭晓了秘密愿望')+' WHERE id=? AND '+selector+guard).bind(id,...(actor===null?[]:[actor])).run()
}
