import html2canvas from 'html2canvas'

window.shootPage = function shootPage(doc) {
  const view = doc.defaultView
  const width = view.innerWidth
  const height = view.innerHeight
  const sky = doc.getElementById('sky')
  return html2canvas(doc.body, {
    backgroundColor: sky ? null : '#080e1b',
    width,
    height,
    windowWidth: width,
    windowHeight: height,
    scrollX: 0,
    scrollY: 0,
    x: 0,
    y: 0,
    scale: Math.min(view.devicePixelRatio || 1, 1.5),
    useCORS: true,
    logging: false,
    ignoreElements: element => element.tagName === 'IFRAME' || element.dataset.melt === '1',
    onclone: clonedDoc => {
      const target = clonedDoc.getElementById('sky')
      if (!target) return
      target.style.display = 'none'
      if (target.parentElement) target.parentElement.style.background = 'transparent'
      clonedDoc.body.style.background = 'transparent'
    },
  }).then(shot => {
    if (!sky || !sky.width) return shot
    const scale = shot.width / width
    const rect = sky.getBoundingClientRect()
    const combined = doc.createElement('canvas')
    combined.width = shot.width
    combined.height = shot.height
    const ctx = combined.getContext('2d')
    ctx.fillStyle = '#080e1b'
    ctx.fillRect(0, 0, combined.width, combined.height)
    ctx.drawImage(sky, rect.left * scale, rect.top * scale, rect.width * scale, rect.height * scale)
    ctx.drawImage(shot, 0, 0)
    return combined
  })
}
