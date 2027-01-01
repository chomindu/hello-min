export const stages = [
  ['prepare', '출발 준비'], ['departure', '한국 출국'], ['arrival', '여행지 입국'],
  ['city', '시내 이동'], ['return', '귀국편 탑승'], ['home', '한국 도착'],
] as const

export const stagePath = (id: string) => '/use?stage=' + id
export const findStage = (id?: string) => stages.find(([key]) => key === id)
