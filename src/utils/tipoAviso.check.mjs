// node src/utils/tipoAviso.check.mjs
import assert from 'node:assert/strict';
import { tipoAviso } from './tipoAviso.ts';

const cancelar = { style: 'cancel' };
const casos = [
  ['No se pudo guardar', [], 'error'],
  ['Algunos archivos no se subieron', [], 'error'],
  ['El vuelo no coincide', [], 'error'],
  ['Sin conexión', [], 'aviso'],
  ['Guardado sin conexión', [], 'aviso'],
  ['Permiso necesario', [], 'aviso'],
  ['Pasajero agregado', [{}], 'exito'],
  ['Habitación agregada', [cancelar, {}], 'exito'],
  ['O.S. cancelada', [{}], 'exito'],
  ['Ya no es PRUEBA', [], 'exito'],
  ['Cancelar Orden de Servicio', [cancelar, { style: 'destructive' }], 'peligro'],
  ['Cerrar Orden de Servicio', [cancelar, {}], 'confirmar'],
  ['Actualización pendiente', [cancelar, {}], 'confirmar'],
  ['¿Sumar a la Hab. 12?', [cancelar, {}, {}], 'confirmar'],
  ['Acciones de la O.S.', [], 'info'],
];
for (const [titulo, botones, esperado] of casos) assert.equal(tipoAviso(titulo, botones), esperado, titulo);
console.log('ok');
