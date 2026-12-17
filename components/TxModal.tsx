'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import { insertCompraCartao, insertTransaction, updateTransaction } from '@/lib/actions';
import { CATEGORIAS, CATEGORIAS_ENTRADA } from '@/lib/categories';
import { parseValorBR } from '@/lib/money';
import { dataParaMesDia, hojeISO, mesDiaParaData, monthName } from '@/lib/months';
import { Transaction } from '@/lib/types';
import { useToast } from './Providers';

/**
 * Janela de um lançamento: toque no nome abre; edita, copia ou exclui aqui.
 * - Editar: a data de um item de cartão fica travada (a fatura já foi definida).
 * - Copiar: abre um lançamento novo preenchido (data de hoje); só grava ao tocar em Adicionar.
 */
export default function TxModal({ tx, month, onClose, onExcluir }: {
  tx: Transaction;
  /** mês aberto na tela (usado se o lançamento novo ficar sem data) */
  month: string;
  onClose: () => void;
  /** pede a confirmação e exclui; devolve true se excluiu */
  onExcluir: (t: Transaction) => Promise<boolean>;
}) {
  const isEntrada = tx.type === 'entrada';
  const categorias: readonly string[] = isEntrada ? CATEGORIAS_ENTRADA : CATEGORIAS;
  const qc = useQueryClient();
  const toast = useToast();
  const [modo, setModo] = useState<'editar' | 'copiar'>('editar');
  const [desc, setDesc] = useState(tx.descricao);
  const [valor, setValor] = useState(Number(tx.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 }));
  const [cat, setCat] = useState<string>(tx.categoria && categorias.includes(tx.categoria) ? tx.categoria : categorias[0]);
  const [dia, setDia] = useState(tx.data_compra ?? mesDiaParaData(tx.month, tx.dia_vencimento));
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; // a página de trás não rola
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = antes; };
  }, [onClose]);

  const dataTravada = modo === 'editar' && tx.cartao;
  const rotuloData = isEntrada ? 'Recebimento' : tx.cartao ? 'Data da compra' : 'Vencimento';

  function copiar() {
    setModo('copiar');
    setDia(hojeISO());
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const v = parseValorBR(valor);
    if (!desc.trim()) { toast('Digite uma descrição'); return; }
    if (isNaN(v) || v <= 0) { toast('Valor inválido — use por ex. 150,00'); return; }
    const venc = dataParaMesDia(dia);
    setSalvando(true);
    try {
      if (modo === 'editar') {
        await updateTransaction(tx.id, {
          // item de cartão mantém fatura e data da compra; o resto segue a data escolhida
          month: tx.cartao ? tx.month : venc?.month ?? tx.month,
          type: tx.type, descricao: desc.trim(), valor: v, categoria: cat,
          dia_vencimento: tx.cartao ? tx.dia_vencimento : venc?.dia ?? null,
          cartao: tx.cartao,
        });
        toast('Lançamento atualizado' + (venc && !tx.cartao && venc.month !== tx.month ? ` em ${monthName(venc.month).toLowerCase()}` : ''));
      } else if (tx.cartao) {
        // cópia de compra no cartão: uma compra à vista, e o fechamento define a fatura
        toast(await insertCompraCartao({
          descricao: desc.trim(), valorTotal: v, parcelas: 1, categoria: cat,
          type: tx.type === 'fixo' ? 'fixo' : 'variavel', dataCompra: venc ? dia : null, mesBase: venc?.month ?? month,
        }));
      } else {
        await insertTransaction({
          month: venc?.month ?? month, type: tx.type, descricao: desc.trim(), valor: v, categoria: cat,
          dia_vencimento: venc?.dia ?? null, cartao: false,
        });
        toast('Lançamento copiado' + (venc && venc.month !== month ? ` em ${monthName(venc.month).toLowerCase()}` : ''));
      }
      qc.invalidateQueries();
      onClose();
    } catch {
      toast('Erro ao salvar — tente novamente');
      setSalvando(false);
    }
  }

  async function excluir() {
    setSalvando(true);
    const apagou = await onExcluir(tx);
    if (apagou) onClose();
    else setSalvando(false);
  }

  return createPortal(
    <div className="modal-overlay" onClick={onClose} role="presentation">
      <div className="modal-sheet" role="dialog" aria-modal="true" aria-label="Lançamento" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{modo === 'copiar' ? 'Copiar lançamento' : 'Lançamento'}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">✕</button>
        </div>
        {modo === 'editar' && (tx.parcelas && tx.parcelas > 1 || tx.cartao) && (
          <div className="modal-tags">
            {tx.parcelas && tx.parcelas > 1 && <span className="parcela-tag">{tx.parcela}/{tx.parcelas}</span>}
            {tx.cartao && <span className="badge cartao">💳 Cartão</span>}
            <span className="card-sub">
              {tx.parcelas && tx.parcelas > 1 ? 'Alterar vale só para esta parcela. ' : ''}
              {tx.cartao ? 'A data da compra não muda.' : ''}
            </span>
          </div>
        )}
        <form onSubmit={salvar} className="modal-form">
          <label>Descrição
            <input value={desc} onChange={e => setDesc(e.target.value)} autoComplete="off" />
          </label>
          <label>{isEntrada ? 'Origem' : 'Categoria'}
            <select value={cat} onChange={e => setCat(e.target.value)}>
              {categorias.map(c => <option key={c}>{c}</option>)}
            </select>
          </label>
          <div className="modal-row">
            <label>{rotuloData}
              <input type="date" value={dia} disabled={dataTravada} onChange={e => setDia(e.target.value)} />
            </label>
            <label>Valor (R$)
              <input inputMode="decimal" value={valor} onChange={e => setValor(e.target.value)} autoComplete="off" />
            </label>
          </div>
          <div className="modal-actions">
            <button type="submit" disabled={salvando}>{modo === 'copiar' ? 'Adicionar' : 'Salvar'}</button>
            {modo === 'editar' ? (
              <>
                <button type="button" className="btn-ghost" onClick={copiar} disabled={salvando}>Copiar</button>
                <button type="button" className="btn-danger" onClick={excluir} disabled={salvando}>Excluir</button>
              </>
            ) : (
              <button type="button" className="btn-ghost" onClick={onClose} disabled={salvando}>Cancelar</button>
            )}
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
