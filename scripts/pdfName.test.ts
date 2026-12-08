// Rodar com: npx tsx scripts/pdfName.test.ts
import assert from 'node:assert/strict';
import { pdfFileName } from '../src/lib/pdfName';
const d = new Date(2026, 11, 8);
assert.equal(pdfFileName('Proposta', 'Rafael Silva', d), 'LVC - Proposta - Rafael Silva - 08-12.pdf');
assert.equal(pdfFileName('Orcamento', 'João Ávila', d), 'LVC - Orcamento - Joao Avila - 08-12.pdf');
assert.equal(pdfFileName('Lista de Materiais', '', d), 'LVC - Lista de Materiais - 08-12.pdf');
assert.equal(pdfFileName('Quadro QDC', 'Cliente Avulso', d), 'LVC - Quadro QDC - 08-12.pdf');
assert.equal(pdfFileName('Proposta', 'Ana/Bia: "Obra"', d), 'LVC - Proposta - Ana Bia Obra - 08-12.pdf');
console.log('pdfName: todos os testes passaram');
