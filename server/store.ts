import {DatabaseSync} from 'node:sqlite'
import {readFileSync,mkdirSync,writeFileSync,existsSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {homedir} from 'node:os'
import {randomBytes} from 'node:crypto'
export const dir=process.env.LATER_HOME||join(homedir(),'.later-us')
mkdirSync(dir,{recursive:true,mode:0o700})
export function keyFile(name:string){
 const path=join(dir,name+'.key')
 if(!existsSync(path))writeFileSync(path,randomBytes(32).toString('hex'),{mode:0o600,flag:'wx'})
 const token=readFileSync(path,'utf8').trim()
 if(!/^[a-f0-9]{64}$/.test(token))throw Error('Invalid key file: '+name)
 return token
}
const db=new DatabaseSync(join(dir,'later.sqlite'))
db.exec('PRAGMA busy_timeout=5000;')
db.exec(readFileSync(join(__dirname,'server/schema.sql'),'utf8'))
function prepare(sql:string,args:any[]=[]){
 const stmt=db.prepare(sql)
 return {
 bind:(...values:any[])=>prepare(sql,values),
 first:<T = Record<string,any>>(key?:string)=>{const row=stmt.get(...args);return ((key?row?.[key]:row)??null) as T|null},
 all:<T=Record<string,any>>()=>({results:stmt.all(...args) as T[]}),
 run:()=>({meta:stmt.run(...args)}),
 execute:()=>stmt.columns().length?{results:stmt.all(...args),meta:{changes:0}}:{results:[],meta:{changes:Number(stmt.run(...args).changes)}}
 }
}
function batch<T=any>(queries:ReturnType<typeof prepare>[]):{results:T[],meta:{changes:number}}[]{
 db.exec('BEGIN IMMEDIATE')
 try{const result=queries.map(q=>q.execute());db.exec('COMMIT');return result as {results:T[],meta:{changes:number}}[]}
 catch(err){db.exec('ROLLBACK');throw err}
}
const files=join(dir,'files')
mkdirSync(files,{recursive:true,mode:0o700})
function file(key:string){
 if(!/^shelf\/[0-9a-f-]{36}\/\d+$/.test(key))throw Error('Invalid object key')
 return join(files,key.replaceAll('/','_'))
}
export const env={DB:{prepare,batch},BUCKET:{
 put:(k:string,b:ArrayBuffer)=>writeFileSync(file(k),Buffer.from(b),{flag:'wx',mode:0o600}),
 get:(k:string)=>existsSync(file(k))?{body:readFileSync(file(k))}:null,
 delete:(keys:string[])=>keys.forEach(k=>rmSync(file(k),{force:true}))
}}

export type Store=typeof env.DB
export type Statement=ReturnType<typeof prepare>
