const {existsSync}=require('node:fs')
const {join,resolve}=require('node:path')
const {spawn}=require('node:child_process')
const {randomInt}=require('node:crypto')
function fail(message){console.error('\n'+message);process.exitCode=1}
function start(){
 if(Number(process.versions.node.split('.')[0])<24)return fail('需要 Node.js 24 或更高版本。请安装后重新打开 start.cmd。')
 const port=Number(process.env.LATER_PORT||4318)
 if(!Number.isInteger(port)||port<1024||port>65535)return fail('LATER_PORT 必须为 1024 至 65535 的整数。')
 for(const path of ['server.cjs','server/schema.sql','public/index.html','public/app.js','public/globals.css','public/sky.png','public/reading.png','public/stickers.png','public/sign.png','bridge.mjs']){
  if(!existsSync(join(__dirname,path)))return fail('缺少 '+path+'，请完整解压 ZIP，再运行 start.cmd。')
 }
 try{require('node:sqlite')}catch{return fail('此 Node.js 不含内置 SQLite。请安装完整版 Node.js 24。')}
 if(process.env.LATER_HOME)process.env.LATER_HOME=resolve(process.env.LATER_HOME)
 if(process.argv.includes('--check')){console.log('启动检查通过 · Node '+process.versions.node+' / SQLite / 文件齐全');return}
 try{
  const app=require('./server.cjs')
  app.server.once('listening',()=>{
   if(!process.stdout.isTTY)return
   const code=String(randomInt(100000000)).padStart(8,'0')
   app.enableLoginCode(code)
   console.log('\n一次性登录码   '+code+'   （5 分钟内有效，限 5 次尝试）\n请勿分享此窗口。请保持窗口打开，退出按 Ctrl+C。')
   if(process.platform==='win32'&&!process.argv.includes('--no-open')){
    const open=spawn('explorer.exe',['http://127.0.0.1:'+port+'/'],{stdio:'ignore',windowsHide:true})
    open.once('error',()=>console.log('请在浏览器手动打开上方网址。'))
    open.unref()
   }
  })
 }catch(e){
  if(e.code==='EACCES'||e.code==='EPERM')fail('无法写入数据目录。请检查 LATER_HOME 或当前用户的文件权限。')
  else if(e.message.startsWith('Invalid key file:'))fail('密钥文件格式不正确。请先保存原文件，并按 README 的密钥恢复说明处理。')
  else fail('启动失败。请检查解压文件和数据目录。错误代码 '+(e.code||'START'))
 }
}
start()
