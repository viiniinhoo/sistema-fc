// Teste rápido do cálculo da divisão. Rodar com: npx tsx scripts/profitSplit.test.ts
import assert from 'node:assert/strict';
import { splitProfit } from '../src/lib/profitSplit';

// Exemplo do plano: lucro R$ 5.000, 20% → caixa R$ 1.000; 6 e 4 dias → R$ 2.400 / R$ 1.600
{
  const r = splitProfit({ received: 7000, expenses: 2000, companyPct: 20, days: { a: 6, b: 4 } });
  assert.equal(r.profit, 5000);
  assert.equal(r.company, 1000);
  assert.equal(r.team, 4000);
  assert.deepEqual(r.shares.map(s => [s.profileId, s.share]), [['a', 2400], ['b', 1600]]);
}

// Centavos que sobram vão para o caixa: R$ 100 de equipe dividido em 3 dias iguais
{
  const r = splitProfit({ received: 100, expenses: 0, companyPct: 0, days: { a: 1, b: 1, c: 1 } });
  assert.deepEqual(r.shares.map(s => s.share), [33.33, 33.33, 33.33]);
  assert.equal(r.roundingLeftover, 0.01);
  assert.equal(r.company, 0.01);
  assert.equal(Math.round((r.company + r.team) * 100), 10000); // nada some
}

// Pago e a pagar
{
  const r = splitProfit({ received: 1000, expenses: 0, companyPct: 20, days: { a: 1 }, paid: { a: 300 } });
  assert.equal(r.shares[0].share, 800);
  assert.equal(r.shares[0].due, 500);
}

// Prejuízo: ninguém recebe, a empresa fica com o negativo
{
  const r = splitProfit({ received: 1000, expenses: 1500, companyPct: 20, days: { a: 3 } });
  assert.equal(r.profit, -500);
  assert.equal(r.company, -500);
  assert.equal(r.shares[0].share, 0);
}

// Lucro sem nenhum dia marcado
{
  const r = splitProfit({ received: 1000, expenses: 0, companyPct: 20, days: {} });
  assert.equal(r.noDays, true);
  assert.equal(r.company, 200);
  assert.equal(r.team, 800);
}

// Valores quebrados (sem erro de ponto flutuante)
{
  const r = splitProfit({ received: 1234.56, expenses: 234.55, companyPct: 17.5, days: { a: 7, b: 2 } });
  const total = Math.round((r.company + r.shares.reduce((s, x) => s + x.share, 0)) * 100);
  assert.equal(total, Math.round(r.profit * 100));
}

console.log('profitSplit: todos os testes passaram');
