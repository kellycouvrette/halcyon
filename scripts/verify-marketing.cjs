/* eslint-disable @typescript-eslint/no-require-imports -- Node 20 verification harness loads the project's TypeScript through its existing compiler. */
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const assert = require('node:assert/strict')
const ts = require('typescript')
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText, filename)
const {marketingDocument,validateDraft} = require('../lib/marketing-document.ts')
const {renderMarketingDocument} = require('../lib/marketing-renderer.ts')
const asset = (file,mime) => `data:${mime};base64,${fs.readFileSync(path.join('public',file)).toString('base64')}`
async function main() {
  const output = fs.mkdtempSync(path.join(os.tmpdir(),'halcyon-render-proof-'))
  const logo=asset('er-logo.png','image/png')
  const fonts={serif:asset('marketing-templates/assets/fonts/PlayfairDisplay_400Regular.ttf','font/ttf'),sans:asset('marketing-templates/assets/fonts/Lato_400Regular.ttf','font/ttf')}
  // Deliberately labeled synthetic fixtures, not listing photographs.
  const photos=['#465f59','#79684d','#5f617b','#785b65','#525a60'].map((color,i)=>`data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900"><rect width="1200" height="900" fill="${color}"/><text x="100" y="400" fill="white" font-size="55">SYNTHETIC PHOTO ${i+1}</text></svg>`).toString('base64')}`)
  const ids=photos.map((_,i)=>`00000000-0000-4000-8000-00000000000${i}`)
  const base={template:'cover',format:'feed',headline:'123 Example Lane',location:'Example City, CA 90000',price:'$3,200 / Month',facts:'3 beds · 2 baths · 1,400 sq ft',description:'Synthetic property summary for layout verification.',eventDate:'Saturday, December 26',eventTime:'1–4 PM',contact:'',contactConfirmed:false,photoIds:[ids[0]]}
  assert.throws(()=>validateDraft({...base,photoIds:[]}))
  assert.throws(()=>validateDraft({...base,template:'collage',photoIds:[ids[0],ids[0],...ids.slice(2)]}))
  assert.throws(()=>validateDraft({...base,contact:'Unconfirmed details'}))
  assert.throws(()=>validateDraft({...base,template:'open-house',eventTime:''}))
  for (const template of ['cover','open-house','sold','rental','collage','flyer','trifold']) {
    const draft=validateDraft({...base,template,photoIds:['collage','trifold'].includes(template)?ids:[ids[0]]})
    const result=await renderMarketingDocument(marketingDocument(draft,photos,logo,fonts),draft)
    const bytes=Buffer.from(result.file,'base64')
    fs.writeFileSync(path.join(output,`${template}.${result.extension}`),bytes)
    result.previews.forEach((p,i)=>fs.writeFileSync(path.join(output,`${template}-preview-${i+1}.png`),Buffer.from(p,'base64')))
    if(result.extension==='png') {assert.equal(bytes.toString('hex',0,8),'89504e470d0a1a0a');assert.equal(bytes.readUInt32BE(16),result.width);assert.equal(bytes.readUInt32BE(20),result.height)}
    else {assert.equal(bytes.toString('ascii',0,5),'%PDF-');const pdf=bytes.toString('latin1');assert.equal((pdf.match(/\/Type \/Page\b/g)||[]).length,template==='trifold'?2:1);assert.match(pdf,template==='trifold'?/\/MediaBox \[0 0 792 612\]/:/\/MediaBox \[0 0 612 792\]/)}
    console.log(`${template}: PASS ${result.width}x${result.height}, ${result.previews.length} page(s), ${bytes.length} bytes`)
  }
  const long={...base,headline:'ExtremelyLongUnbrokenAddress'.repeat(4),description:'Long description '.repeat(35),template:'flyer'}
  for (const format of ['square','story']) {
    const draft={...base,format,price:'',facts:'',description:''}
    const result=await renderMarketingDocument(marketingDocument(draft,photos,logo,fonts),draft)
    const bytes=Buffer.from(result.file,'base64')
    assert.equal(bytes.readUInt32BE(16),1080)
    assert.equal(bytes.readUInt32BE(20),format==='story'?1920:1080)
    console.log(`${format} and missing optional facts: PASS`)
  }
  await assert.rejects(()=>renderMarketingDocument(marketingDocument(long,photos,logo,fonts),long),/Text exceeds/)
  console.log('Validation, PNG signatures/dimensions, PDF signatures/page counts/MediaBoxes, overflow rejection: PASS')
  console.log('Proof files: '+output)
}
main().catch(error=>{console.error(error.message);process.exitCode=1})
