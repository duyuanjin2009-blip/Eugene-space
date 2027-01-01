// Public, editorial copy shared by the Worker and client-side routes.
const sections = {
  home:'从开源项目和博客了解作品的实现过程，也可以直接使用网页工具，或在游戏厅挑一款游戏。',
  friends:'这里收集相互推荐的个人网站。点击站名访问对方主页，了解各自的作品和近况。',
  about:'在这里了解 Eugene Du 的个人经历与创作方向。想看实际成果，可以从作品集或开源项目开始。',
  works:'从作品集了解每个创意解决的问题。想查找源代码或开发笔记，可以继续浏览开源项目和博客。',
  games:'选择游戏查看玩法提示，再从详情页启动。横屏可以给场景留出更多空间，键盘操作的游戏建议在电脑上体验。',
  blog:'这里整理项目笔记、软件使用经验与社区文章。点击标题阅读完整内容，文末可继续查看相关作品。',
  projects:'按项目查看用途和仓库信息。运行前先核对项目说明中的支持平台、安装依赖与许可证。',
  tools:'可以直接在浏览器里整理文本、拆分 PDF、换算单位或使用白板。选择工具查看输入格式、操作步骤和示例。',
  models:'浏览模型作品时可以先看外观和说明。准备导入建模软件时，请核对文件格式、尺寸单位和坐标方向。',
  hardware:'这里记录硬件选型、接线和调试经验。复现项目时先核对电源规格与引脚定义，再查找对应的固件。',
  firmware:'查找设备固件时，请核对板卡型号、硬件修订号和目标版本。刷写前建议备份当前配置，并确认有可用的恢复方式。',
  notice:'集中查看站点功能调整、维护安排和使用提醒。版本之间的变化可以在更新日志中对照。',
  photos:'从摄影作品中浏览不同场景的光影与构图。进入详情查看图像和作者提供的说明。',
  cinema:'影厅收录可在浏览器中体验的视觉作品。进入详情查看放映入口，横屏或全屏更适合观察画面细节。',
  web:'这里汇集网页界面和交互作品。可以从作品介绍进入演示，再到项目区了解相关实现。',
  experiments:'实验室展示仍在探索中的交互和技术原型。体验时可以留意不同屏幕尺寸和浏览器下的表现。',
  updates:'按版本查看新功能和已修复的问题。当前版本改进了移动端签名显示、内容导读和搜索管理。',
  music:'从曲目列表选择想听的音乐，使用播放器暂停、继续或切换曲目。手机静音时请检查媒体音量。',
  links:'按用途查找常用网站和作者的公开账号。访问外部资源时，请以目标站点的说明为准。',
  moments:'随手记保留短想法与日常片段。较完整的实践记录和项目复盘收录在博客中。',
  roadmap:'查看计划中的功能和开发方向。实际交付的功能与对应版本可在更新日志中核对。'
}
const tools = {
  text:'将名单粘贴到输入框，一行一条。先去重，再排序或替换指定字符。复制结果前，检查空格和大小写是否符合预期。',
  pdf:'先保留原件。合并文档时按阅读顺序选择文件，拆分时核对起止页。导出后检查页数、方向和两页合一的可读性。',
  checksum:'选取文件计算 SHA-256。将结果与发布者提供的完整校验值比对，内容变动会改变结果。校验值应来自可信渠道。',
  extract:'选择 PDF、Word 或 Excel 文件，提取其中的文字后核对段落与表格。只有图像的扫描件通常需要先做文字识别。',
  dates:'分别选取开始和结束日期，计算相隔天数。例如 3 月 1 日到 3 月 3 日相隔两天，若首尾都算在内则是三天。',
  draw:'每行输入一个候选人，先检查有没有同名或重复行，再指定抽取人数。需要区分同名者时可以附上编号。',
  timer:'给一项具体任务设定专注时长，例如阅读 25 分钟。开始后保持页面打开，倒计时结束时安排短暂休息。',
  color:'使用取色器选择颜色，再复制 HEX 或 RGB 值用于样式表。例如纯红色对应 #FF0000 和 RGB(255, 0, 0)。',
  board:'在画布上绘制草图，画错时撤销上一笔。关闭或刷新网页前，将需要保留的内容导出为 PNG 图片。',
  units:'先选择长度、重量、温度、容量或速度，再输入数值并选择目标单位。例如每秒 10 米换算为每小时 36 千米。'
}
const features = [
  [/^Eugene[- ]space$/i,'这个仓库包含个人主页、在线工具和内容管理功能。阅读源码时可以从 Worker 的请求入口和 public 目录下的页面开始，再对照站点更新日志查看版本变化。'],
  [/^inkeys$/i,'智绘教是一款 Windows 桌面批注和白板工具。演示课件时可以在屏幕上直接标注重点，讲解推导时切换到白板。安装前请查看仓库的版本说明。'],
  [/^3D穿越火线/,'进入三维射击场景后，先熟悉移动与视角控制，找一处掩体练习观察和瞄准。若鼠标没有响应，先点一下游戏画面让窗口获得焦点。'],
  [/Sky Raiders|苍穹突击队/i,'进入空战后先练习保持航向，观察目标从哪一侧进入视野。转向时留意周围空域，避免只盯着准星。'],
  [/TIDE RAIDERS/i,'自由混战中要留意来自多个方向的对手。先熟悉移动和转向，在场地边缘观察局势，再选择进入交战区域的时机。'],
  [/REGOLITH/i,'在月面驾驶探测车时，六分之一重力会改变车轮与地面的接触。先在平地试刹车，再低速越过坡脊，观察车辙与地形变化。'],
  [/羌塘无人区/,'从风马旗附近出发，把湖岸当作方向参照。遇到起伏路面时降低速度，观察前方坡度再选择穿越路线。'],
  [/Kitewake/i,'第一次竞速可以先熟悉赛道，观察连续弯道的入口和出口。提前调整方向，等路线变直再尝试提速。'],
  [/Little City/i,'在手绘城市中，先用一小片区域试验布局。观察建筑之间的空间关系，给后续扩建预留通道，再逐步扩大街区。'],
  [/Keyboard Skies/i,'让小兔在键盘平台之间跳跃。起跳前看清下一个落点，从较短的间距开始练习，再尝试连续跳跃。'],
  [/HexGL/i,'驾驶反重力飞船沿赛道竞速。入弯前留出横向空间，少量多次修正方向，减少擦碰护栏造成的损失。'],
  [/纸片我的世界/,'先熟悉二维场景中的移动和方块交互，在出生点附近尝试搭建一个小空间，再向外探索。'],
  [/恐龙兄弟/,'先观察平台、障碍和出口的位置，分段试探跳跃距离。连续障碍前留出助跑空间，落地后再调整方向。'],
  [/冬日来信/,'可以把圣诞树和纸雕贺卡做成一份冬日问候。编辑完成后先预览，再检查离线打开时的文字和画面。'],
  [/鎏金星河/,'先看黑色背景中金色晶体的轮廓，再观察亮点怎样随画面变化聚成不同层次。全屏观看可以减少周围界面的干扰。'],
  [/极光粒子圣诞树/,'从树顶的亮点向下看，观察银蓝色粒子怎样形成树冠和极光。移动设备出现掉帧时可以先关闭其他高负载页面。'],
  [/^github$/i,'从 Eugene Du 的 GitHub 主页查看公开仓库、说明文档和版本记录。查找某个项目时，可先按仓库名称筛选。']
]
const neighbors={hardware:'firmware projects',firmware:'hardware tools/checksum',blog:'projects tools',projects:'blog works',games:'experiments web',cinema:'photos web',models:'hardware works',updates:'roadmap notice',roadmap:'updates blog',tools:'projects blog',web:'projects experiments',photos:'cinema moments',music:'cinema links',about:'works links',friends:'links about',notice:'updates roadmap',experiments:'web projects'}
export function guide(path,title=''){
  const [,group='home',id]=path.split('/')
  if(!id)return sections[group||'home']||''
  if(group==='tools'&&Object.hasOwn(tools,id))return tools[id]
  if(['games','projects','cinema','links'].includes(group)){
    const feature=features.find(([pattern])=>pattern.test(title.replace(/ · 杜源锦$/,'')))
    if(feature)return feature[1]
  }
  if(['blog','community','notice','moments'].includes(group))return ''
  if(group==='music')return '在音乐空间的曲目列表中选择《'+title.replace(/ · 杜源锦$/,'')+'》播放。可用播放器暂停或继续，也可以切换到列表中的其他曲目。'
  if(group==='models')return '查看《'+title.replace(/ · 杜源锦$/,'')+'》的模型预览时，可以从轮廓和局部比例判断用途。导入其他软件前请先核对模型单位与坐标方向。'
  return sections[group]||''
}
export function recommendations(path,title,links,manual=[]){
  const section=p=>p.split('/')[1].replace(/^community$/,'blog')
  const group=section(path)
  const near=(neighbors[group]||'blog projects').split(' ').map(k=>'/'+k)
  const terms=title.toLowerCase().match(/[a-z0-9]{4,}|[\u4e00-\u9fff]{2,}/g)?.filter(t=>!['eugene','space','杜源锦'].includes(t))||[]
  const score=([p,t])=>{
    if(manual.includes(p))return 1000
    if(p!=='/' && near.includes(p))return 20-near.indexOf(p)
    if(p.split('/').length>2){
      if(terms.some(term=>t.toLowerCase().includes(term)))return 100
      return section(p)===group?50:0
    }
    return 0
  }
  return links.filter(([p])=>p!==path).map(l=>[score(l),l]).filter(([n])=>n)
    .sort(([a],[b])=>b-a).slice(0,Math.max(4,manual.length)).map(([,l])=>l)
}
