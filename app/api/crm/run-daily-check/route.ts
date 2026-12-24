import { NextResponse } from 'next/server'
import { runCrmDailyCheck } from '@/lib/crm-daily-check'
import { createDraftsForPendingReminders } from '@/lib/email-campaign-templates'
export const runtime='nodejs'
export async function POST(request:Request){const expected=process.env.CRON_SECRET;const supplied=request.headers.get('authorization')?.replace(/^Bearer\s+/i,'');if(!expected||supplied!==expected)return NextResponse.json({error:'Unauthorized'},{status:401});const pacificHour=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',hour:'numeric',hour12:false}).format(new Date());if(pacificHour!=='3'&&request.headers.get('x-run-manually')!=='true')return NextResponse.json({skipped:true,reason:'Outside the 3 AM Pacific execution window.'});try{const result=await runCrmDailyCheck();await createDraftsForPendingReminders();return NextResponse.json(result)}catch{return NextResponse.json({error:'Daily CRM check failed.'},{status:500})}}
