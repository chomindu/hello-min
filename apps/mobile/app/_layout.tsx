import { Slot } from 'expo-router'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { GuideRoot } from '@guide/ui/app'
import { useMobilePlatform } from '../src/platform.tsx'

export default function Layout() {
  return <SafeAreaProvider><SafeAreaView style={{ flex: 1 }}><GuideRoot platform={useMobilePlatform()}><Slot /></GuideRoot></SafeAreaView></SafeAreaProvider>
}
