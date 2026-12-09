export const DEFAULT_FOOTER =
  'Med Taleb\nOperational Consultant | RAZYNE\nwww.razyne.cloud | med@razyne.cloud'

export const BANNER_URL: string =
  import.meta.env.VITE_BANNER_URL || `${window.location.origin}/banner.png`

type Block = { type: 'p' | 'point'; text: string }

function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function formatInline(value: string) {
  let html = escapeHtml(value)
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong style="color:#2b2b2b;">$1</strong>')
  html = html.replace(/\*([^*]+)\*/g, '<strong style="color:#2b2b2b;">$1</strong>')
  html = html.replace(
    /(^|[^@\w.\/])((?:www\.)[a-z0-9-]+(?:\.[a-z0-9-]+)+|razyne\.cloud)/gi,
    (_, lead: string, site: string) =>
      `${lead}<a href="https://${site.replace(/^www\./i, '')}" style="color:#0d6a34;text-decoration:underline;">${site}</a>`,
  )
  html = html.replace(
    /\b([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})\b/gi,
    '<a href="mailto:$1" style="color:#0d6a34;text-decoration:underline;">$1</a>',
  )
  return html
}

function parse(raw: string): Block[] {
  const lines = raw.replace(/\r\n/g, '\n').trim().split('\n')
  const blocks: Block[] = []
  let para: string[] = []
  const flush = () => {
    const text = para.join(' ').replace(/\s+/g, ' ').trim()
    if (text) blocks.push({ type: 'p', text })
    para = []
  }
  for (const line of lines) {
    const point = line.match(/^\s*(\d+)[.)]\s+(.+)$/)
    if (point) {
      flush()
      blocks.push({ type: 'point', text: point[2].trim() })
    } else if (!line.trim()) {
      flush()
    } else {
      para.push(line.trim())
    }
  }
  flush()
  return blocks
}

function pointHtml(text: string) {
  const cut = text.indexOf(':')
  if (cut > 0 && cut <= 72) {
    return `<strong>${formatInline(text.slice(0, cut))}:</strong>${formatInline(text.slice(cut + 1))}`
  }
  return formatInline(text)
}

function footerHtml(raw: string) {
  return raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((line) => line.trim())
    .map((line, i) => {
      const style =
        i === 0
          ? 'margin:0;font-size:15px;line-height:1.45;font-weight:bold;color:#2b2b2b;'
          : 'margin:4px 0 0;font-size:14px;line-height:1.45;color:#4e4e4e;'
      const html = formatInline(line.trim()).replace(
        /\bRAZYNE\b/g,
        '<strong style="color:#2b2b2b;">RAZYNE</strong>',
      )
      return `<p style="${style}">${html}</p>`
    })
    .join('')
}

export type LetterInput = { entete: string; body: string; footer: string }

export function renderLetter({ entete, body, footer }: LetterInput, bannerSrc: string) {
  const blocks = parse(body)
  const parts: string[] = []
  if (entete.trim()) {
    parts.push(
      `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#2b2b2b;">${formatInline(entete.trim())}</p>`,
    )
  }

  let count = 0
  blocks.forEach((block, index) => {
    if (block.type === 'point') {
      count += 1
      const next = blocks[index + 1]
      const gap = next && next.type === 'point' ? '8px' : '20px'
      parts.push(
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 ${gap};">` +
          `<tr><td style="border-left:3px solid #17a74a;background-color:#f3f2ee;padding:13px 16px;font-family:Arial, Helvetica, sans-serif;font-size:14px;line-height:1.55;color:#2b2b2b;">` +
          `<span style="color:#0d6a34;font-weight:bold;">${String(count).padStart(2, '0')}</span>&nbsp;&nbsp;${pointHtml(block.text)}` +
          `</td></tr></table>`,
      )
      return
    }
    const question = /\?\s*$/.test(block.text)
    const color = question ? '#2b2b2b' : '#4e4e4e'
    const gap = question ? '22px' : '16px'
    parts.push(
      `<p style="margin:0 0 ${gap};font-size:15px;line-height:1.6;color:${color};">${formatInline(block.text)}</p>`,
    )
  })

  parts.push(`<div style="margin-top:8px;">${footerHtml(footer)}</div>`)

  const banner =
    `<tr><td align="center" bgcolor="#00777A" style="padding:0;background-color:#00777A;font-size:0;line-height:0;">` +
    `<img src="${bannerSrc}" alt="RAZYNE — ERP, EAM, Supply chain consulting" width="600" height="120" style="display:block;width:100%;max-width:600px;height:auto;border:0;"></td></tr>`

  return (
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f3f2ee;">` +
    `<tr><td align="center" style="padding:8px 0 16px;">` +
    `<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#fbfbfa;border:1px solid #d8d5cd;">` +
    banner +
    `<tr><td style="padding:32px 36px 28px;font-family:Arial, Helvetica, sans-serif;color:#2b2b2b;">${parts.join('')}</td></tr>` +
    `<tr><td bgcolor="#242424" style="padding:16px 36px;background-color:#242424;font-family:Arial, Helvetica, sans-serif;">` +
    `<p style="margin:0;font-size:11px;line-height:1.5;letter-spacing:0.12em;text-transform:uppercase;color:#c8c5bd;">ERP · EAM · Supply chain consulting</p>` +
    `</td></tr></table></td></tr></table>`
  )
}

export function plainLetter({ entete, body, footer }: LetterInput) {
  return [entete.trim(), body.trim(), footer.trim()].filter(Boolean).join('\n\n')
}

export function emailDocument(letterHtml: string) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0;background-color:#f3f2ee;">${letterHtml}</body></html>`
}
