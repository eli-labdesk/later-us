import {createServer} from 'node:http'
import {randomBytes,timingSafeEqual} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {dir,keyFile} from './store'
import * as api from './api'
import * as drawer from './drawer'
import * as access from './access'
import * as shelf from './shelf'
import * as move from './move'
import * as preferences from './preferences'
import * as mcp from './mcp'
const routes=new Map(Object.entries({api,drawer,access,shelf,move,preferences,mcp}))
const port=Number(process.env.LATER_PORT||4318)
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid port')
const host='127.0.0.1:'+port,origin='http://'+host
const webKey=keyFile('web'),agentKey=keyFile('mcp')
if(webKey===agentKey)throw Error('Use different keys')
const sessions=new Map<string,number>(),cookie='later_'+port
function matches(x:string,y:string){
 const a=Buffer.from(x),b=Buffer.from(y)
 return a.length===b.length&&timingSafeEqual(a,b)
}
const files=new Map(['index.html','globals.css','app.js','sky.png','sign.png','reading.png','stickers.png','favicon.svg'].map(n=>['/'+n,n]))
const types={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',png:'image/png',svg:'image/svg+xml'}
let loginCode='',expires=0,attempts=0
export function enableLoginCode(code:string){
 loginCode=code; expires=Date.now()+300000; attempts=5
}
function acceptLogin(value:string){
 if(matches(value,webKey)){loginCode='';return true}
 if(!loginCode||Date.now()>=expires||attempts<=0||!/^\d{8}$/.test(value))return false
 attempts--
 if(!matches(value,loginCode))return false
 loginCode='';return true
}
import {configuration,checkConnection} from './connection'
export const server=createServer(async(req,res)=>{
 const stop=(status:number)=>{res.writeHead(status);res.end()}
 const json=(data:object)=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data))}
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'")
 try{
  const h=req.headers,method=req.method
  if(h.host!==host||(h.origin!==undefined&&h.origin!==origin)||!req.url?.startsWith('/')||req.url.startsWith('//'))return stop(403)
  const url=new URL(req.url,origin)
  if(url.origin!==origin)return stop(403)
  const path=url.pathname
  const asset=files.get(path==='/'?'/index.html':path)
  if(asset&&method==='GET'){
   res.setHeader('Content-Type',types[asset.split('.').pop()!])
   return res.end(readFileSync(join(__dirname,'public',asset)))
  }
  const agent=path==='/mcp'
  const token=h.cookie?.split('; ').find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1)||''
  if(agent){
   if(!matches(h.authorization||'','Bearer '+agentKey)){res.setHeader('WWW-Authenticate','Bearer');return stop(401)}
   if(method!=='POST'){res.setHeader('Allow','POST');return stop(405)}
   if(h['content-type']?.split(';')[0]!=='application/json')return stop(415)
  }else{
   if(method==='POST'&&h.origin!==origin)return stop(403)
   if(path!=='/login'&&(sessions.get(token)||0)<=Date.now())return stop(401)
   if(path==='/session'&&method==='GET')return json({ok:true})
   if(path==='/client-config'&&method==='GET')return json(configuration(port))
   if(path==='/check-bridge'&&method==='POST'){
    if(h['x-later-check']!=='1')return stop(400)
    try{return json(await checkConnection(port))}catch{return json({ok:false})}
   }
   if(path==='/logout'&&method==='POST'){
    sessions.delete(token);res.setHeader('Set-Cookie',cookie+'=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/');return stop(204)
   }
  }
  const route=routes.get(path.slice(1))
  if(!route&&path!=='/login')return stop(404)
  if(method!=='GET'&&method!=='POST'||!route&&method!=='POST')return stop(405)
  const max=path==='/shelf'?21*1024*1024:path==='/move'?32*1024*1024:path==='/login'?1024:128*1024
  const chunks:Buffer[]=[];let size=0
  for await(const part of req){size+=part.length;if(size>max)return stop(413);chunks.push(part)}
  const raw=Buffer.concat(chunks)
  if(path==='/login'){
   if(!acceptLogin(raw.toString()))return stop(401)
   const fresh=randomBytes(32).toString('hex')
   for(const [k,t] of sessions)if(t<=Date.now())sessions.delete(k)
   sessions.delete(token);sessions.set(fresh,Date.now()+12*3600000)
   res.setHeader('Set-Cookie',cookie+'='+fresh+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200')
   return json({ok:true})
  }
  const handler=route?.[method]
  if(!handler)return stop(405)
  const headers=new Headers()
  for(const k of ['content-type','x-later-box','x-stamp','x-decor','x-shelf'])if(typeof h[k]==='string')headers.set(k,h[k])
  const request=new Request(url,{method,headers,body:method==='POST'?raw:undefined})
  const result=await handler(request)
  res.writeHead(result.status,Object.fromEntries(result.headers))
  res.end(Buffer.from(await result.arrayBuffer()))
 }catch{if(!res.headersSent)stop(400);else res.end()}
})
server.on('error',(err:NodeJS.ErrnoException)=>{
 console.error(err.code==='EADDRINUSE'?'端口 '+port+' 已被占用。请检查已有窗口，或在 PowerShell 设置 $env:LATER_PORT = "4319" 再启动。':'监听失败 '+err.code)
 process.exitCode=1
})
server.listen(port,'127.0.0.1',()=>console.log('Later, Us  '+origin+'\n网页密钥文件：'+join(dir,'web.key')+'\n登录后可在头像菜单中管理 MCP 权限。'))
