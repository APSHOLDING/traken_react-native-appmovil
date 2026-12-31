import React from 'react';
import { Pressable as RNPressable } from 'react-native';

type Props = React.ComponentProps<typeof RNPressable>;

/**
 * El Pressable de toda la app: se anuncia como botón al lector de pantalla y se atenúa al tocarlo.
 * Quien ya pasa `style` como función decide su propio efecto.
 */
export default function Pressable({ style, ...props }: Props) {
  return (
    <RNPressable
      accessibilityRole={props.onPress && !props.role ? 'button' : undefined}
      style={typeof style === 'function' ? style : ({ pressed }) => [style, pressed && { opacity: 0.7 }]}
      {...props}
    />
  );
}
