import serverlessChromium from '@sparticuz/chromium'
import { chromium as playwrightChromium } from 'playwright-core'
import { documentSize, type MarketingDraft } from './marketing-document'
let busy = false
export async function renderMarketingDocument(html: string, draft: MarketingDraft) {
  if (busy) throw Error('An export is already rendering. Please try again shortly.')
  busy = true
  let browser
  try {
    const executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH
      || (process.env.VERCEL ? await serverlessChromium.executablePath() : undefined)
    browser = await playwrightChromium.launch({
      headless: true,
      ...(executablePath ? { executablePath } : process.platform === 'win32' ? { channel: 'msedge' } : {}),
      ...(process.env.VERCEL ? { args: serverlessChromium.args } : {}),
    })
    const size = documentSize(draft)
    const page = await browser.newPage({viewport:{width:size.width,height:size.height},deviceScaleFactor:1,javaScriptEnabled:false})
    await page.route('**/*', route => route.abort())
    page.setDefaultTimeout(15000)
    await page.setContent(html,{waitUntil:'load',timeout:15000})
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all(Array.from(document.images).map(i=>i.complete ? Promise.resolve() : i.decode().catch(() => undefined))) })
    const overflow = await page.evaluate(() => {
      // The supplied print templates intentionally crop their panel contents at trim.
      // Keep the strict overflow guard for the older social/flyer renderer only.
      if (document.querySelector('[data-template]')) return []
      return Array.from(document.querySelectorAll('.sheet, footer, .strip, h1, h2, p')).filter(el => {
        const e = el as HTMLElement
        return (!['H1','H2','P'].includes(e.tagName) && e.scrollHeight > e.clientHeight+2) || e.scrollWidth > e.clientWidth+2 || e.getBoundingClientRect().top < 0
      }).map(e=>({tag:e.tagName,cls:e.className,w:e.clientWidth,sw:e.scrollWidth,h:e.clientHeight,sh:e.scrollHeight}))
    })
    if (overflow.length) throw Error('Text exceeds the template space. Shorten the text and preview again.')
    const pages = page.locator('.sheet, .mailer')
    const previews: string[] = []
    for (let i=0;i<await pages.count();i++) previews.push((await pages.nth(i).screenshot({type:'jpeg',quality:58})).toString('base64'))
    const file = size.pdf ? await page.pdf({preferCSSPageSize:true,printBackground:true}) : await pages.first().screenshot({type:'png'})
    return {previews,file,mime:size.pdf?'application/pdf':'image/png',previewMime:'image/jpeg',extension:size.pdf?'pdf':'png',width:size.width,height:size.height,templateVersion:'halcyon-v1'}
  } finally { await browser?.close(); busy=false }
}
