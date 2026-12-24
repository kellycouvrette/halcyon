import { chromium } from 'playwright'
import { documentSize, type MarketingDraft } from './marketing-document'
let busy = false
export async function renderMarketingDocument(html: string, draft: MarketingDraft) {
  if (busy) throw Error('An export is already rendering. Please try again shortly.')
  busy = true
  let browser
  try {
    if (process.env.VERCEL && !process.env.PLAYWRIGHT_EXECUTABLE_PATH) throw Error('PDF/PNG rendering is not configured on this deployment. Local export is available.')
    browser = await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? {executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH} : process.platform === 'win32' ? {channel:'msedge'} : {})})
    const size = documentSize(draft)
    const page = await browser.newPage({viewport:{width:size.width,height:size.height},deviceScaleFactor:1,javaScriptEnabled:false})
    await page.route('**/*', route => route.abort())
    page.setDefaultTimeout(15000)
    await page.setContent(html,{waitUntil:'load',timeout:15000})
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all(Array.from(document.images).map(i=>i.decode())) })
    const overflow = await page.evaluate(() => Array.from(document.querySelectorAll('.sheet, section, footer, .strip, h1, h2, p')).filter(el => {
      const e = el as HTMLElement
      return (!['H1','H2','P'].includes(e.tagName) && e.scrollHeight > e.clientHeight+2) || e.scrollWidth > e.clientWidth+2 || e.getBoundingClientRect().top < 0
    }).map(e=>({tag:e.tagName,cls:e.className,w:e.clientWidth,sw:e.scrollWidth,h:e.clientHeight,sh:e.scrollHeight})))
    if (overflow.length) throw Error('Text exceeds the template space. Shorten the text and preview again.')
    const pages = page.locator('.sheet')
    const previews: string[] = []
    for (let i=0;i<await pages.count();i++) previews.push((await pages.nth(i).screenshot({type:'jpeg',quality:58})).toString('base64'))
    const file = size.pdf ? await page.pdf({preferCSSPageSize:true,printBackground:true}) : await pages.first().screenshot({type:'png'})
    return {previews,file,mime:size.pdf?'application/pdf':'image/png',previewMime:'image/jpeg',extension:size.pdf?'pdf':'png',width:size.width,height:size.height,templateVersion:'halcyon-v1'}
  } finally { await browser?.close(); busy=false }
}
