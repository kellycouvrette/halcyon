import { NextResponse } from 'next/server'
import { runCrmDailyCheck } from '@/lib/crm-daily-check'
import { createDraftsForPendingReminders } from '@/lib/email-campaign-templates'
import { logDatabaseFailure } from '@/lib/supabase-server'
export const runtime='nodejs'
export async function POST(request:Request){const expected=process.env.CRON_SECRET;const supplied=request.headers.get('authorization')?.replace(/^Bearer\s+/i,'');if(!expected||supplied!==expected)return NextResponse.json({error:'Unauthorized'},{status:401});let phase='reminders';try{const result=await runCrmDailyCheck();phase='email drafts';await createDraftsForPendingReminders();return NextResponse.json(result)}catch(error){logDatabaseFailure(`Daily CRM check failed during ${phase}`,error);return NextResponse.json({error:'Daily CRM check failed.'},{status:500})}}
