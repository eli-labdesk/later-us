import assert from 'node:assert/strict'
import {spawn,spawnSync} from 'node:child_process'
import {once} from 'node:events'
import {createServer} from 'node:net'
import {mkdtempSync,rmSync,readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {randomInt} from 'node:crypto'
const home=mkdtempSync(join(tmpdir(),'Later Us 安装检查 '))
const listener=createServer().listen(0,'127.0.0.1')
await once(listener,'listening')
const port=listener.address().port
await new Promise(resolve=>listener.close(resolve))
const base='http://127.0.0.1:'+port
const env={...process.env,LATER_HOME:home,LATER_PORT:String(port)}
const run=(args,options={})=>spawnSync(process.execPath,args,{env,encoding:'utf8',timeout:12000,...options})
let child
async function start(){
 // Only the disposable test instance receives an in-memory test code.
 const code=String(randomInt(100000000)).padStart(8,'0')
 child=spawn(process.execPath,['-e',"const srv=require('./server.cjs');srv.enableLoginCode(process.env.TEST_CODE)"],{env:{...env,TEST_CODE:code},stdio:['ignore','pipe','inherit']})
 await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('启动失败')})])
 return code
}
async function stop(){
 if(child&&child.exitCode===null&&child.signalCode===null){const end=once(child,'exit');child.kill();await end}
}
const login=body=>fetch(base+'/login',{method:'POST',headers:{origin:base},body})
let cookie=''
async function request(path,value){
 const r=await fetch(base+path,{method:value===undefined?'GET':'POST',headers:{cookie,origin:base,'content-type':'application/json','x-later-check':'1'},body:JSON.stringify(value)})
 assert.equal(r.status,200,path)
 return r.json()
}
try{
 assert.equal(run(['launcher.cjs','--check']).status,0)
 assert.equal(run(['launcher.cjs','--check'],{env:{...env,LATER_PORT:'bad'}}).status,1)
 assert(!existsSync(join(home,'web.key')))
 const code=await start()
 const conflict=run(['launcher.cjs','--no-open'])
 assert.equal(conflict.status,1)
 assert(conflict.stderr.includes('已被占用'))
 assert(!conflict.stdout.includes('一次性登录码'))
 for(const path of ['/client-config','/check-bridge'])assert.equal((await fetch(base+path)).status,401)
 const success=await login(code)
 assert.equal(success.status,200)
 cookie=success.headers.get('set-cookie').split(';')[0]
 assert.equal((await login(code)).status,401)
 const config=await request('/client-config')
 assert.deepEqual(config,JSON.parse(run(['config.mjs']).stdout))
 for(const k of ['web','mcp'])assert(!JSON.stringify(config).includes(readFileSync(join(home,k+'.key'),'utf8')))
 const prefs=await request('/preferences')
 assert.equal(prefs.rev,0)
 await request('/preferences',{...prefs,one:'小雨',two:'远山'})
 const modeCheck=async(mode,count)=>{
  const before=await request('/access')
  const check=await request('/check-bridge',{})
  assert.deepEqual(check,{ok:true,mode,count,version:'1.0.0-rc.1'})
  assert.deepEqual(await request('/access'),before)
  assert.deepEqual(await request('/api'),[])
 }
 await modeCheck('off',0)
 await request('/access','read')
 await modeCheck('read',3)
 await request('/access','write')
 await modeCheck('write',8)
 await stop()
 const second=await start()
 assert.equal((await fetch(base+'/session',{headers:{cookie}})).status,401)
 const wrong=second==='00000000'?'11111111':'00000000'
 for(let i=0;i<5;i++)assert.equal((await login(wrong)).status,401)
 assert.equal((await login(second)).status,401)
 const again=await login(readFileSync(join(home,'web.key'),'utf8'))
 assert.equal(again.status,200)
 cookie=again.headers.get('set-cookie').split(';')[0]
 assert.equal((await request('/preferences')).two,'远山')
 await modeCheck('write',8)
 console.log('OK  launcher, port conflict, single use and attempt limit, config, bridge 0/3/8, restart')
}finally{await stop();rmSync(home,{recursive:true,force:true,maxRetries:4})}
