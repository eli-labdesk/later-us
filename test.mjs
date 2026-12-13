import assert from 'node:assert/strict'
import {spawn,spawnSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes} from 'node:crypto'
import {createServer} from 'node:net'
const children=[],dirs=[]
async function setup(){
 const probe=createServer().listen(0,'127.0.0.1')
 await once(probe,'listening')
 const port=probe.address().port
 await new Promise(resolve=>probe.close(resolve))
 const dir=mkdtempSync(join(tmpdir(),'later-test-'))
 dirs.push(dir)
 const env={...process.env,LATER_HOME:dir,LATER_PORT:String(port)}
 const proc=spawn(process.execPath,['server.cjs'],{env,stdio:['ignore','pipe','inherit']})
 children.push(proc)
 await Promise.race([once(proc.stdout,'data'),once(proc,'exit').then(()=>{throw Error('server exited')})])
 const base='http://127.0.0.1:'+port
 const key=n=>readFileSync(join(dir,n+'.key'),'utf8')
 const token=key('mcp')
 async function login(value){
  return fetch(base+'/login',{method:'POST',headers:{origin:base},body:value})
 }
 assert.equal((await login(token)).status,401)
 const r=await login(key('web'))
 assert.equal(r.status,200)
 const cookie=r.headers.get('set-cookie').split(';')[0]
 async function web(path,data,expected=200){
  const res=await fetch(base+path,{method:data===undefined?'GET':'POST',headers:{cookie,origin:base,'content-type':'application/json'},body:JSON.stringify(data)})
  assert.equal(res.status,expected,path)
  if(expected===200)return res.json()
 }
 async function rpc(method,params={}){
  const res=await fetch(base+'/mcp',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})
  assert.equal(res.status,200)
  const data=await res.json()
  assert(!data.error,JSON.stringify(data.error))
  return data.result
 }
 async function call(name,args={},fail=false){
  const data=await rpc('tools/call',{name,arguments:args})
  assert.equal(data.isError,fail,name+' '+(data.isError?data.content[0].text:''))
  return JSON.parse(data.content[0].text)
 }
 return {dir,env,base,cookie,token,rpc,web,call}
}
try{
 const {web,call,rpc,cookie,base,dir,env,token}=await setup(),other=await setup()
 assert.equal((await fetch(base+'/')).status,200)
 for(const path of ['/api','/access','/drawer','/shelf','/preferences','/move'])assert.equal((await fetch(base+path,{headers:{authorization:'Bearer '+token}})).status,401)
 assert.equal((await fetch(base+'/mcp',{headers:{cookie}})).status,401)
 assert.equal((await fetch(other.base+'/mcp',{headers:{authorization:'Bearer '+token}})).status,401)
 assert.equal((await fetch(base+'/access',{method:'POST',headers:{cookie,origin:other.base}})).status,403)
 assert.equal((await rpc('tools/list')).tools.length,0)
 await call('list_wishes',{},true)
 await web('/access','read')
 assert.equal((await rpc('tools/list')).tools.length,3)
 await call('create_partner_wish',{title:'x'},true)
 await web('/access','write')
 assert.equal((await rpc('tools/list')).tools.length,8)
 assert.deepEqual(await web('/api'),[])
 const prefs=await web('/preferences')
 await web('/preferences',{...prefs,one:'早晨',two:'月光',letter:'hello'})
 await web('/preferences',prefs,409)
 const {id,author}=await call('create_partner_wish',{title:'云朵'})
 assert.equal(author,'月光')
 assert.equal((await call('list_wishes')).wishes[0].id,id)
 assert.deepEqual(await other.web('/api'),[])
 await other.web('/access','write')
 await other.call('read_wish',{id},true)
 console.log('OK  isolated homes, credentials, permissions and names')
 const step=(action,rev,body='')=>web('/api',{actor:0,action,rev,id,body})
 await web('/api',{actor:1,action:'start',id,rev:1},400)
 await step('start',1);await step('done',2)
 await step('note',3,'HUMAN_NOTE')
 assert(!JSON.stringify(await call('read_wish',{id})).includes('HUMAN_NOTE'))
 await call('seal_partner_note',{id,body:'AI_NOTE'})
 await call('seal_partner_note',{id,body:'twice'},true)
 assert(!JSON.stringify(await web('/api')).includes('AI_NOTE'))
 await call('append_partner_postscript',{id,body:'early'},true)
 await step('open',5)
 await call('append_partner_postscript',{id,body:'later'})
 const opened=await call('read_wish',{id})
 assert.deepEqual(opened.notes,{human:'HUMAN_NOTE',partner:'AI_NOTE'})
 assert.equal(opened.events.at(-1).actor,'月光')
 assert.equal(opened.events[1].actor,'早晨')
 const secret=await call('hide_partner_wish',{title:'HIDDEN_TITLE',reveal_at:'manual'})
 await call('read_wish',{id:secret.id},true)
 assert(!JSON.stringify(await web('/api')).includes('HIDDEN_TITLE'))
 assert.equal((await call('list_partner_surprises'))[0].id,secret.id)
 await call('reveal_partner_wish',{id:secret.id})
 await call('reveal_partner_wish',{id:secret.id},true)
 assert.equal((await call('read_wish',{id:secret.id})).events.length,2)
 const timed=await call('hide_partner_wish',{title:'timer',reveal_at:new Date(Date.now()+9*3600000).toISOString().slice(0,16)})
 const db=new DatabaseSync(join(dir,'later.sqlite'))
 db.prepare("UPDATE wishes SET data=json_set(data,'$.pending.at',?) WHERE id=?").run(Date.now()-5000,timed.id);db.close()
 for(let i=0;i<2;i++)assert.equal((await call('read_wish',{id:timed.id})).events.length,2)
 console.log('OK  all eight tools, sealed notes, manual and timed reveal')
 const moveHeaders={cookie,origin:base,'content-type':'application/octet-stream','x-later-box':'1'}
 const transferKey=randomBytes(32)
 const archive=await fetch(base+'/move?action=export',{method:'POST',headers:moveHeaders,body:transferKey})
 assert.equal(archive.status,200)
 const backup=Buffer.concat([transferKey,Buffer.from(await archive.arrayBuffer())])
 const restore=(action,stamp='')=>fetch(other.base+'/move?action='+action,{method:'POST',headers:{...moveHeaders,origin:other.base,cookie:other.cookie,'x-stamp':stamp,'x-decor':'yes'},body:backup})
 const preview=await (await restore('preview')).json()
 assert.equal(preview.newCount,3)
 assert.equal((await restore('commit',preview.stamp)).status,200)
 assert.equal((await other.web('/preferences')).letter,'hello')
 assert.deepEqual((await other.call('read_wish',{id})).notes,opened.notes)
 assert.equal((await (await restore('preview')).json()).duplicates,3)
 assert.equal((await restore('commit',preview.stamp)).status,409)
 console.log('OK  migration, duplicate imports, stale preview')
 const form=new FormData()
 form.set('files',new Blob([readFileSync('public/sky.png')],{type:'image/png'}),'sky.png')
 form.set('actor','0');form.set('title','sky')
 const upload=await fetch(base+'/shelf',{method:'POST',headers:{cookie,origin:base,'x-shelf':'1'},body:form})
 assert.equal(upload.status,200)
 const photo=await upload.json()
 assert.deepEqual(Buffer.from(await (await fetch(base+'/shelf?file='+photo.id+'&n=0',{headers:{cookie}})).arrayBuffer()),readFileSync('public/sky.png'))
 const box=(action,body)=>fetch(base+'/move?action='+action,{method:'POST',headers:{cookie,origin:base,'content-type':'application/octet-stream','x-later-box':'1'},body})
 const key=randomBytes(32),exp=await box('export',key)
 assert.equal(exp.status,200)
 const encrypted=Buffer.from(await exp.arrayBuffer())
 assert.equal((await box('preview',Buffer.concat([randomBytes(32),encrypted]))).status,400)
 assert.equal((await (await box('preview',Buffer.concat([key,encrypted]))).json()).total,3)
 console.log('OK  photo upload and retrieval, encrypted manifest and wrong key')
 const input=['initialize','notifications/initialized','tools/list','tools/call'].map((method,i)=>JSON.stringify({jsonrpc:'2.0',id:i===1?undefined:i,method,params:i===3?{name:'list_wishes'}:{protocolVersion:'2025-11-25'}})).join('\n')+'\n'
 const std=spawnSync(process.execPath,['bridge.mjs'],{env,input,encoding:'utf8',timeout:15000})
 assert.equal(std.status,0)
 const replies=std.stdout.trim().split('\n').map(s=>JSON.parse(s).result)
 assert.equal(replies[0].protocolVersion,'2025-11-25')
 assert.equal(replies[1].tools.length,8)
 assert.equal(JSON.parse(replies[2].content[0].text).wishes.length,3)
 for(let i=0;i<19;i++)await call('create_partner_wish',{title:'p'+i})
 const first=await call('list_wishes'),second=await call('list_wishes',{offset:first.next_offset})
 assert.equal(first.next_offset,20);assert.equal(second.next_offset,null)
 assert.equal(new Set([...first.wishes,...second.wishes].map(v=>v.id)).size,22)
 assert.equal((await other.web('/api')).length,3)
 const human={title:'first',description:'',priority:2,kind:0,why:'',tags:'',visibility:'now'}
 const cards=await web('/api',{action:'new',actor:0,data:human})
 const mine=cards.find(x=>x.author===0)
 assert.equal((await web('/api',{actor:0,id:mine.id,rev:mine.rev,action:'delete'})).length,22)
 await web('/access','off')
 await call('read_wish',{id},true)
 await web('/logout',{},204);await web('/api',undefined,401)
 console.log('OK  stdio, revocation, sign-out')
}finally{
 await Promise.all(children.map(async c=>{if(c.exitCode===null&&c.signalCode===null){const end=once(c,'exit');c.kill();await end}}))
 for(const dir of dirs)rmSync(dir,{recursive:true,force:true,maxRetries:3})
}
