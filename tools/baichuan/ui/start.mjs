import {site, app} from './common.mjs'

const id = new URL(location.href).searchParams.get('play')
if (id) {
  const item = site.items.find(item => item.id === id && ['scene','video'].includes(item.mode))
  if (item) {
    const {mountPlayer} = await import('./player.mjs')
    mountPlayer(item)
  } else {
    const back = document.createElement('a')
    back.href = './'
    back.textContent = '项目不存在，返回' + site.name
    app.append(back)
  }
} else {
  const {mountGallery} = await import('./gallery.mjs')
  mountGallery()
}
