import {spawn} from 'node:child_process'
import {join,resolve} from 'node:path'
import {dir} from './store'
import {access} from '../lib/access'
import {env} from './store'

export function configuration(port:number){
 return {mcpServers:{'later-us':{
  command:process.execPath, args:[join(__dirname,'bridge.mjs')],
  env:{LATER_HOME:resolve(dir),LATER_PORT:String(port)}
 }}}
}
const expected={
 off:[],
 read:['list_partner_surprises','list_wishes','read_wish'],
 write:['list_partner_surprises','list_wishes','read_wish','create_partner_wish','hide_partner_wish','reveal_partner_wish','seal_partner_note','append_partner_postscript']
}
let pending:Promise<object>|undefined
export function checkConnection(port:number){
 if(!pending)pending=probe(port).finally(()=>{pending=undefined})
 return pending
}
async function probe(port:number){
 const mode=await access(env.DB) as keyof typeof expected
 const spec=configuration(port).mcpServers['later-us']
 // Start the exact program configured for a local client. Never fetch wish data.
 const output=await new Promise<string>((done,fail)=>{
  const child=spawn(spec.command,spec.args,{env:{...process.env,...spec.env},windowsHide:true,stdio:['pipe','pipe','ignore']})
  let data=''
  const timer=setTimeout(()=>child.kill(),12000)
  child.stdout.setEncoding('utf8')
  child.stdout.on('data',part=>{data+=part;if(data.length>128*1024)child.kill()})
  child.once('error',fail)
  child.stdin.on('error',()=>{})
  child.once('close',code=>{clearTimeout(timer);if(code===0)done(data);else fail(Error('bridge'))})
  const messages=[
   {id:1,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'later-us-check',version:'1.0.0-rc.1'}}},
   {method:'notifications/initialized'},
   {id:2,method:'tools/list',params:{}}
  ]
  child.stdin.end(messages.map(m=>JSON.stringify({jsonrpc:'2.0',...m})).join('\n')+'\n')
 })
 const responses=output.trim().split('\n').map(line=>JSON.parse(line))
 const [intro,listing]=responses
 if(responses.length!==2||intro?.id!==1||intro.result?.serverInfo?.name!=='later-us'||listing?.id!==2||!Array.isArray(listing.result?.tools))throw Error('handshake')
 const names=listing.result.tools.map((v:{name:string})=>v.name)
 const ok=names.length===expected[mode].length&&expected[mode].every(n=>names.includes(n))
 return {ok,mode,count:names.length,version:intro.result.serverInfo.version}
}
