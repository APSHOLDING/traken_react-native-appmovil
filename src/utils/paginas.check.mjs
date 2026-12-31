// node src/utils/paginas.check.mjs
import assert from 'node:assert/strict';
import { paginas } from './paginas.ts';

const n = (k) => Array.from({ length: k }, (_, i) => i);
assert.deepEqual(paginas([]), []);
assert.deepEqual(paginas(n(20)).map((x) => x.length), [20]);
assert.deepEqual(paginas(n(45)).map((x) => x.length), [20, 20, 5]);
assert.deepEqual(paginas(n(45)).flat(), n(45));
// 'H' abre habitación: la página se alarga hasta la siguiente en vez de partirla.
assert.deepEqual(paginas(['H', 'a', 'b', 'c', 'H', 'd'], 2, (x) => x === 'H'), [['H', 'a', 'b', 'c'], ['H', 'd']]);
console.log('ok');
