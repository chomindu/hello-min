import type { Country, TransitCard } from './schema.ts'

/** 자료의 goodFor에 쓰는 상황. */
export const CARD_NEEDS = [
  { id: 'multi', label: '여러 번 탈 거예요' }, { id: 'short', label: '몇 번만 탈 거예요' }, { id: 'nocash', label: '현금이 없어요' },
  { id: 'phone', label: '휴대폰으로 타고 싶어요' }, { id: 'child', label: '어린이와 함께예요' },
] as const
export type CardNeed = (typeof CARD_NEEDS)[number]['id']

export const PAY_METHODS = [
  { name: '충전식 교통카드', meaning: '돈을 넣어 두고 탈 때마다 빠져나갑니다.', fit: '여러 번 타고 편의점에서도 쓰는 사람' },
  { name: '휴대폰 교통카드', meaning: '휴대폰에 교통카드를 넣어 씁니다.', fit: '지원되는 휴대폰을 가진 사람' },
  { name: '신용카드 바로 대기', meaning: '신용카드를 개찰구에 바로 댑니다.', fit: '몇 번만 타고 현금이 없는 사람' },
  { name: '정기권·패스', meaning: '정해진 기간과 구간을 마음껏 탑니다.', fit: '하루에 여러 번 타는 사람' },
  { name: '1회권', meaning: '한 번만 쓰는 표입니다.', fit: '한 번만 타는 사람' },
] as const

/** 그 나라 카드 전부를 돌려주되, 상황에 맞는 카드를 앞에 둔다. */
export function recommendCards(cards: TransitCard[], countryId: Country['id'], need: CardNeed): TransitCard[] {
  const mine = cards.filter(c => c.countryId === countryId)
  return [...mine.filter(c => c.goodFor.includes(need)), ...mine.filter(c => !c.goodFor.includes(need))]
}
