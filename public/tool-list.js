// Stable deep links. The order corresponds to the existing operations in kits.js.
export const kitTools = [
  ['text', '文本处理', '去重、排序、替换与编码', 'M5 5h14M12 5v14m-4 0h8'],
  [
    'pdf',
    'PDF 处理',
    '合并、旋转、拆分和两页合一',
    'M5 3h9l5 5v13H5zM14 3v6h5M8 13h8M8 17h5',
  ],
  [
    'checksum',
    '文件校验',
    '计算或比对文件的 SHA-256',
    'M12 2l9 4v6c0 5-6 9-9 10-3-1-9-5-9-10V6zM8 12l3 3 5-6',
  ],
  [
    'extract',
    '文档提取',
    '读取 PDF、Word、Excel 等文档的文字',
    'M6 3h12v8M6 11V3M3 13v8h18v-8M12 8v9m-4-4 4 4 4-4',
  ],
  [
    'dates',
    '日期计算',
    '计算两个日期相隔的天数',
    'M4 5h16v16H4zM8 3v5M16 3v5M4 10h16M8 14h2m4 0h2M8 17h2',
  ],
  [
    'draw',
    '随机抽取',
    '从名单中不重复抽选',
    'M4 4h16v16H4zM8 8h.1M8 16h.1M12 12h.1M16 8h.1M16 16h.1',
  ],
  [
    'timer',
    '番茄钟',
    '自定义专注倒计时',
    'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M9 2h6M12 2v4M12 14l4-4',
  ],
  [
    'color',
    '颜色转换',
    '选取颜色，查看 HEX 和 RGB',
    'M12 2c-2 4-8 9-8 13a8 8 0 1 0 16 0c0-4-6-9-8-13ZM8 15a4 4 0 0 0 4 4',
  ],
  [
    'board',
    '在线白板',
    '自由绘制、撤销与导出 PNG',
    'M3 21l5-1L21 7l-4-4L4 16zM13 7l4 4M4 16l4 4',
  ],
  [
    'units',
    '单位换算',
    '长度、重量、温度、容量与速度',
    'M3 16 16 3l5 5L8 21zM7 12l3 3M10 9l2 2M13 6l3 3',
  ],
]
export const kitName = (id) => kitTools.find(([key]) => key === id)?.[1]
