import { Platform, type ViewStyle } from 'react-native';

type Shadow = {
  /** how far the shadow drops, in points */
  y: number;
  /** the CSS blur; phones take half of it as the shadow radius, which looks the same */
  blur: number;
  /** colour and opacity together, such as the theme's shadow and shadow2 */
  color: string;
  /** a hairline ring around the box on the web, as the prototype's white borders have */
  ring?: string;
  /** Android's elevation */
  elevation?: number;
};

/**
 * One drop shadow for every platform, written as the prototype's CSS: a box shadow on the web and the shadow
 * props on phones. Keep a whole shadow in one style object, because react-native-web turns shadow props
 * spread over two styles into an empty shadow.
 */
export function shadow({ y, blur, color, ring, elevation = 0 }: Shadow): ViewStyle {
  if (Platform.OS === 'web') return { boxShadow: `${ring ? `0 0 0 0.5px ${ring}, ` : ''}0 ${y}px ${blur}px ${color}` };
  return { shadowColor: color, shadowOpacity: 1, shadowRadius: blur / 2, shadowOffset: { width: 0, height: y }, elevation };
}
