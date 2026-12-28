import {readFile, realpath, lstat, readdir} from 'node:fs/promises'
import {dirname, extname, isAbsolute, relative, resolve, sep} from 'node:path'
import {pathToFileURL} from 'node:url'
import {makeBanner, validateBanner} from './banner.mjs'
import {controlSpecs} from '../ui/control-spec.mjs'

export function choice(value, values, field) {
  if (!values.includes(value)) throw Error(field + ' 只能取 ' + values.join('、'))
  return value
}

function flag(value, fallback, key) {
  if (value === undefined) return fallback
  if (typeof value !== 'boolean') throw Error(key + ' 需要布尔值')
  return value
}

function text(value, field) {
  if (typeof value !== 'string' || !value.trim()) throw Error('缺少有效的 ' + field)
  return value.trim()
}

function key(value, field) {
  if (text(value, field) !== value || !/^[a-z0-9][a-z0-9_.-]*$/i.test(value)) throw Error('无效的 ' + field + ' ' + value)
  return value
}

function local(value) {
  const path = text(value, '仓库相对路径')
  if (/[\\:*?"<>|#%\x00-\x1f]/.test(path) || path.split('/').some(s => !s || s.startsWith('.') || /[. ]$/.test(s))) {
    throw Error('需要仓库相对路径，不能含隐藏目录、特殊字符或越界路径 ' + path)
  }
  return path
}

function inside(root, file) {
  const path = relative(root, file)
  if (isAbsolute(path) || path === '..' || path.startsWith('..' + sep)) throw Error('路径越出项目根 ' + file)
  return file
}

async function filePath(root, path) {
  return inside(root, await realpath(resolve(root, local(path))))
}

export async function readConfig(file) {
  file = resolve(file)
  const config = extname(file) === '.json'
    ? JSON.parse((await readFile(file, 'utf8')).replace(/^\uFEFF/, ''))
    : (await import(pathToFileURL(file).href)).default
  if (config?.version !== 1) throw Error('需要 version 为 1 的站点配置')
  if (config.port !== undefined && (!Number.isInteger(config.port) || config.port < 0 || config.port > 65535)) {
    throw Error('port 需要 0 至 65535 的整数')
  }
  const root = await realpath(resolve(dirname(file), config.root ?? '.'))
  if (!Array.isArray(config.items) || !config.items.length) throw Error('至少收录一个项目')
  const ids = new Set()
  for (const item of config.items) {
    const id = key(item.id, '项目 id').toLowerCase()
    if (ids.has(id)) throw Error('重复项目 id ' + item.id)
    ids.add(id)
  }
  return {config, root}
}

// 本地输出只包括登记过的入口、配图和显式声明的公开依赖，拒绝隐式发布仓库根。
export async function catalog(file) {
  const {config, root} = await readConfig(file)
  const files = new Map()
  async function asset(path, folder = false) {
    const route = 'content/' + local(path)
    if (files.has(route)) return './' + route
    const file = await filePath(root, path)
    const stat = await lstat(file)
    if (stat.isDirectory() && folder) {
      for (const dirent of await readdir(file, {withFileTypes:true})) {
        if (dirent.isSymbolicLink() || dirent.name === 'node_modules') throw Error('请显式选择公开资源 ' + path)
        if (!dirent.name.startsWith('.')) await asset(path + '/' + dirent.name, true)
      }
    } else {
      if (!stat.isFile()) throw Error('不是文件 ' + path)
      files.set(route, {file})
    }
    return './' + route
  }
  const site = {
    version:1, id:key(config.id, '站点 id'), name:text(config.name, '站点名称'),
    repo:text(config.repo ?? config.id, '仓库名'),
    theme:choice(config.theme ?? 'paper', ['system','ink','paper','sea'], 'theme'),
    accent:choice(config.accent ?? 'blue', ['blue','coral','lime'], 'accent'),
    aiCopy:flag(config.aiCopy, true, 'aiCopy'),
    target:choice(config.target ?? 'blank', ['blank','self'], 'target'),
    icon:config.icon ? await asset(config.icon) : './ui/mark.svg',
    items:[]
  }
  if (config.adapter) site.adapter = await asset(config.adapter)
  if (config.controls !== undefined) site.controls = controlSpecs(config.controls)
  if (config.include !== undefined && !Array.isArray(config.include)) throw Error('include 需要文件或目录列表')
  const errors = []
  for (const item of config.items) {
    try {
      const mode = choice(item.mode ?? 'interactive', ['interactive','scene','video','preview'], 'mode')
      if (mode === 'scene' && !site.adapter) throw Error('实时场景必须声明 adapter')
      const banner = local(item.banner)
      if (extname(banner) !== '.webp') throw Error('Banner 必须是 .webp 文件')
      await validateBanner(await filePath(root, banner))
      const record = {
        id:item.id, title:text(item.title, '标题'), mode, banner:await asset(banner),
        section:text(item.section ?? '作品', '分区'), category:text(item.category ?? '其他', '分类'),
        featured:flag(item.featured, false, 'featured')
      }
      if (item.target !== undefined) record.target = choice(item.target, ['blank','self'], 'target')
      if (item.controls !== undefined) {
        if (!['scene','video'].includes(mode)) throw Error('只有播放项目可以设置 controls')
        record.controls = controlSpecs(item.controls)
      }
      if (mode === 'video' && !site.adapter && (record.controls ?? site.controls)?.some(c => c.action === 'custom')) {
        throw Error('视频自定义控制需要 adapter')
      }
      if (item.focusY !== undefined) {
        if (!Number.isFinite(item.focusY) || item.focusY < 0 || item.focusY > 100) throw Error('focusY 应为 0 至 100')
        record.focusY = item.focusY
      }
      if (mode !== 'preview') {
        const url = text(item.url, '入口 url')
        if (/^https?:\/\//i.test(url)) {
          if (mode === 'scene') throw Error('实时场景需要同源入口')
          const external = new URL(url)
          if (external.username || external.password) throw Error('外部入口不可包含登录信息')
          record.url = external.href
        } else {
          const [path] = url.split(/[?#]/, 1)
          record.url = await asset(path) + url.slice(path.length)
        }
      }
      for (const name of ['summary','subtitle','guide','script','group','edition','tags','action','date']) {
        if (item[name]) record[name] = text(item[name], name)
      }
      if (site.aiCopy && flag(item.aiCopy, true, 'aiCopy')) record.path = local(item.path)
      site.items.push(record)
    } catch (error) {
      errors.push(item.id + ' · ' + error.message)
    }
  }
  if (errors.length) throw Error('橱窗接入校验失败\n' + errors.join('\n'))
  for (const path of config.include ?? []) await asset(path, true)
  return {site, files, port:config.port}
}

export async function prepareBanners(file) {
  const {config, root} = await readConfig(file)
  let made = 0
  for (const item of config.items) {
    const output = resolve(root, local(item.banner))
    if (extname(output) !== '.webp') throw Error('Banner 需要 .webp 扩展名')
    try {
      await validateBanner(await filePath(root, item.banner))
    } catch (error) {
      if (error.code !== 'ENOENT' || !item.source) throw Error(item.id + ' · ' + error.message)
      let parent = dirname(output)
      while (parent !== root) {
        try { inside(root, await realpath(parent)); break }
        catch (err) { if (err.code !== 'ENOENT') throw err }
        parent = dirname(parent)
      }
      await makeBanner(await filePath(root, item.source), output, item.crop)
      made++
    }
  }
  return made
}
