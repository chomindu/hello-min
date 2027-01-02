import { localDate, localTime } from './time.ts'

export const weatherCities = [
  { id: 'ICN', label: '인천' }, { id: 'GMP', label: '서울' }, { id: 'PUS', label: '부산' },
  { id: 'HND', label: '도쿄' }, { id: 'NRT', label: '나리타' }, { id: 'KIX', label: '오사카' },
  { id: 'FUK', label: '후쿠오카' }, { id: 'HKG', label: '홍콩' },
] as const

export type CityId = typeof weatherCities[number]['id']
export type WeatherReport = {
  current: { temperature: number; feelsLike: number; sky: string; wind: number; humidity: number }
  hourly: { date: string; time: string; temperature: number; rainChance: number }[]
  daily: { date: string; low: number; high: number; sky: string; rainChance: number }[]
}

// 화면 미리보기 전용 가상 자료. 관측값이나 예보로 저장하지 않는다.
const scenarios: Record<CityId, [number, string, number, number, number]> = {
  // 기온, 하늘 상태, 체감 기온, 풍속(m/s), 습도(%)
  ICN: [10, '맑음', 8, 4, 42], GMP: [12, '맑음', 11, 2, 45],
  PUS: [16, '구름 조금', 15, 3, 54], HND: [18, '흐림', 17, 2, 68],
  NRT: [15, '비', 13, 4, 86], KIX: [19, '맑음', 20, 1, 48],
  FUK: [17, '흐림', 16, 3, 72], HKG: [26, '소나기', 29, 2, 84],
}

export function exampleWeather(id: CityId, now: Date, zone: string): WeatherReport {
  const [temperature, sky, feelsLike, wind, humidity] = scenarios[id]
  const wet = humidity >= 65
  const chances = wet ? [70, 80, 60, 40, 30, 20] : [10, 10, 20, 20, 10, 0]
  const hourly = chances.map((rainChance, i) => {
    const at = new Date(now.getTime() + (i + 1) * 3600000)
    at.setUTCMinutes(0, 0, 0)
    return { date: localDate(at, zone), time: localTime(at, zone), temperature: temperature - Math.floor(i / 2), rainChance }
  })
  const daily = [sky, '구름 많음', '맑음'].map((condition, i) => ({
    date: localDate(new Date(now.getTime() + i * 86400000), zone),
    low: temperature - 4 + i, high: temperature + 3 + i, sky: condition,
    rainChance: [Math.max(...chances), 30, 10][i],
  }))
  return { current: { temperature, sky, feelsLike, wind, humidity }, hourly, daily }
}
