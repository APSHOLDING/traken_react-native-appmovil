// node --experimental-strip-types scripts/probar-voucher-text.mjs
// Textos como los devuelve ML Kit (con sus errores), con pasajeros inventados.
import assert from 'node:assert/strict';
import { extraerDatosDeTexto } from '../src/utils/voucherText.ts';

const casos = [
  ['United', 'CUSTOMER SERVICE VOUCHER\nPNR: AB3D5F UA 1275 CUN - LAX\nCUSTOHER: PRUEBA/ANA MARIA\nCSV NBR: 016037 l815 O000 CPN: 1',
    { nombre: 'ANA MARIA PRUEBA', pnr: 'AB3D5F', voucher: '01603718150000' }],
  ['American', 'AMERICAN AIRLINES\nHOTEL AUTHORI ZATI ON VOUCHER\nPRUEBA/JUAN MR\nNOT VALID FOR TRAVEL\nABCDEFIAA\n0 001 0221000000 2',
    { nombre: 'JUAN PRUEBA', pnr: 'ABCDEF', voucher: '0221000000' }],
  ['American, numero de abajo mal leido', 'HOTEL AUTHORIZATION VOUCHER\n022100000 0\n0 001 0221000009 5',
    { nombre: '', pnr: '', voucher: '0221000000' }],
  ['Delta', 'HOTEL VOUCHER\nPRUEB0/ANA\nGQ5X9L /DL\nPAYMENT OF NEGOTIATED DL ROOM RATE\n1 006 0670000000 4',
    { nombre: 'ANA PRUEBO', pnr: 'GQ5X9L', voucher: '100606700000004' }],
  ['Copa', '*HOTEL VOUCHER*\nPRUEBA/LUIS\nEMD 2300070000000\nORDER ID:A1B2C3',
    { nombre: 'LUIS PRUEBA', pnr: 'A1B2C3', voucher: '2300070000000' }],
  ['Iberia', '*** BONO DE SERVICIO\nNumero/Number: 0001007000000-Y\nNombre/Name:\nVuel o/Flight:\nPRUEBASOTO ANAMRS\nIB0306/19DEC\n1CENA',
    { nombre: 'PRUEBASOTO ANAMRS', pnr: '', voucher: '0001007000000-Y' }],
  ['Viva', 'Solicitudes de Protección a Pax (IROP)\nPNRs\nPNR\nQE8QTX\nTitular y acompañantes\nApellido / Nombre\nPrueba Ana',
    { nombre: 'PRUEBA ANA', pnr: 'QE8QTX', voucher: '' }],
  ['Air France', 'AIRFRANCE\nPRUEBA SOTO Ana Maria\ne-Ticket/Billet 0570000000000 - Booking/Beservation X4U8DX',
    { nombre: 'ANA MARIA PRUEBA SOTO', pnr: 'X4U8DX', voucher: '' }],
  ['Pasaporte', 'ESTADOS UNIDOS MEXICANOS\nP<MEXPRUEBA<S0TO<<ANA<MARIA<<<<<<<<',
    { nombre: 'ANA MARIA PRUEBA SOTO', pnr: '', voucher: '' }],
  ['Sin datos', 'BOOKING REFERENCE\nDINNER / CENA\nCompañia Panameña', { nombre: '', pnr: '', voucher: '' }],
];

for (const [caso, texto, esperado] of casos) assert.deepEqual(extraerDatosDeTexto(texto), esperado, caso);
console.log(`${casos.length} casos correctos`);
