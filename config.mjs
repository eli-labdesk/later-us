import {fileURLToPath} from 'node:url'
import {resolve,join} from 'node:path'
import {homedir} from 'node:os'
const env={LATER_HOME:resolve(process.env.LATER_HOME||join(homedir(),'.later-us')),LATER_PORT:String(Number(process.env.LATER_PORT||4318))}
console.log(JSON.stringify({mcpServers:{'later-us':{command:process.execPath,args:[fileURLToPath(new URL('./bridge.mjs',import.meta.url))],env}}},null,2))
