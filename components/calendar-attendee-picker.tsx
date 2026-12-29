'use client'

import { useState } from 'react'

type Option = {id:string;label:string}

export function CalendarAttendeePicker({name,options,initial=[]}:{name:string;options:Option[];initial?:string[]}) {
  const [query,setQuery]=useState('')
  const [selected,setSelected]=useState<string[]>(initial)
  const visible=options.filter(option=>option.label.toLowerCase().includes(query.trim().toLowerCase()))
  return <div className="calendar-attendee-picker">
    <input type="search" aria-label="Search attendees" placeholder="Search people" value={query} onChange={event=>setQuery(event.target.value)}/>
    {selected.map(id=><input type="hidden" name={name} value={id} key={id}/>)}
    <div className="calendar-attendee-options">{visible.length?visible.map(option=><label key={option.id}><input type="checkbox" checked={selected.includes(option.id)} onChange={event=>setSelected(current=>event.target.checked?[...current,option.id]:current.filter(id=>id!==option.id))}/> {option.label}</label>):<p>No matching people.</p>}</div>
  </div>
}
