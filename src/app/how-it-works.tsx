import { router } from 'expo-router';
import { StoryIntro } from '../components/StoryIntro';

/** "How Rotawise works", opened from Settings. */
export default function HowItWorksScreen() {
  return <StoryIntro showWelcome={false} finish="tap" onFinish={() => router.back()} onClose={() => router.back()} />;
}
