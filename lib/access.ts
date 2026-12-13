import type {Store} from '../server/store'
export const modeSql="COALESCE((SELECT target FROM agent_activity WHERE action='permission' ORDER BY id DESC LIMIT 1),'off')"
export async function access(db:Store){
 return db.prepare('SELECT '+modeSql+' AS mode').first<string>('mode')
}
export function record(db:Store,action:string,target=''){
 return db.prepare('INSERT INTO agent_activity(at,action,target) VALUES(?,?,?)').bind(Date.now(),action,target).run()
}
