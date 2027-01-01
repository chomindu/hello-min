export const stages = [
  ['prepare', '출발 준비'], ['departure', '한국 출국'], ['arrival', '여행지 입국'],
  ['city', '시내 이동'], ['return', '귀국편 탑승'], ['home', '한국 도착'],
] as const

export const stagePath = (id: string) => '/use?stage=' + id
export const findStage = (id?: string) => stages.find(([key]) => key === id)

/** 여행 중 다른 안내를 보고 돌아올 때만 유지한다. 기기에 저장하지 않는다. */
export type JourneyAnswers = {
  needs?: ('first' | 'senior' | 'wheelchair' | 'family' | 'access' | 'bags' | 'night')[]
  urgent?: boolean
  pass?: 'ready' | 'needed'
  drop?: 'yes' | 'no' | 'done'
  gate?: 'known' | 'pending' | 'changed'
  purpose?: 'enter' | 'transfer' | 'unsure'
  claim?: 'waiting' | 'none' | 'done' | 'problem' | 'reported'
}
