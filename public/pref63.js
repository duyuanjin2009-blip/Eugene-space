import { S, on } from './ui.js'
export const choices63 = {
  works: '作品',
  tools: '工具',
  games: '游戏',
  photos: '摄影',
  projects: '项目',
  blog: '博客',
  account: '账号',
  atlas: '全部',
}
export const prefKey = () =>
  'layout63:' + (S.member?.uid || (S.admin ? 'admin' : 'guest'))
export function prefs63() {
  try {
    return JSON.parse(localStorage.getItem(prefKey()) || '{}') || {}
  } catch {
    return {}
  }
}
export function bottom63() {
  return [
    ...new Set([
      ...(prefs63().bottom || []),
      'works',
      'tools',
      'account',
      'atlas',
    ]),
  ]
    .filter((k) => Object.hasOwn(choices63, k) && on(k))
    .slice(0, 2)
}
