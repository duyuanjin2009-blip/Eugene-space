// Public form definitions only. Values are kept out of the site document.
export const eventFields=[
 ['recipient','收件人','text',60,'name'],
 ['contact','联系方式（手机、微信或 QQ）','text',100,'off'],
 ['phone','联系电话','tel',32,'tel'],
 ['address','收件地址（省市区、街道及门牌号）','area',360,'street-address'],
 ['postcode','邮政编码','text',20,'postal-code'],
 ['email','电子邮箱','email',180,'email'],
 ['note','备注','area',300,'off']
]
export const fieldModes={off:'关闭',optional:'选填',required:'必填'}
export const mode=(fields,k)=>['required','optional'].includes(fields?.[k])?fields[k]:'off'
export function eventForm(e,field){
 const controls=eventFields.map(([k,title,type,max,autocomplete])=>{
  const m=mode(e.fields,k)
  if(m==='off')return ''
  return field(title+' · '+fieldModes[m],'enroll_'+k,'',type,'maxlength="'+max+'" autocomplete="'+autocomplete+'" '+(m==='required'?'required':''))
 }).join('')
 return controls?'<fieldset class="enroll516"><legend>报名资料</legend><small>以下资料仅供管理员联系及发放奖品，中奖名单只公开昵称。请勿把地址或电话写在昵称中。</small>'+controls+'</fieldset>':''
}
