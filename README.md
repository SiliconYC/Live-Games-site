# Live-Games-site

公开的网页游戏大厅，供玩家通过 GitHub Pages 直接访问。

## 发布边界

- 仅存放经过审核、可公开发布的静态构建产物及必要资源。
- 不提交私有开发仓库的源代码、提交历史、源码映射（source map）、密钥或私有配置。
- 浏览器中的构建产物仍然可被下载和分析；发布前应检查其中是否包含不应公开的内容。

游戏开发在独立的私有仓库进行，本仓库不承担游戏开发，只保存可独立运行的发布产物与门户工具。

## 已收录游戏

当前收录 5 款已完工游戏：红线弹射、雪跃、恐龙集蛋、布丁快送、断港狂飙。仅有企划、尚未完工的项目不收录。

## 目录

| 路径 | 说明 |
| --- | --- |
| `docs/` | GitHub Pages 发布目录，直接发布其中的静态站点 |
| `docs/index.html`、`docs/ui/` | 百川橱窗门户入口壳，由 `site.json` 生成 |
| `docs/content/` | 游戏构建产物、横幅与站点图标 |
| `docs/content/games/player/` | 红线弹射、恐龙集蛋、布丁快送、断港狂飙的按需加载包 |
| `docs/content/games/xueyue/index.html` | 雪跃单文件独立页 |
| `site.json` | 门户清单，`root` 指向 `docs/content` |
| `scripts/build-site.mjs` | 读取清单，重新生成 `docs/index.html` 与 `docs/ui/` |
| `tools/baichuan/` | 自带的百川橱窗工具源码，本地预览与重建不依赖外部仓库 |

门户已关闭「复制到 AI」等复制能力（`aiCopy: false`），清单中不输出内部路径和剧本号。

## 本地预览

需要 Node.js 22.18 或更新版本，无需安装依赖。在仓库根目录执行：

```powershell
npm run check
npm run serve
```

打开 <http://127.0.0.1:54141/>。也可以直接运行：

```powershell
node tools/baichuan/cli.mjs serve site.json --port 54141
```

## 更新门户

游戏产物由私有开发仓库构建后复制到 `docs/content/`。替换文件或修改 `site.json` 后，在仓库根目录重新生成入口壳：

```powershell
npm run build
```

`docs/content/` 中的资源不会被重写；脚本只校验清单引用的资源都存在，并更新 `docs/index.html`、`docs/ui/` 和 `docs/.nojekyll`。

需要完整导出一份新站点做校验时，可使用自带工具的静态导出：

```powershell
node tools/baichuan/cli.mjs build site.json --out ../Live-Games-site-export
```

## GitHub Pages

仓库已把可直接发布的站点放在 `docs/`。在 GitHub 仓库的 **Settings → Pages** 中把发布来源设为 **Deploy from a branch**，分支选 `main`，目录选 `/docs`，保存后等待构建完成即可。
