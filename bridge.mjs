// MCP stdio to this installation's loopback HTTP endpoint. Never log payloads.
import {createInterface} from 'node:readline'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {homedir} from 'node:os'
const port=Number(process.env.LATER_PORT||4318)
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid port')
const token=readFileSync(join(process.env.LATER_HOME||join(homedir(),'.later-us'),'mcp.key'),'utf8').trim()
for await(const line of createInterface({input:process.stdin})){
 let message
 try{
  message=JSON.parse(line)
  const response=await fetch('http://127.0.0.1:'+port+'/mcp',{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
   headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream',Authorization:'Bearer '+token},body:line})
  if(!response.ok)throw Error()
  if(response.status!==202)console.log(JSON.stringify(await response.json()))
 }catch{
  if(!message||Object.hasOwn(message,'id'))console.log(JSON.stringify({jsonrpc:'2.0',id:message?.id??null,error:message?{code:-32603,message:'Check local server, port and key'}:{code:-32700,message:'Parse error'}}))
 }
}
