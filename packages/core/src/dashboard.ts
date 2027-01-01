import type { Airport } from './schema.ts'
import type { Board } from './flights.ts'
import { localDate, localTime } from './time.ts'
import { deadlines, type Leg, type Trip } from './trip.ts'

export type RecentFlight = { leg: Leg; departure: boolean; board: Board }
export type Stage = 'prepare' | 'departure' | 'arrival' | 'city' | 'return' | 'home' | 'finished'

// Dates belong to their respective airports. A suggested guide never confirms boarding or arrival.
export function recommend(trip: Trip, airports: Airport[], now: Date) {
  function timing(leg: Leg) {
    const from = airports.find(a => a.id === leg.from.airport)
    const to = airports.find(a => a.id === leg.to.airport)
    const date = from && localDate(now, from.timeZone)
    const arrivalDay = to && localDate(now, to.timeZone)
    const times = from && deadlines(leg, now, from.timeZone)
    const left = times ? times.flight - times.current : null
    const started = !!(leg.date && date && date >= leg.date) || !!(times &&
      Math.floor(times.current / 1440) >= Math.floor(Math.min(times.flight, times.checkin ?? Infinity, times.gate ?? Infinity) / 1440))
    const past = !!(leg.arrivalDate && arrivalDay && arrivalDay > leg.arrivalDate)
    const departed = left !== null ? left <= 0 : !!(leg.date && date && date > leg.date)
    const arriving = !!(to && leg.arrivalDate && leg.arrivalTime &&
      leg.arrivalDate + leg.arrivalTime > (arrivalDay ?? "") + localTime(now, to.timeZone))
    return { started, past, departed, left, times, arriving }
  }
  const out = timing(trip.outbound), back = timing(trip.inbound)
  const inbound = back.past || back.departed || (back.started && !out.arriving && (out.departed || !out.started || out.left === null))
  const stage: Stage = inbound ? back.past ? 'finished' : back.departed ? 'home' : 'return'
    : out.past ? 'city' : out.departed ? 'arrival' : out.started ? 'departure' : 'prepare'
  return { stage, key: inbound ? 'inbound' as const : 'outbound' as const, ...(inbound ? back : out) }
}

export function matchingFlight(leg: Leg, departure: boolean, airport: string, date: string, board: Board) {
  const point = departure ? leg.from : leg.to
  const time = departure ? leg.time : leg.arrivalTime
  const row = board.rows[0]
  return board.rows.length === 1 && point.airport === airport && date === (departure ? leg.date : leg.arrivalDate) &&
    row.flight === leg.flightNo && !!time && (row.scheduled === time || row.scheduled === date + ' ' + time)
}
