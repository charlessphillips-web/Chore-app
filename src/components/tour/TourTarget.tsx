import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useTourTarget } from './targets';

/** Wraps children so the tour can find them. With no `id` it renders the children untouched. */
export function TourTarget({ id, style, children }: { id?: string; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const { ref, onLayout } = useTourTarget(id);
  if (!id) return <>{children}</>;
  return (
    <View ref={ref} onLayout={onLayout} collapsable={false} style={style}>
      {children}
    </View>
  );
}
