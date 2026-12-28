# 百川橱窗

把一个作品目录变成本地网站或静态网站。项目提供清单、Banner 和作品本身。外部程序通过同一份命令行工具或 Node.js 模块生成页面。橱窗无需启动百川、访问登记册或读取 `connector.json`。使用原有启动器的项目也可以只保留旧入口。

## 打开一个项目

使用 Node.js 22.18 或更新版本。公共工具位于 lab 仓库的 `A_应用/x100_开发组/x411_百川/橱窗/`。从 lab 根目录在 PowerShell 里取得入口，在同一终端切到作品仓库根目录。

```powershell
$window = (Resolve-Path 'A_应用/x100_开发组/x411_百川/橱窗/cli.mjs').Path
```

```powershell
node $window check
node $window serve
```

默认读取作品仓库的 `百川/橱窗/site.json`，找不到时读取 `百川/橱窗/site.mjs`。命令后可传任意位置的配置文件。打开终端给出的本机地址。按 Ctrl+C 退出。修改清单或增减文件后重新启动。

| 操作 | 示例 | 作用 |
| --- | --- | --- |
| 校验 | `node $window check gallery/site.json` | 检查数据、配图、入口文件和声明的依赖 |
| 补图 | `node $window banners gallery/site.json` | 从配置的原图生成缺少的 Banner，已有图不覆盖。只有此命令需要 FFmpeg |
| 预览 | `node $window serve gallery/site.json --port 54000` | 只监听 IPv4 回环地址。端口 0 自动分配 |
| 静态导出 | `node $window build gallery/site.json --out dist/gallery` | 写入新目录或空目录。把该目录交给静态 HTTP 服务，可部署到子路径 |

导出包含 `index.html`、`ui/` 和 `content/`。页面运行时只请求同一份产物中引用的文件及显式配置的外部网址。把导出目录当作构建产物管理，源码仓库只维护自己的清单和素材。使用相对资源地址的游戏可以随站点迁移，使用固定根路径或后端服务的项目可指定独立 HTTP 入口。

## 最小清单

下例保存在作品仓库的 `百川/橱窗/site.json`。从配置所在目录解析 `root`，其余文件路径从 `root` 起算，使用正斜杠。把示例文件换成实际路径。

```json
{
  "version": 1,
  "root": "../..",
  "id": "garden",
  "name": "花园",
  "items": [
    {
      "id": "fern",
      "title": "蕨类温室",
      "path": "works/fern",
      "url": "works/fern/index.html",
      "banner": "百川/橱窗/banners/fern.webp",
      "featured": true
    }
  ],
  "include": ["works/fern/assets"]
}
```

已有作品登记表时可改用 `site.mjs`，导入登记数据并以 `export default` 导出同样的对象。模块会在本机执行，只加载信任的项目。纯数据用 JSON 即可。橱窗编译只读取登记内容，不执行游戏或场景的构建命令。

## 选择入口

| `mode` | 用途 | `url` |
| --- | --- | --- |
| `interactive`（默认） | 游戏、模型及带专用交互的展厅，直接打开 | 具体 HTML 文件或完整 HTTP(S) 地址 |
| `video` | 用公共播放器打开浏览器支持的影片 | 本地媒体文件或可直接播放的 HTTP(S) 地址 |
| `scene` | 用公共播放器控制同源实时网页 | 本地 HTML。站点同时提供 `adapter` |
| `preview` | 只有简介和配图的企划 | 无需入口，点击展示详情 |

站点和每项都可以设置 `target`。默认 `blank` 新开标签，`self` 在当前标签打开。单项设置优先，其次是访客选择和站点默认值。播放器深链使用 `?play=项目ID`，支持从浏览器地址栏直接分享。

## 站点与条目

- `version` 为 1。`id` 是稳定标识，以英文字母或数字开头，其余可以是字母、数字、点、下划线、连字符。项目 ID 在站内唯一。更改 ID 会影响书签或收藏。
- `name` 是站名。`icon` 指向站点自己的图标，省略时使用公共标志。`repo` 是复制给 AI 的仓库名，默认取站点 ID。`port` 是本地预览端口，固定端口有利于复用同一浏览器存储。
- `theme` 默认为浅色 `paper`，还可取跟随系统 `system`、深灰 `ink`、深海 `sea`。`accent` 可取 `blue`、`coral`、`lime`。设置、收藏和最近打开保存在当前来源下，按站点 ID 分开。存储不可用时退回页内状态。
- 播放项目用 `controls` 声明折叠面板里的按钮和参数。自定义行为、无界面截屏与恢复运镜见[播放器](播放器.md)。
- `aiCopy` 默认为 `true`。点项目的省略号复制名称、仓库相对路径或包含剧本号等信息的完整文字。设为 `false` 后不输出复制专用的 `path`，访客无法重新开启。也可对单项关闭。入口 URL、脚本和公开依赖仍能在浏览器中查看。
- `items` 每项必填 `id`、`title`、`banner`，开放复制时还需 `path`。用 `section` 分馆，用 `category` 筛选。各馆分别搜索、查看收藏和最近打开。
- `featured` 设为 `true` 可进入手动切换的精选区。当前推荐在下方列表中去重。`subtitle`、`summary`、`guide`、`date`、`tags`、`action` 分别提供副标题、简介、操作指引、日期、搜索词和按钮文字。
- 同一馆内 `group` 相同的条目合并展示，排首位的是推荐版。`edition` 区分版本，`script` 标明剧本号。版本可以单独搜索、打开和收藏。
- `include` 只列对外提供的运行依赖。目录会递归收录，避免在其中放入源码、参考原件、私有资料和测试文件。网页、Banner、图标和适配文件自动收录。引用的模块、贴图、装配数据仍需声明。

## 准备 Banner

每个条目都提供一张 **1280 × 720 的静态 WebP**。用无按钮和标题的干净画面，主体尽量靠中间。封面保持 16∶9，精选图随容器取景。可用 `focusY` 指定纵向焦点百分数，0 靠顶，100 靠底。

如需从已有静态图批量制备，填入仓库相对路径 `source`，执行 `banners` 后查看实际缩略图再提交。左右对照的原图可以用 `crop.half` 指定 `left` 或 `right`，`crop.y` 为 0 到 1 的纵向位置。缺图或格式不符会阻止预览和导出，不用占位图代替。

## 外部程序调用

从公共包的 `index.mjs` 引用所需函数。也可把本目录作为本地文件依赖，用包名 `@vitro/baichuan-showcase` 导入。示例在调用方进程中启动，宿主负责关闭返回的 HTTP 服务器。

```js
import {compile, serve} from '@vitro/baichuan-showcase'

const project = await compile('百川/橱窗/site.json')
const server = await serve(project, 0)
console.log(server.address().port)
// 使用结束时调用 server.close()
```

已有 HTTP 服务可以用 `handler(project)` 挂载，先去掉挂载前缀，保留起始斜杠。静态站点生成器可以用 `await build(project, destination)`。网页端播放适配见[实时网页和播放器](播放器.md)。

## 验证

从公共工具目录运行 `node --test tests/site.test.mjs`。浏览器复核另需 FFmpeg、Chrome 和 Playwright Core，可将 `CHROME` 设为浏览器可执行文件、`PLAYWRIGHT_CORE` 设为已安装的 `playwright-core/index.mjs` 绝对路径，再运行 `node --test tests/浏览器复核.mjs`。
