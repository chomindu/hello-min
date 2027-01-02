import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { label } from '@guide/core/languages'
import { useLanguage } from '../language.tsx'
import { recommend } from '@guide/core/dashboard'
import { localDate, localTime } from '@guide/core/time'
import { exampleWeather, weatherCities, type CityId, type WeatherReport } from '@guide/core/weather'
import { Btn, Card, Choices, Heading, Notice, s, Tag, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { useContent, useGuideState, useNow } from '../state/selection.tsx'
import { color, space, TOUCH } from '../theme.tsx'

const periods = [{ id: 'hourly', label: '앞으로 6시간' }, { id: 'daily', label: '3일 예보' }]
const days = ['오늘', '내일', '모레']
const peakRain = (report: WeatherReport) => Math.max(...report.hourly.map(h => h.rainChance))

export function Weather() {
  const now = useNow()
  const lang = useLanguage()
  const t = (key: string) => label(lang, key) ?? key
  const { airports } = useContent()
  const { trip, saved } = useGuideState()
  const [picked, setPicked] = useState<CityId | null>(null)
  const [preview, setPreview] = useState(false)
  const [compare, setCompare] = useState(false)
  const journey = trip && recommend(trip, airports, now)
  const leg = journey && journey.stage !== 'finished' ? trip?.[journey.key] : undefined
  const cities = weatherCities.flatMap(city => {
    const airport = airports.find(a => a.id === city.id)
    return airport ? [{ ...city, airport }] : []
  })
  const destination = cities.find(c => c.id === leg?.to.airport)
  const origin = cities.find(c => c.id === leg?.from.airport)
  const city = cities.find(c => c.id === picked) ?? destination ??
    cities.find(c => c.id === saved?.airportId) ?? cities[0]
  if (!city) return <Page title="여행지 날씨"><Notice>도시 목록을 불러올 수 없습니다.</Notice></Page>
  const zone = city.airport.timeZone
  const today = localDate(now, zone)
  const atDestination = city.id === destination?.id
  const from = atDestination && origin && preview
    ? { name: t(origin.label), temperature: exampleWeather(origin.id, now, origin.airport.timeZone).current.temperature }
    : undefined
  return <Page title="여행지 날씨">
    <Card>
      <Choices<CityId> label="도시 선택" options={cities} value={city.id} onChange={setPicked} />
      <Txt size={14} tone={color.muted}>도시를 바꿔도 저장한 공항과 일정은 그대로입니다.</Txt>
    </Card>
    <Card style={st.city}>
      {atDestination ? <Tag bg={color.sign}>{journey?.key === 'inbound' ? '오는 편 도착지' : '가는 편 도착지'}</Tag> : null}
      <Heading level={2} tone={color.paper}>{t(city.label) + ' · ' + (lang === 'ko' ? city.airport.nameKo : city.id)}</Heading>
      <Txt tone={color.paper}>{t('현지 시각') + ' ' + today + ' ' + localTime(now, zone)}</Txt>
      {city.id === 'HKG' ? <Txt tone={color.paper}>{t('한국 시각') + ' ' + localDate(now, 'Asia/Seoul') + ' ' + localTime(now, 'Asia/Seoul')}</Txt> : null}
      {atDestination && leg?.arrivalDate ? <Txt tone={color.paper}>{t('도착 예정') + ' ' + leg.arrivalDate + ' ' + (leg.arrivalTime ?? '')}</Txt> : null}
      <Txt tone={color.paper} size={14}>도시 기준으로 공항 주변과 날씨가 다를 수 있습니다.</Txt>
    </Card>
    {preview ? <>
      <Notice role="status">예시 화면입니다. 실제 날씨가 아닙니다.</Notice>
      <View style={s.wrap}>
        <Btn expanded={compare} onPress={() => setCompare(!compare)}>도시별 비교 · 예시</Btn>
        <Btn onPress={() => { setPreview(false); setCompare(false) }}>예시 닫기</Btn>
      </View>
      {compare ? <Card>
        <Txt bold>기온 · 6시간 내 최고 강수 확률</Txt>
        {cities.map(c => {
          const report = exampleWeather(c.id, now, c.airport.timeZone)
          return <Pressable key={c.id} role="button"
            accessibilityState={{ selected: c.id === city.id }} style={[st.row, st.compare, c.id === city.id && st.selected]}
            onPress={() => { setPicked(c.id); setCompare(false) }}>
            <Txt bold>{(c.id === city.id ? '✓ ' : '') + t(c.label)}</Txt>
            <Txt>{t(report.current.sky) + ' · ' + report.current.temperature + '°C'}</Txt>
            <Txt bold tone={color.link}>{peakRain(report) + '%'}</Txt>
          </Pressable>
        })}
      </Card> : null}
      <Forecast report={exampleWeather(city.id, now, zone)} today={today} from={from}
        arrivalDate={atDestination ? leg?.arrivalDate : undefined} />
    </> : <Card>
      <Heading level={2}>실시간 날씨는 준비 중입니다</Heading>
      <Txt>현재 기온과 시간별 강수 확률, 3일 예보를 가상 자료로 미리 볼 수 있습니다.</Txt>
      <Btn kind="main" onPress={() => setPreview(true)}>예시 날씨 보기</Btn>
    </Card>}
  </Page>
}

function Forecast({ report, from, today, arrivalDate }: {
  report: WeatherReport; from?: { name: string; temperature: number }; today: string; arrivalDate?: string
}) {
  const [period, setPeriod] = useState('hourly')
  const lang = useLanguage()
  const t = (key: string) => label(lang, key) ?? key
  const { current, hourly, daily } = report
  const diff = from ? current.temperature - from.temperature : 0
  const peak = peakRain(report)
  return <>
    <Card>
      <Tag>현재 날씨 · 예시</Tag>
      <View style={[s.wrap, st.center]}>
        <Txt bold size={36}>{current.temperature + '°C'}</Txt>
        <View>
          <Txt bold size={19}>{current.sky}</Txt>
          <Txt>{t('체감') + ' ' + current.feelsLike + '°C'}</Txt>
        </View>
      </View>
      <Txt>{t('습도') + ' ' + current.humidity + '%  ·  ' + t('바람') + ' ' + current.wind + ' m/s'}</Txt>
      {from ? <Txt bold>{lang !== 'ko' ? from.name + ' → ' + (diff > 0 ? '+' : '') + diff + '°C' :
        diff === 0 ? '출발지 ' + from.name + '과 기온이 같습니다.' :
        '출발지 ' + from.name + '보다 ' + Math.abs(diff) + '°C ' + (diff > 0 ? '높아요.' : '낮아요.')}</Txt> : null}
      <View style={st.tip}>
        <Txt bold tone={color.link}>{t('6시간 내 강수 확률 최고') + ' ' + peak + '%'}</Txt>
        <Txt>{peak >= 60 ? '접이식 우산을 꺼내기 쉬운 곳에 두세요.' :
          current.feelsLike < 15 ? '바깥에서 차를 기다릴 때 입을 겉옷을 챙기세요.' : '실내외 온도 차에 대비해 얇은 겉옷을 챙기세요.'}</Txt>
      </View>
    </Card>
    <Card>
      <Heading level={2}>현지 예보 · 예시</Heading>
      <Choices label="예보 기간" options={periods} value={period} onChange={setPeriod} />
      <Txt tone={color.muted} size={14}>{period === 'hourly' ? '현지 시각 · 기온 · 강수 확률' : '현지 날짜 · 최저 / 최고 · 강수 확률'}</Txt>
      {period === 'hourly' ? hourly.map(h => <View key={h.date + h.time} style={st.row}>
        <Txt bold>{(h.date !== today ? t('내일') + ' ' : '') + h.time}</Txt>
        <Txt>{h.temperature + '°C'}</Txt>
        <Txt bold tone={color.link}>{h.rainChance + '%'}</Txt>
      </View>) : daily.map((d, i) => <View key={d.date} style={st.row}>
        <View>
          <Txt bold>{t(days[i]) + ' ' + d.date.slice(5)}</Txt>
          <Txt size={14}>{d.sky}</Txt>
          {arrivalDate === d.date ? <Tag bg={color.sign}>도착 예정일</Tag> : null}
        </View>
        <Txt>{d.low + '° / ' + d.high + '°C'}</Txt>
        <Txt bold tone={color.link}>{d.rainChance + '%'}</Txt>
      </View>)}
    </Card>
  </>
}

const st = StyleSheet.create({
  city: { backgroundColor: color.board },
  compare: { minHeight: TOUCH, paddingHorizontal: space.s },
  selected: { backgroundColor: color.floor },
  center: { alignItems: 'center', gap: space.l },
  tip: { backgroundColor: color.floor, borderRadius: 6, padding: space.m, gap: space.xs },
  row: { ...s.wrap, alignItems: 'center', justifyContent: 'space-between', paddingVertical: space.s,
    borderTopWidth: 1, borderColor: color.line },
})
