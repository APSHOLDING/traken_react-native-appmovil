import { Alert as AlertNativo, AlertButton, AlertOptions } from 'react-native';

export type Aviso = { titulo: string; mensaje?: string; botones: AlertButton[]; opciones?: AlertOptions };

let mostrar: ((a: Aviso) => void) | null = null;

/** Lo registra <AlertHost/> al montarse. */
export function registrarAlertHost(fn: (a: Aviso) => void) {
  mostrar = fn;
  return () => {
    if (mostrar === fn) mostrar = null;
  };
}

/** Misma firma que Alert de react-native, con el diseño de la app (y sí funciona en la web). */
const Alert = {
  alert(titulo: string, mensaje?: string, botones?: AlertButton[], opciones?: AlertOptions) {
    // Sin host (la app se está recuperando de un error) queda el del sistema.
    if (!mostrar) return AlertNativo.alert(titulo, mensaje, botones, opciones);
    mostrar({ titulo, mensaje, botones: botones?.length ? botones : [{ text: 'Entendido' }], opciones });
  },
};

export default Alert;
