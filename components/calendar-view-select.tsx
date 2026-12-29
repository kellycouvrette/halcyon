'use client'

import { useRouter } from 'next/navigation'

type CalendarView = 'month' | 'week' | 'three-day' | 'agenda'

export function CalendarViewSelect({ view, date, calendar, business }: { view: CalendarView; date: string; calendar: string; business: boolean }) {
  const router = useRouter()
  function changeView(next: string) {
    const params = new URLSearchParams({ view: next, date, calendar })
    if (business) params.set('business', '1')
    router.push(`/dashboard/calendar?${params.toString()}`)
  }

  return <select aria-label="Calendar view" value={view} onChange={event => changeView(event.target.value)}>
    <option value="month">Month</option>
    <option value="week">Week</option>
    <option value="three-day">3 days</option>
    <option value="agenda">Agenda</option>
  </select>
}
