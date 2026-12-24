import { NextResponse } from 'next/server'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { hasDashboardSession } from '@/lib/dashboard-auth'
import { propertyPath, propertyRequest } from '@/lib/dashboard-properties'
import { marketingDocument, printMarketingDocument, validateDraft } from '@/lib/marketing-document'
import { renderMarketingDocument } from '@/lib/marketing-renderer'
export const runtime = 'nodejs'
export const maxDuration = 60
const headers = {'Cache-Control':'private, no-store'}
export async function POST(request: Request, {params}: {params:Promise<{id:string}>}) {
  if (!await hasDashboardSession()) return NextResponse.json({error:'Unauthorized'},{status:401,headers})
  if (request.headers.get('origin') !== new URL(request.url).origin) return NextResponse.json({error:'Invalid origin'},{status:403,headers})
  try {
    const body = await request.text()
    if (body.length > 12000) return NextResponse.json({error:'Draft is too large.'},{status:413,headers})
    const parsed = JSON.parse(body)
    const output = parsed.output === 'download' ? 'download' : 'preview'
    delete parsed.output
    const draft = validateDraft(parsed)
    const {id} = await params
    if (!(await propertyRequest<{id:string}[]>(`${propertyPath(id)}&select=id`)).length) return NextResponse.json({error:'Property not found.'},{status:404,headers})
    const available = await propertyRequest<{id:string;storage_path:string}[]>(`property_photos?property_id=eq.${id}&select=id,storage_path`)
    const photos: string[] = []
    for (const photoId of draft.photoIds) {
      const photo = available.find(p=>p.id===photoId)
      if (!photo) throw Error('A selected photo no longer belongs to this property.')
      const objectPath = photo.storage_path.split('/').map(encodeURIComponent).join('/')
      const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/authenticated/property-photos/${objectPath}`,{headers:{apikey:process.env.SUPABASE_SECRET_KEY!,Authorization:`Bearer ${process.env.SUPABASE_SECRET_KEY}`},cache:'no-store',signal:AbortSignal.timeout(15000)})
      const mime = response.headers.get('content-type')?.split(';')[0]
      if (!response.ok || !['image/png','image/jpeg','image/webp'].includes(mime || '')) throw Error('A selected photo could not be loaded.')
      const bytes = Buffer.from(await response.arrayBuffer())
      if (bytes.length > 10485760) throw Error('A selected photo is too large.')
      photos.push(`data:${mime};base64,${bytes.toString('base64')}`)
    }
    const asset = async (file:string,mime:string) => `data:${mime};base64,${(await readFile(path.join(process.cwd(),'public',file))).toString('base64')}`
    const logo = await asset('er-logo.png','image/png')
    const headshot = await asset('images/halcyonheadshots/ginger.jpg','image/jpeg')
    const fonts = {serif:await asset('marketing-templates/assets/fonts/PlayfairDisplay_400Regular.ttf','font/ttf'),sans:await asset('marketing-templates/assets/fonts/Lato_400Regular.ttf','font/ttf')}
    let html=marketingDocument(draft,photos,logo,fonts)
    if(draft.template==='trifold'||draft.template==='open-house-mailer'){
      const filename=draft.template==='trifold'?'04-property-trifold':'05-open-house-mailer'
      const templateHtml=await readFile(path.join(process.cwd(),'public','marketing-templates','print',`${filename}.html`),'utf8')
      const templateCss=await readFile(path.join(process.cwd(),'public','marketing-templates','print',draft.template==='trifold'?'trifold.css':'open-house-mailer.css'),'utf8')
      const brandCss=await readFile(path.join(process.cwd(),'public','marketing-templates','brand.css'),'utf8')
      html=printMarketingDocument(draft,templateHtml,`${brandCss}\n${templateCss}`,photos,logo,headshot)
    }
    const result = await renderMarketingDocument(html,draft)
    if (output === 'download') return new NextResponse(result.file,{headers:{...headers,'Content-Type':result.mime,'Content-Disposition':`attachment; filename="halcyon-${draft.template}.${result.extension}"`}})
    return NextResponse.json({previews:result.previews,previewMime:result.previewMime,width:result.width,height:result.height,extension:result.extension},{headers})
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to render this draft.'
    const safe = /^(Choose|Check|This template|Enter|Confirm|Text exceeds|A selected|An export|PDF\/PNG|The export)/.test(message)
    return NextResponse.json({error:safe?message:'Unable to render this draft. Check the photos and local browser installation.'},{status:400,headers})
  }
}
