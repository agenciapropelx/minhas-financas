import { diasNoMes, shiftMonth } from './months';

export interface ParcelaMensal {
  month: string;
  dia: number;
  valor: number;
  parcela: number;
}

/**
 * Acordos e carnês fora do cartão: uma parcela por mês, todas com o mesmo valor,
 * começando no mês da data informada. O dia se mantém; em meses mais curtos
 * (ex.: dia 31 em fevereiro) cai no último dia do mês.
 */
export function gerarParcelasMensais(c: { valorParcela: number; parcelas: number; primeiraData: string }): ParcelaMensal[] {
  const [y, m, d] = c.primeiraData.split('-').map(Number);
  const inicio = y + '-' + String(m).padStart(2, '0');
  return Array.from({ length: c.parcelas }, (_, i) => {
    const month = shiftMonth(inicio, i);
    return { month, dia: Math.min(d, diasNoMes(month)), valor: c.valorParcela, parcela: i + 1 };
  });
}
