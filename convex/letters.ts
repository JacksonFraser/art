/**
 * How an email looks. Mail programs ignore most of CSS, so the styles are on
 * each part and the layout is a single column.
 */
export interface Letter {
  subject: string
  /** One paragraph each. */
  says: string[]
  /** The page where they can do something about it. */
  button: { label: string; url: string }
}

const FOOTER =
  'You’re getting this because you buy or sell at Art. Nobody reads replies to this address.'

const FONT = 'font-family:Geist,-apple-system,Segoe UI,Helvetica,Arial,sans-serif'

/** Names, titles and problems are typed by strangers, so none of it is HTML. */
const escape = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

const paragraph = (text: string, style: string) =>
  `<p style="margin:0 0 16px;${style}">${escape(text)}</p>`

/** The same words twice, for mail programs that don't show HTML. */
export function write({ subject, says, button }: Letter) {
  return {
    // A line break in a title would end the subject early.
    subject: subject.replace(/\s+/g, ' '),
    text: [...says, `${button.label}: ${button.url}`, FOOTER].join('\n\n'),
    html: `<!doctype html>
<html lang="en-AU">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;background:#ffffff;color:#0a0a0a;${FONT}">
<div style="max-width:480px;margin:0 auto;padding:40px 24px">
<p style="margin:0 0 40px;font-size:20px;font-weight:600">Art</p>
<h1 style="margin:0 0 16px;font-size:28px;line-height:1.15;font-weight:600;letter-spacing:-0.02em">${escape(subject)}</h1>
${says.map((text) => paragraph(text, 'font-size:16px;line-height:1.5')).join('\n')}
<p style="margin:32px 0 48px"><a href="${escape(button.url)}" style="display:inline-block;padding:14px 28px;border-radius:999px;background:#0a0a0a;color:#ffffff;font-size:16px;font-weight:600;text-decoration:none">${escape(button.label)}</a></p>
${paragraph(FOOTER, 'padding-top:16px;border-top:1px solid #e5e5e5;color:#6b6b6b;font-size:13px;line-height:1.5')}
</div>
</body>
</html>`,
  }
}
