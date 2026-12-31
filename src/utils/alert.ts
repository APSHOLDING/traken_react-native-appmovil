import { Alert as AlertNativo, AlertButton, AlertOptions } from 'react-native';

export type Aviso = { titulo: string; mensaje?: string; botones: AlertButton[]; opciones?: AlertOptions; exito?: boolean };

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
  /** Confirma que algo quedó hecho. Se cierra solo; con lector de pantalla espera a "Entendido". */
  exito(titulo: string, mensaje?: string) {
    if (!mostrar) return AlertNativo.alert(titulo, mensaje);
    mostrar({ titulo, mensaje, botones: [{ text: 'Entendido' }], exito: true });
  },
};

export default Alert;
