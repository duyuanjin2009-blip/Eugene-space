import { S, esc, modal, sheet, toast } from './ui.js'
import { task, pick, local, bind, go, row, button, input, today } from './space61.js'
const skins = {
  daily: '原色',
  spring: '春樱',
  autumn: '桂花',
  winter: '雪帽',
  newyear: '新春',
}
const icons = {
  food: 'M3 12h18l-2 7H5z M6 12a3 3 0 0 1 4-4 3 3 0 0 1 6 0 3 3 0 0 1 3 4',
  bath: 'M2 12h20M4 12v2q0 6 5 6h6q5 0 5-6v-2M6 21l1-1m10 1-1-1M5 12V5a3 3 0 0 1 6 0m-2 1h4M15 9v1m4-3v1',
  touch:
    'M8 11V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-7 7c-4 0-6-2-10-9q-1-3 2-2l3 3z',
  friend: 'M4 20a8 8 0 0 1 16 0 M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  closet: 'M8 3 2 6l2 6 3-1v10h10V11l3 1 2-6-6-3a4 4 0 0 1-8 0Z',
  settings:
    'M12 9a3 3 0 1 0 .01 0M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M12 5a7 7 0 1 0 .01 0',
  walk: 'M4 21V3h12v18M2 21h20M9 12h13m-4-4 4 4-4 4',
}
function action(key, t) {
  return (
    '<button type="button" data-pick="' +
    key +
    '"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icons[key] +
    '"/></svg>' +
    t +
    '</button>'
  )
}
export function puppy(root) {
  const [p, save] = local('puppy', {
    accessory:'none',den:'gold',scene:'auto',
    name: '嘻嘻',
    xp: 0,
    points: 0,
    skin: 'daily',
    owned: ['daily'],
    last: {},
    feed: 0,
    bath: 0,
  })
  const season =
    {
      christmas: 'winter',
      lantern: 'newyear',
      moon: 'autumn',
      fireworks: 'newyear',
    }[document.body.dataset.season5] || document.body.dataset.season5
  const quiet=()=>new Date().getHours()<7||new Date().getHours()>=22
  let night=quiet(),model,sleep=night,wakeUntil=0
  const light=()=>localStorage.dogRenderer63==='low'||document.documentElement.classList.contains('light63')||
    (localStorage.dogRenderer63!=='high'&&((navigator.deviceMemory||8)<4||(navigator.hardwareConcurrency||8)<4))
  const sync=!!S.member&&localStorage.esPrivate!=='1'
  const sky=()=>p.scene!=='auto'?p.scene:season==='winter'||season==='christmas'||(S.weatherCode>=71&&S.weatherCode<=77)?'snow':S.weatherCode>=51?'rain':'sun'
  const clock=setInterval(()=>{
    if(!root.isConnected){clearInterval(clock);clearInterval(blink);clearTimeout(idle);model?.dispose();return}
    if(night!==quiet()){night=quiet();wakeUntil=0;draw()}
    else if(night&&!sleep&&Date.now()>wakeUntil){sleep=true;draw()}
  },15000)
  const base = () =>
    '/pet/puppy/' +
    (p.skin === 'daily' && Object.hasOwn(skins, season) ? season : p.skin)
  let timer, idle, blink
  const moving =
    !matchMedia('(prefers-reduced-motion:reduce)').matches &&
    localStorage.still40 !== 'yes'
  function rest() {
    clearTimeout(idle)
    clearInterval(blink)
    if(sleep){
      root.querySelector('.dog61 img').src=base()+'2.webp'
      return
    }
    if (!moving||light()) return
    const dog = root.querySelector('.dog61 img')
    blink = setInterval(() => {
      if (!dog.isConnected) return clearInterval(blink)
      if (document.hidden) return
      dog.src = base() + '2.webp'
      setTimeout(() => {
        if (dog.isConnected) dog.src = base() + '0.webp'
      }, 240)
    }, 4500)
    idle = setTimeout(() => {
      clearInterval(blink)
      if (!dog.isConnected) return
      dog.src = base() + '2.webp'
      sleep=true;root.querySelector('output').textContent = '呼噜呼噜…'
    }, 42000)
  }
  const draw = () => {
    model?.dispose()
    model=null
    sleep=night&&Date.now()>=wakeUntil
    root.innerHTML =
      '<div class="room61 '+esc(p.den)+'63 '+esc(sky())+'63' +
      (night ? ' evening61' : '') +
      '"><div class="roomtop61"><button type="button" data-pick="settings" class="name61"><img src="' +
      base() +
      '0.webp" alt=""><span>' +
      esc(p.name) +
      '<small>Lv.' +
      (1 + Math.floor(p.xp / 12)) +
      '　·　陪伴 ' +
      p.xp +
      '　·　爪印 ' +
      p.points +
      '</small></span></button>' +
      action('closet', '衣橱') +
      '</div>' +
      '<div class="needs61"><span>饱腹 ' +
      meter(p.feed) +
      '%</span><span>清洁 ' +
      meter(p.bath) +
      '%</span></div><div class="den61"><div></div></div><div class="rug61"></div>' +
      '<button type="button" class="dog61" data-pick="touch" aria-label="摸摸小狗"><img src="' +
      base() +
      '0.webp" alt="白色绒毛小狗"></button><output class="say61" aria-live="polite">' +
      (sleep
        ? '晚安，明天也要来哦。'
        : p.feed && meter(p.feed) < 20
          ? '肚子咕咕叫啦！'
          : p.bath && meter(p.bath) < 20
            ? '想洗个泡泡澡！'
            : '今天想和你一起玩！') +
      '</output>' +
      '<div class="tools61">' +
      action('food', '喂食') +
      action('bath', '洗澡') +
      action('friend', '好友') +
      '</div><div class="left61">' +
      action('settings', '设置') +
      action('touch', '摸摸') +
      '</div><div class="out61">' +
      action('walk', '出门') +
      '</div></div>' +
      row(button('roll','打滚')+button('cuddle','撒娇')+button('wear','饰品与小窝')+
        (sync?button('push','保存成长到云端')+button('pull','从云端恢复'):''))+
      row(
        go('six/me', '签到与积分') +
          go('copilot', 'AI 管家') +
          go('garden') +
          go('atlas', '全部功能'),
      ) +
      '<small data-mode63>轻量版</small><small>爪印仅用于装饰。'+(sync?'切换设备前请保存成长到云端。':'登录后可同步成长。') +
      (localStorage.esPrivate === '1' ? '隐私模式不保存。' : '') +
      '</small>'
    rest()
    const host=root.querySelector('.dog61')
    if(moving&&!light()&&window.WebGL2RenderingContext){
      import('./dog63.js').then(m=>{
        if(!host.isConnected)return
        model=m.mountDog(host,base().split('/').pop(),p.accessory,()=>sleep)
        if(model)root.querySelector('[data-mode63]').textContent='实时 3D'
      }).catch(()=>{})
    }
  }
  function meter(at) {
    return Math.max(0, 100 - Math.floor((Date.now() - at) / 864000))
  }
  function choose(text, body, handle) {
    modal(text, '<div class="stack">' + body + '</div>')
    bind(elBody(), handle)
  }
  function elBody() {
    return sheet.querySelector('.sheetbody')
  }
  draw()
  if(!light()&&S.c.lat!=null&&S.c.lon!=null&&p.scene==='auto')import('./home.js').then(m=>m.weather()).then(()=>{
    const room=root.querySelector('.room61')
    if(!room?.isConnected)return
    room.classList.remove('sun63','rain63','snow63')
    room.classList.add(sky()+'63')
  }).catch(()=>{})
  bind(root, async (k) => {
    if(k==='wear')return choose('饰品与小窝',
      pick('饰品 · 3D 模式','accessory',{none:'不佩戴',bow:'蝴蝶结',scarf:'围巾',bell:'铃铛'},p.accessory)+
      pick('小窝','den',{gold:'蜂蜜焦糖',mint:'薄荷绿',berry:'莓果粉'},p.den)+
      pick('天气','scene',{auto:'跟随站点天气和节日',sun:'晴朗',rain:'雨天',snow:'下雪'},p.scene)+
      button('apply','应用',true),()=>{
        for(const key of ['accessory','den','scene'])p[key]=elBody().querySelector('[name='+key+']').value
        save();sheet.close();draw()
      })
    if(sync&&(k==='push'||k==='pull')){
      const cloud=await task('puppy63')
      if(k==='push'){
        if(cloud.rev&&!confirm('覆盖上次云端成长记录？'))return
        await task('puppy63',{value:p,rev:cloud.rev})
        return toast('成长和装扮已保存')
      }
      if(!cloud.data)throw Error('尚未保存云端记录')
      if(!confirm('恢复 '+new Date(cloud.data.at).toLocaleString()+' 的成长记录？'))return
      const prev=structuredClone(p)
      Object.assign(p,cloud.data.value);save();draw()
      return toast('已恢复',()=>{Object.assign(p,prev);save();draw()})
    }
    if (k === 'walk') {
      location.hash = 'atlas'
      return
    }
    if (k === 'friend') {
      location.hash = 'six/friends'
      return
    }
    if (k === 'settings')
      return choose(
        '小狗设置',
        pick('画质','quality',{auto:'自动',low:'轻量',high:'实时 3D'},localStorage.dogRenderer63||'auto')+
        pick('浮窗大小','size',{normal:'标准',small:'迷你'},localStorage.petSize63||'normal')+
        input('名字', 'nickname', p.name, 'text', 'maxlength="12"') +
          row(
            button('save', '保存设置', true) +
              button(
                'hide',
                localStorage.dogHide61 === 'yes' ? '恢复浮窗' : '隐藏浮窗',
              ) +
              go('copilot', '问 AI 管家'),
          ),
        (op) => {
          localStorage.dogRenderer63=elBody().querySelector('[name=quality]').value
          localStorage.petSize63=elBody().querySelector('[name=size]').value
          if (op === 'save')
            p.name = elBody().querySelector('input').value.trim() || '嘻嘻'
          else
            localStorage.dogHide61 =
              localStorage.dogHide61 === 'yes' ? 'no' : 'yes'
          save()
          sheet.close()
          draw()
        },
      )
    if (k === 'closet')
      return choose(
        '衣橱 · ' + p.points + ' 爪印',
        '<p>每天首次喂食、洗澡和摸摸各得 1 爪印。应季造型自动穿戴。</p><div class="wardrobe61">' +
          Object.entries(skins)
            .map(
              ([id, n]) =>
                '<button type="button" class="soft" data-pick="' +
                id +
                '"><img width="80" height="80" src="/pet/puppy/' +
                id +
                '0.webp" alt="">' +
                n +
                (p.owned.includes(id) ? '' : ' · 3 爪印') +
                '</button>',
            )
            .join('') +
          '</div>',
        (id) => {
          if (!p.owned.includes(id)) {
            if (p.points < 3) return toast('爪印不足')
            p.points -= 3
            p.owned.push(id)
          }
          p.skin = id
          save()
          sheet.close()
          draw()
        },
      )
    if(!['touch','food','bath','roll','cuddle'].includes(k))return
    sleep=false;wakeUntil=Date.now()+30000
    if (['touch','food','bath'].includes(k)&&p.last[k] !== today()) {
      p.last[k] = today()
      p.xp += 2
      p.points++
    }
    if (k === 'food') p.feed = Date.now()
    if (k === 'bath') p.bath = Date.now()
    save()
    rest()
    model?.play(k)
    root.querySelector('.name61 small').textContent='Lv.'+(1+Math.floor(p.xp/12))+' · 陪伴 '+p.xp+' · 爪印 '+p.points
    root.querySelector('.needs61').innerHTML='<span>饱腹 '+meter(p.feed)+'%</span><span>清洁 '+meter(p.bath)+'%</span>'
    const img = root.querySelector('.dog61 img')
    img.src = base() + '1.webp'
    root.querySelector('output').textContent = {
      food: '好香呀，吃饱啦！',
      bath: '泡泡飞起来了！',
      touch: '汪！再摸摸我吧。',roll:'翻个身，蹭蹭小地毯！',cuddle:'爪爪给你，抱一下吧！',
    }[k]
    if (
      !light()&&!matchMedia('(prefers-reduced-motion:reduce)').matches &&
      localStorage.still40 !== 'yes'
    ) {
      img.animate(
        [{ translate: '0 0' }, { translate: '0 -7%' }, { translate: '0 0' }],
        { duration: 500 },
      )
      for (let i = 0; i < 10; i++) {
        const token = document.createElement('i')
        token.className = 'bubble61 ' + k
        token.style.left = 30 + Math.random() * 38 + '%'
        token.textContent = k === 'bath' ? '' : k === 'food' ? '✦' : '♥'
        root.querySelector('.room61').append(token)
        token.animate(
          [
            { opacity: 0 },
            { opacity: 1, offset: 0.2 },
            { opacity: 0, translate: Math.random() * 64 - 32 + 'px -180px' },
          ],
          { duration: 850 + Math.random() * 650, delay: i * 55, fill: 'both' },
        ).onfinish = () => token.remove()
      }
    }
    clearTimeout(timer)
    timer = setTimeout(() => (img.src = base() + '0.webp'), 1500)
  })
}
