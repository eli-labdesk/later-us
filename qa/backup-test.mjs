// Drive the web app's pack/inspect functions against two disposable homes.
import {pack,inspect} from './transfer.mjs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {readFileSync,rmSync,mkdtempSync} from 'node:fs'
import {createServer} from 'node:net'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createHash,randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
const clean=[],realFetch=globalThis.fetch
async function home(){
 const socket=createServer().listen(0,'127.0.0.1')
 await once(socket,'listening')
 const port=socket.address().port,origin='http://127.0.0.1:'+port
 await new Promise(done=>socket.close(done))
 const dir=mkdtempSync(join(tmpdir(),'later-backup-'))
 const child=spawn(process.execPath,['server.cjs'],{env:{...process.env,LATER_HOME:dir,LATER_PORT:String(port)},stdio:['ignore','pipe','inherit']})
 clean.push(async()=>{
  if(child.exitCode===null&&child.signalCode===null){const end=once(child,'exit');child.kill();await end}
  rmSync(dir,{recursive:true,force:true,maxRetries:5})
 })
 await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Service unavailable')})])
 const login=await realFetch(origin+'/login',{method:'POST',headers:{origin},body:readFileSync(join(dir,'web.key'))})
 assert.equal(login.status,200)
 const cookie=login.headers.get('set-cookie').split(';')[0]
 return (path,opts={})=>realFetch(origin+path,{...opts,headers:{...opts.headers,cookie,origin}})
}
const digest=x=>createHash('sha256').update(x).digest('hex')
const progress=()=>{}
try{
 const a=await home(),b=await home()
 globalThis.fetch=a
 const imgs=['sky','reading','stickers','sky','sign','reading','sky'].map(n=>readFileSync('public/'+n+'.png'))
 const form=new FormData()
 form.set('actor','0');form.set('title','相册');form.set('note','转移校验')
 for(const bytes of imgs)form.append('files',new Blob([bytes],{type:'image/png'}),'sample.png')
 const upload=await a('/shelf',{method:'POST',headers:{'x-shelf':'1'},body:form})
 assert.equal(upload.status,200)
 const {id}=await upload.json()
 const archive=await a('/shelf',{method:'POST',headers:{'x-shelf':'1','content-type':'application/json'},body:JSON.stringify({id,archived:1})})
 assert.equal(archive.status,200)
 const pass=randomBytes(32).toString('hex')
 const {file}=await pack(pass,progress)
 globalThis.fetch=b
 await assert.rejects(inspect(file,'wrong',progress))
 await assert.rejects(inspect(file.slice(0,-1),pass,progress))
 const damaged=new Uint8Array(await file.arrayBuffer())
 damaged[damaged.length-1]^=1
 await assert.rejects(inspect(new Blob([damaged]),pass,progress))
 const preview=await inspect(file,pass,progress)
 assert.deepEqual(await (await b('/shelf')).json(),[])
 await preview.commit(false)
 const check=await inspect(file,pass,progress)
 await check.commit(false)
 const list=await (await b('/shelf')).json()
 assert.equal(list.length,1)
 assert.equal(list[0].archived,1)
 for(const [n,bytes] of imgs.entries()){
  const res=await b('/shelf?file='+id+'&n='+n)
  assert.equal(digest(Buffer.from(await res.arrayBuffer())),digest(bytes))
 }
 console.log('PASS backup round trip, archived album, duplicate, wrong password, truncation, damage;',file.size,'bytes')
}finally{
 globalThis.fetch=realFetch
 for(const cleanup of clean)await cleanup()
}
