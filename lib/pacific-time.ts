const pacificDateTime = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

function partsAt(timestamp: number) {
  return Object.fromEntries(
    pacificDateTime.formatToParts(new Date(timestamp))
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, Number(part.value)]),
  ) as Record<'year' | 'month' | 'day' | 'hour' | 'minute' | 'second', number>
}

export function pacificLocalDateTimeToIso(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value)
  if (!match) throw new Error('Enter a valid date and time.')

  const [, yearText, monthText, dayText, hourText, minuteText] = match
  const [year, month, day, hour, minute] = [yearText, monthText, dayText, hourText, minuteText].map(Number)
  if (year < 2000 || year > 2100) throw new Error('Enter a date between 2000 and 2100.')
  const desiredUtc = Date.UTC(year, month - 1, day, hour, minute)
  const checkDate = new Date(desiredUtc)
  if (
    checkDate.getUTCFullYear() !== year || checkDate.getUTCMonth() + 1 !== month ||
    checkDate.getUTCDate() !== day || hour > 23 || minute > 59
  ) throw new Error('Enter a valid date and time.')

  let candidate = desiredUtc
  for (let iteration = 0; iteration < 4; iteration++) {
    const parts = partsAt(candidate)
    const renderedAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
    const adjustment = desiredUtc - renderedAsUtc
    if (adjustment === 0) break
    candidate += adjustment
  }

  const resolved = partsAt(candidate)
  if (
    resolved.year !== year || resolved.month !== month || resolved.day !== day ||
    resolved.hour !== hour || resolved.minute !== minute
  ) throw new Error('That local time does not exist due to the daylight-saving time change. Choose another time.')

  return new Date(candidate).toISOString()
}

export function formatPacificDateTime(value: string) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}
