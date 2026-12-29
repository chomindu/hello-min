import { phraseSet } from '@guide/core/phrases'
import { Heading, LinkTo, Notice, Txt } from '../components/kit.tsx'
import { Page } from '../components/Page.tsx'
import { LangPicker, PhraseCard, ReplyButton, usePhraseLangs } from '../components/PhraseCard.tsx'
import { usePlatform } from '../platform.tsx'
import { useContent, useOptionalSelection, useViewCountry } from '../state/selection.tsx'

export function Dialogue() {
  const id = usePlatform().useRoute().params.id
  const content = useContent()
  const langs = usePhraseLangs()
  const view = useViewCountry()
  const country = useOptionalSelection()?.country ?? view
  const d = content.dialogues.find(x => x.id === id)
  if (!d) return <Page title="없는 대화입니다"><LinkTo to="/phrases">회화 전체 보기</LinkTo></Page>
  const sets = (keys: string[]) => keys.map(k => phraseSet(content, k, langs, country.currency)).filter(set => set.length)
  const [ask, replies, follow] = [sets(d.ask), sets(d.replies), sets(d.follow)]
  return (
    <Page title={d.title}>
      <LangPicker />
      <Heading level={2}>묻기</Heading>
      {ask.length ? ask.map(set => <PhraseCard key={set[0].id} set={set} />) : <Notice>문장 준비 중</Notice>}
      <Heading level={2}>상대가 고를 대답</Heading>
      <Txt>화면을 보여주고 상대에게 대답을 눌러 달라고 하세요. 누르면 한국어 뜻이 크게 보입니다.</Txt>
      {replies.map(set => <ReplyButton key={set[0].id} set={set} />)}
      <Heading level={2}>이어서 할 말</Heading>
      {follow.map(set => <PhraseCard key={set[0].id} set={set} />)}
      <LinkTo to="/phrases">회화 전체 보기</LinkTo>
    </Page>
  )
}
