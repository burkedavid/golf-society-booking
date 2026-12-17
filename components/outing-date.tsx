const format = (date: Date, options: Intl.DateTimeFormatOptions) =>
  date.toLocaleDateString('en-GB', { ...options, timeZone: 'Europe/London' })

export function OutingDate({ date }: { date: Date | string }) {
  const day = new Date(date)
  const fullDate = format(day, { dateStyle: 'full' })
  return (
    <time className="outing-date" dateTime={day.toISOString()} aria-label={fullDate} title={fullDate}>
      <b>{format(day, { day: '2-digit' })}</b>
      {format(day, { month: 'short' })}
    </time>
  )
}
