import { z } from 'zod'

const choice = z.strictObject({
  route: z.string(), service: z.string(), stop: z.string(), date: z.iso.date(),
})
export const savedTransit = z.strictObject({ primary: choice.optional(), backup: choice.optional() })
export type SavedTransit = z.infer<typeof savedTransit>
export type Slot = keyof SavedTransit
export type Choice = Omit<z.infer<typeof choice>, 'date'>
