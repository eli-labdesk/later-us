const {buildSync}=require('esbuild')
buildSync({preserveSymlinks:true,entryPoints:['server/index.ts'],platform:'node',bundle:true,target:'node24',outfile:'server.cjs'})
buildSync({preserveSymlinks:true,entryPoints:['web/page.tsx'],bundle:true,minify:true,jsx:'automatic',outfile:'public/app.js'})
buildSync({entryPoints:['lib/transfer.ts'],bundle:true,platform:'node',format:'esm',target:'node24',outfile:'qa/transfer.mjs'})
