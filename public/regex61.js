self.onmessage = ({ data: [pattern, text] }) => {
  try {
    const matches = []
    for (const m of text.matchAll(new RegExp(pattern, 'gu'))) {
      matches.push(m.index + ' ' + m[0])
      if (matches.length === 500) break
    }
    self.postMessage(matches.join('\n') || '没有匹配')
  } catch (err) {
    self.postMessage(err.message)
  }
}
