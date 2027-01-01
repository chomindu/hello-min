import { View } from 'react-native'
import { keyOf, orderedDialogues, phraseSet, phraseSets } from '@guide/core/phrases'
import { SITUATIONS } from '@guide/core/schema'
import type { SituationId } from '@guide/core/schema'
import { Card, Fold, Heading, LinkTo, s, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { LangPicker, PhraseCard, ReplyButton, usePhraseLangs } from '../components/PhraseCard.tsx'
import { usePlatform } from '../platform.tsx'
import { useContent } from '../state/selection.tsx'
import { useStoredList } from '../state/stored.ts'

export function Phrases() {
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
