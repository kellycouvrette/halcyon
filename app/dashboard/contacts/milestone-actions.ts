'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { hasDashboardSession } from '@/lib/dashboard-auth'
import { propertyRequest } from '@/lib/dashboard-properties'
async function guard(){if(!await hasDashboardSession())redirect('/dashboard')}
const uuid=(value:string)=>/^[a-f\d-]{36}$/i.test(value)
const types=['buyer_closing','seller_closing','tenant_lease_start','owner_lease_up']
export async function saveMilestone(form:FormData){await guard();const id=String(form.get('id')||''),contactId=String(form.get('contact_id')||''),propertyId=String(form.get('property_id')||'')||null,type=String(form.get('milestone_type')||''),date=String(form.get('milestone_date')||'');if(id&&!uuid(id)||!uuid(contactId)||!types.includes(type)||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)||propertyId&&!uuid(propertyId))redirect('/dashboard/contacts?error=Check+the+milestone+details.');try{await propertyRequest(id?`contact_milestones?id=eq.${id}`:'contact_milestones',{method:id?'PATCH':'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({contact_id:contactId,property_id:propertyId,milestone_type:type,milestone_date:date,source:'manual',review_request_eligible:true})})}catch(error){redirect(`/dashboard/contacts?error=${encodeURIComponent(error instanceof Error?error.message:'Could not save milestone.')}`)}revalidatePath('/dashboard/contacts');redirect('/dashboard/contacts?saved=1')}
