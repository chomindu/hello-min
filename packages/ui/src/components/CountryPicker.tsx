import { useContent, useGuideState, useViewCountry } from '../state/selection.tsx'
import { Choices } from './kit.tsx'

export function CountryPicker({ label = '볼 나라' }: { label?: string }) {
  const { setViewCountry } = useGuideState()
  return <Choices label={label} options={useContent().countries.map(c => ({ id: c.id, label: c.name }))} value={useViewCountry().id} onChange={setViewCountry} />
}
