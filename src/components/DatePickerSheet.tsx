import React from 'react';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import BottomSheet from './BottomSheet';
import Button from './Button';
import { useTheme } from '../context/ThemeContext';

type Props = {
  visible: boolean;
  mode: 'date' | 'time';
  value: Date;
  onChange: (event: DateTimePickerEvent, selected?: Date) => void;
  onClose: () => void;
};

/** Rueda de fecha/hora de iOS dentro de la hoja. En Android se usa el diálogo del sistema. */
export default function DatePickerSheet({ visible, mode, value, onChange, onClose }: Props) {
  const p = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onClose} title={mode === 'date' ? 'Elegir fecha' : 'Elegir hora'}>
      <DateTimePicker value={value} mode={mode} is24Hour display="spinner" themeVariant={p.isDark ? 'dark' : 'light'} onChange={onChange} />
      <Button title="Listo" onPress={onClose} />
    </BottomSheet>
  );
}
