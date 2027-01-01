import { z } from 'zod'

export const board = z.object({
  checkedAt: z.iso.datetime(),
  rows: z.array(z.object({
    flight: z.string(), scheduled: z.string(), updated: z.string().optional(),
    city: z.string().optional(), airline: z.string().optional(), status: z.string().optional(),
    terminal: z.string().optional(), gate: z.string().optional(), carousel: z.string().optional(),
    operatingFlight: z.string().optional(),
  })),
})
export type Board = z.infer<typeof board>
