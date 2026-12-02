/**
 * List items that move like Apple's: new ones fade in, removed ones fade
 * out, and everything else glides into its new place instead of jumping.
 * (No staggered slide-in on load: that's a web-template tell.)
 */
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import type { StyleProp, ViewStyle } from 'react-native';

/** A gentle spring that settles without wobbling. */
const glide = LinearTransition.springify().damping(22).stiffness(220);

export function Item({ children, index = 0, style }: { children: React.ReactNode; index?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View
      style={style}
      entering={index >= 0 ? FadeIn.duration(160) : undefined}
      exiting={FadeOut.duration(180)}
      layout={glide}
    >
      {children}
    </Animated.View>
  );
}
