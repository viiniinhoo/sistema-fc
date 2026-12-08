// Divisão do lucro de uma obra (regra decidida em 07/12/2026):
//   lucro = recebido − gastos
//   1) sai a % da empresa (caixa da LVC)
//   2) o resto é dividido pela proporção de dias de cada pessoa (todo dia vale 1)
//   3) centavos que sobram do arredondamento vão para o caixa da empresa
// Tudo em centavos inteiros para não errar na conta.

export interface SplitInput {
  received: number; // R$ recebido do cliente (ou o valor contratado, na visão "se receber tudo")
  expenses: number; // R$ gastos da obra
  companyPct: number; // 0–100
  days: Record<string, number>; // profileId → dias trabalhados
  paid?: Record<string, number>; // profileId → R$ já pago a essa pessoa
}

export interface SplitShare {
  profileId: string;
  days: number;
  share: number; // R$ que cabe à pessoa
  paid: number; // R$ já pago
  due: number; // R$ que falta pagar (nunca negativo)
  pct: number; // % da equipe (0–100) pela proporção de dias
}

export interface SplitResult {
  profit: number; // lucro (pode ser negativo)
  company: number; // caixa da LVC (% + sobras de centavos; se der prejuízo, fica com ele)
  companyPctValue: number; // só a % (sem as sobras)
  roundingLeftover: number; // sobras de centavos que foram para o caixa
  team: number; // total da equipe
  totalDays: number;
  shares: SplitShare[];
  noDays: boolean; // tem lucro mas ninguém com dia marcado: a parte da equipe fica parada
}

const toCents = (v: number) => Math.round((Number(v) || 0) * 100);
const fromCents = (c: number) => c / 100;

export function splitProfit({ received, expenses, companyPct, days, paid = {} }: SplitInput): SplitResult {
  const pct = Math.min(100, Math.max(0, Number(companyPct) || 0));
  const profitC = toCents(received) - toCents(expenses);
  const entries = Object.entries(days).filter(([, d]) => d > 0);
  const totalDays = entries.reduce((s, [, d]) => s + d, 0);

  // Sem lucro: ninguém recebe parte; o prejuízo fica com a empresa
  if (profitC <= 0) {
    return {
      profit: fromCents(profitC),
      company: fromCents(profitC),
      companyPctValue: fromCents(profitC),
      roundingLeftover: 0,
      team: 0,
      totalDays,
      noDays: false,
      shares: entries.map(([id, d]) => mkShare(id, d, 0, paid[id], totalDays)),
    };
  }

  const companyC = Math.round((profitC * pct) / 100);
  const teamC = profitC - companyC;

  if (totalDays === 0) {
    return {
      profit: fromCents(profitC),
      company: fromCents(companyC),
      companyPctValue: fromCents(companyC),
      roundingLeftover: 0,
      team: fromCents(teamC),
      totalDays: 0,
      noDays: teamC > 0,
      shares: [],
    };
  }

  let given = 0;
  const shares = entries.map(([id, d]) => {
    const c = Math.floor((teamC * d) / totalDays);
    given += c;
    return mkShare(id, d, fromCents(c), paid[id], totalDays);
  });
  const leftover = teamC - given;

  return {
    profit: fromCents(profitC),
    company: fromCents(companyC + leftover),
    companyPctValue: fromCents(companyC),
    roundingLeftover: fromCents(leftover),
    team: fromCents(given),
    totalDays,
    noDays: false,
    shares: shares.sort((a, b) => b.days - a.days),
  };
}

function mkShare(profileId: string, days: number, share: number, paidV: number | undefined, totalDays: number): SplitShare {
  const paid = Number(paidV) || 0;
  return {
    profileId,
    days,
    share,
    paid,
    due: Math.max(0, fromCents(toCents(share) - toCents(paid))),
    pct: totalDays ? (days / totalDays) * 100 : 0,
  };
}
