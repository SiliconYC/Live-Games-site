#!/usr/bin/env node
import {parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {build, compile, prepareBanners, serve} from './index.mjs'

const usage = 'node cli.mjs <check|banners|serve|build> [配置文件] [--port 端口] [--out 新目录]'
async function run() {
  const {values, positionals} = parseArgs({
    allowPositionals:true,
    options:{port:{type:'string'}, out:{type:'string'}, help:{type:'boolean', short:'h'}}
  })
  const [command, file = ['百川/橱窗/site.json','百川/橱窗/site.mjs'].find(existsSync)] = positionals
  if (values.help || !command) return console.log(usage)
  if (!['check','banners','serve','build'].includes(command) || positionals.length > 2) throw Error(usage)
  if (!file) throw Error('请指定 site.json 或 site.mjs 的路径')
  if (command === 'banners') return console.log('新建 Banner', await prepareBanners(file))
  const compiled = await compile(file)
  console.log(compiled.site.name, '·', compiled.site.items.length, '项 ·', compiled.files.size, '份文件')
  if (command === 'build') {
    if (!values.out) throw Error(usage)
    console.log('已导出', await build(compiled, values.out))
  }
  if (command === 'serve') {
    const port = Number(values.port ?? compiled.port ?? 0)
    if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('无效端口')
    const server = await serve(compiled, port)
    console.log('http://127.0.0.1:' + server.address().port + '/')
    const stop = () => server.close()
    process.once('SIGINT', stop)
    process.once('SIGTERM', stop)
  }
}

run().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
