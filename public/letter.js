export const safe = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  )
export function markdown(s) {
  return safe(s)
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
    .replace(
      /(!?)\[([^\]\n]*)\]\((https:\/\/[^\s)]+)\)/g,
      (_, img, label, url) =>
        img
          ? '<img style="max-width:100%;border-radius:12px" alt="' +
            label +
            '" src="' +
            url +
            '">'
          : '<a style="color:#148877" href="' + url + '">' + label + '</a>',
    )
}
export function letter(title, body, code = '', notice = false,system=false) {
  const link = 'https://duyuanjin2009.site/'
  return `<!doctype html><html lang="zh"><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><style>img{max-width:100%}@media(prefers-color-scheme:dark){.paper{background:#202723!important;color:#ecf3ee!important}.outer{background:#121613!important}.muted{color:#b0bdb7!important}}</style></head>
<body class="outer" style="margin:0;background:#efeee8;padding:28px 10px;font:16px/1.8 Arial,sans-serif">
<table role="presentation" class="paper" style="width:100%;max-width:584px;margin:auto;background:#fffef9;color:#21352d;border-radius:20px;border-top:5px solid #227661"><tr><td style="padding:6%;overflow-wrap:anywhere">
<a href="${link}" style="font:italic bold 32px 'Segoe Script','Brush Script MT',cursive;color:#308773;text-decoration:none"><img src="https://duyuanjin2009.site/mail-signature.png" width="168" alt="Eugene Du." style="width:168px;max-width:100%"></a>
<p class="muted" style="letter-spacing:3px;font-size:11px;color:#63756e">EUGENE SPACE　/　${system?'OPERATIONS':notice ? 'BULLETIN' : 'ACCOUNT'}</p>
<h1 style="font-size:23px;line-height:1.4">${safe(title)}</h1>
${code ? '<div style="padding:18px 3px;text-align:center;background:#e1efe8;color:#174e40;border-radius:14px;font:bold ' + (code.length > 6 ? 24 : 30) + 'px monospace;overflow-wrap:anywhere;word-break:break-all;letter-spacing:2px">' + safe(code) + '</div>' : ''}
<div style="margin:20px 0;overflow-wrap:anywhere;word-break:break-word">${body.replaceAll('\n', '<br>')}</div>
<a href="${link}#${system?"pulse":"account"}" style="display:inline-block;padding:9px 20px;border-radius:24px;background:#18624f;color:white;text-decoration:none">${system?'通知中心':notice ? '管理订阅或退订' : '进入个人中心'} →</a>
<p class="muted" style="margin-top:28px;border-top:1px solid #80938955;padding-top:16px;color:#63756e;font-size:12px">${system?'此邮件由站点事件规则发送，可在通知中心修改频率。':notice ? '你收到此邮件是因为已订阅站点公告。' : '请勿向他人透露验证码或密码。如有异常，请前往官网检查账号。'}<br>© Eugene Du. · <a style="color:inherit" href="${link}">duyuanjin2009.site</a></p></td></tr></table></body></html>`
}
