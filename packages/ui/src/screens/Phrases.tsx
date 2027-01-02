import { useState } from 'react'
import { View } from 'react-native'
import { normalize } from '@guide/core/text'
import { keyOf, orderedDialogues, phraseSet, phraseSets } from '@guide/core/phrases'
import { SITUATIONS } from '@guide/core/schema'
import type { SituationId } from '@guide/core/schema'
import { Btn, Card, Choices, Field, Fold, Heading, LinkTo, s, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { LangPicker, PhraseCard, ReplyButton, usePhraseLangs } from '../components/PhraseCard.tsx'
import { usePlatform } from '../platform.tsx'
import { useContent } from '../state/selection.tsx'
import { useStoredList } from '../state/stored.ts'

export function Phrases() {
  const { params } = usePlatform().useRoute()
  return params.mode === 'english' ? <AirportEnglish /> : <PhraseList />
}

function AirportEnglish() {
  const { phrases } = useContent()
  const [situation, setSituation] = useState('all')
  const [query, setQuery] = useState('')
  const spoken = phrases.filter(p => p.lang === 'en' && p.kind === 'say' && (p.reviewed || !p.sensitive))
  const groups = SITUATIONS.filter(s => spoken.some(p => p.situation === s.id))
  const needle = normalize(query)
  const matches = spoken.filter(p => (situation === 'all' || situation === p.situation) &&
    [p.ko, p.local, p.reading].some(t => normalize(t).includes(needle)))
  return <Page title="상황별 공항 영어">
    <Card>
      <Field label="한국어 또는 영어로 검색" value={query} onChange={setQuery} />
      {query ? <Btn onPress={() => setQuery('')}>검색 초기화</Btn> : null}
      <Choices label="상황별 단어와 문장" options={[{ id: 'all', label: '전체' }, ...groups]} value={situation} onChange={setSituation} />
    </Card>
    {matches.length === 0 ? <Txt role="status">검색 결과가 없습니다.</Txt> : null}
    {groups.map(group => {
      const rows = matches.filter(p => p.situation === group.id)
      if (!rows.length) return null
      const visible = situation === 'all' && !needle ? rows.slice(0, 1) : rows
      return <View key={group.id} style={s.gapM}>
        <Heading level={2}>{group.label}</Heading>
        {visible.map(p => <PhraseCard key={p.id} set={[p]} />)}
        {visible.length < rows.length ? <Fold title={group.label + ' +' + (rows.length - 1)}>
          {rows.slice(1).map(p => <PhraseCard key={p.id} set={[p]} />)}
        </Fold> : null}
      </View>
    })}
    <LinkTo to="/phrases">공항 회화</LinkTo>
  </Page>
}

function PhraseList() {
  const content = useContent()
  const langs = usePhraseLangs()
  const { situation, focus } = usePlatform().useRoute().params
  const wanted = SITUATIONS.find(x => x.id === situation && x.id !== 'emergency')
  const online = usePlatform().useOnline()
  const [favorites] = useStoredList('airport-guide:favorites')
  const starred = favorites.map(id => phraseSet(content, keyOf(id), langs)).filter(set => set.length)
  const urgent = phraseSets(content, 'emergency', 'say', langs)
  return (
    <Page root title="회화">
      <LinkTo to="/phrases?mode=english">상황별 공항 영어</LinkTo>
      <LangPicker />
      {!online ? <Txt>오프라인에서도 문장을 눌러 크게 보여 줄 수 있어요.</Txt> : null}
      {wanted ? <>
        <Heading level={2}>{`추천 회화 · ${wanted.label}`}</Heading>
        <LinkTo to="/prep?topic=emergency">긴급 연락처 바로가기</LinkTo>
        <Group id={wanted.id} focus={focus} />
      </> : null}
      <Heading level={2}>응급·분실</Heading>
      {urgent.length ? <Group id="emergency" /> : <Card><Txt bold>문장 준비 중</Txt><Txt>급하면 긴급 전화를 이용하거나 가까운 직원에게 도움을 청하세요.</Txt></Card>}
      <LinkTo to="/prep?topic=emergency">긴급 연락처 보기</LinkTo>
      {!urgent.length && situation === 'emergency' ? <LinkTo to="/phrases?situation=basic">기본 도움 요청 문장 보기</LinkTo> : null}
      {starred.length ? <View testID="favorites" style={s.gapM}><Heading level={2}>즐겨찾기</Heading>{starred.map(set => <PhraseCard key={set[0].id} set={set} />)}</View> : null}
      <Heading level={2}>로비에서 바로 쓰는 대화</Heading>
      <Card><View testID="dialogues">{orderedDialogues(content.dialogues).map(d => <LinkTo key={d.id} to={`/dialogue?id=${d.id}`}>{d.title}</LinkTo>)}</View></Card>
      <Heading level={2}>상황별 단어와 문장</Heading>
      {SITUATIONS.filter(x => x.id !== 'emergency' && x !== wanted).map(x => <Card key={x.id}><Fold title={x.label}><Group id={x.id} /></Fold></Card>)}
    </Page>
  )
}

function Group({ id, focus }: { id: SituationId; focus?: string }) {
  const content = useContent()
  const langs = usePhraseLangs()
  const [signs, says, replies] = (['sign', 'say', 'reply'] as const).map(kind => phraseSets(content, id, kind, langs))
  const index = says.findIndex(set => keyOf(set[0].id) === focus)
  if (index > 0) says.unshift(...says.splice(index, 1))
  return (
    <View style={s.gapM}>
      {says.length ? <><Heading level={3}>말할 문장</Heading>{says.map(set => <PhraseCard key={set[0].id} set={set} />)}</> : null}
      {signs.length ? <><Heading level={3}>표지판 단어</Heading>{signs.map(set => <PhraseCard key={set[0].id} set={set} />)}</> : null}
      {replies.length ? <><Heading level={3}>들을 수 있는 대답</Heading>{replies.map(set => <ReplyButton key={set[0].id} set={set} />)}</> : null}
      {!says.length && id !== 'basic' ? <>
        <Txt>이 상황에서 말할 문장을 검수 중입니다.</Txt>
        <LinkTo to="/phrases?situation=basic">기본 도움 요청 문장 보기</LinkTo>
      </> : null}
      {id === 'basic' && !says.length ? <Txt>문장 준비 중</Txt> : null}
    </View>
  )
}
