import {compile} from '../tools/baichuan/index.mjs'
import {copyFile, mkdir, rm, stat, writeFile} from 'node:fs/promises'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'

// 入口壳（index.html、ui/）由清单生成；游戏与配图直接放在 docs/content/ 下，
// 这样仓库里只需要保存一份构建产物，docs/ 可以直接作为 GitHub Pages 发布目录。
const repo = fileURLToPath(new URL('..', import.meta.url))
const output = join(repo, 'docs')
process.chdir(repo)

const compiled = await compile('site.json')
if (compiled.site.aiCopy !== false) throw new Error('公开站点必须关闭 aiCopy')
for (const item of compiled.site.items) {
  if (item.path || item.script) throw new Error('公开站点不应输出内部路径或剧本号：' + item.id)
}

await rm(join(output, 'ui'), {recursive: true, force: true})
for (const [route, entry] of compiled.files) {
  const target = join(output, route)
  if (route.startsWith('content/')) {
    await stat(target).catch(() => {
      throw new Error('docs 中缺少资源：' + route)
    })
    continue
  }
  await mkdir(dirname(target), {recursive: true})
  if (entry.body) await writeFile(target, entry.body)
  else await copyFile(entry.file, target)
}
await writeFile(join(output, '.nojekyll'), '')

const games = compiled.site.items.map(item => item.id).join('、')
console.log(`已更新 ${compiled.site.name} 入口壳：${compiled.site.items.length} 款游戏（${games}），${compiled.files.size} 份文件`)
