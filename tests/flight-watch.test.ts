import { changes, minutesUntil, lastTrain } from '../packages/core/src/flight-watch.ts'
const row = { flight:'KE123', scheduled:'23:50', city:'도쿄', gate:'12', status:'정상' }
const old = {checkedAt:'2027-01-01T00:00:00Z',rows:[row]}
const next = {checkedAt:'2027-01-01T00:02:00Z',rows:[{...row,gate:'30',status:'지연'}]}
it('같은 편의 탑승구와 상태 변경만 비교한다', () => {
  expect(changes(old,next)).toEqual(['운항 상태 정상 → 지연','탑승구 12 → 30'])
  for (const other of [{city:'홍콩'},{scheduled:'23:55'},{flight:'KE222'},{operatingFlight:'KA345'}]) {
    expect(changes(old,{...next,rows:[{...next.rows[0],...other}]})).toEqual([])
  }
  expect(changes({...old,rows:[row,row]},next)).toEqual([])
  expect(changes(next,old)).toEqual([])
})
it('자정 이후 남은 시간과 막차 경계를 구분한다', () => {
  expect(minutesUntil('2027-01-02 00:15','2027-01-01','23:55')).toBe(20)
  expect(lastTrain('23:50','23:40')).toBe('late')
  expect(lastTrain('23:50','00:20')).toBe('tight')
  expect(lastTrain('22:50','23:55')).toBe('check')
  expect(lastTrain('22:50','운행일별 상이')).toBeNull()
})
