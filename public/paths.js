export function brandedTitle(value){
  const title=String(value||'Eugene Space').trim()
  if(title.includes('杜源锦'))return title
  if(/Eugene Du\.?$/i.test(title))return title.replace(/Eugene Du\.?$/i,'杜源锦 · Eugene Du')
  return title+' · 杜源锦'
}
export const sections = {
  home: '首页',
  friends:'友情链接',
  about: '关于我',
  works: '个人作品',
  games: '游戏厅',
  blog: '博客',
  projects: '开源项目',
  tools: '工具箱',
  models: '模型',
  hardware: '智能硬件',
  firmware: '固件',
  notice: '公告',
  photos: '摄影',
  cinema: '影厅',
  web: '网页作品',
  experiments: '实验室',
  updates: '更新日志',
  music: '音乐',
  links: '链接',
  moments: '随手记',
  roadmap: '路线图',
}
export function cleanPath(k, item) {
  if (/^six\/article\/[\w-]+$/.test(k)) return '/community/' + k.slice(12)
  if (k === 'home') return '/'
  if (Object.hasOwn(sections, k)) return '/' + k
  if (k.startsWith('kits/')) return '/tools/' + encodeURIComponent(k.slice(5))
  if (k.startsWith('item/') && item && Object.hasOwn(sections, item.type))
    return '/' + item.type + '/' + encodeURIComponent(item.id)
  return ''
}
