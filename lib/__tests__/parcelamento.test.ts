import { describe, expect, it } from 'vitest';
import { gerarParcelasMensais } from '@/lib/parcelamento';

describe('gerarParcelasMensais', () => {
  it('uma parcela por mês, virando o ano', () => {
    const p = gerarParcelasMensais({ valorParcela: 127.82, parcelas: 18, primeiraData: '2026-12-10' });
    expect(p).toHaveLength(18);
    expect(p[0]).toEqual({ month: '2026-12', dia: 10, valor: 127.82, parcela: 1 });
    expect(p[1].month).toBe('2027-01');
    expect(p[17]).toEqual({ month: '2028-05', dia: 10, valor: 127.82, parcela: 18 });
  });
  it('dia 31 cai no último dia dos meses curtos', () => {
    const p = gerarParcelasMensais({ valorParcela: 10, parcelas: 3, primeiraData: '2027-01-31' });
    expect(p.map(x => x.dia)).toEqual([31, 28, 31]);
  });
});
