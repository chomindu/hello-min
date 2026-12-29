// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import { renderApp } from './render.tsx'

test('단계가 순서대로 나오고 셔틀과 되돌아올 수 없는 구간을 글로 표시한다', async () => {
  const { user } = renderApp('/gates')
  await user.type(await screen.findByLabelText(/탑승구 번호/), '５')
  const list = await screen.findByRole('list', { name: '제1터미널 가는 방법' })
  expect(within(list).getAllByRole('listitem').map(i => i.textContent)).toEqual([
    '1.출국심사 뒤 왼쪽', '2.셔틀 타기셔틀 이용되돌아올 수 없음', '3.2층으로 이동'])
  expect(screen.getByText(/북쪽 탑승동/)).toBeTruthy()
})
test('두 터미널에 같은 번호가 있으면 둘 다 보여준다', async () => {
  renderApp('/gates?q=12')
  expect(await screen.findByRole('heading', { name: /제1터미널/ })).toBeTruthy()
  expect(screen.getByRole('heading', { name: /제2터미널/ })).toBeTruthy()
})
test('없는 번호는 위치를 지어내지 않고 공식 운항 조회만 보여준다', async () => {
  renderApp('/gates?q=99')
  expect(await screen.findByText('확인되지 않은 탑승구입니다')).toBeTruthy()
  expect(screen.queryByRole('list', { name: /가는 방법/ })).toBeNull()
  expect(screen.getByRole('link', { name: /공식 운항 조회/ })).toBeTruthy()
})
test('항상 바뀔 수 있다는 안내가 있다', async () => {
  renderApp('/gates?q=5')
  expect(await screen.findByText('탑승구는 바뀔 수 있으니 공항 안내 화면을 확인하세요')).toBeTruthy()
})
