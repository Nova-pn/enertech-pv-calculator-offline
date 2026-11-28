import { useMemo, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useProject } from '../context/ProjectContext';
import { useResults } from '../engine/useResults';
import { useI18n } from '../i18n';
import { calculateQuoteTotals, createQuoteFromProject, formatXof, loadQuoteDraft, saveQuoteDraft, type QuoteDraft, type QuoteLine } from '../quote/quoteEngine';

export default function QuoteBuilder() {
  const { state } = useProject();
  const results = useResults(state);
  const { t } = useI18n();
  const [quote, setQuote] = useState<QuoteDraft>(() => loadQuoteDraft() ?? createQuoteFromProject(state, results));
  const [saved, setSaved] = useState(false);
  const totals = useMemo(() => calculateQuoteTotals(quote), [quote]);
  const update = (patch: Partial<QuoteDraft>) => { setQuote((current) => ({ ...current, ...patch })); setSaved(false); };
  const updateLine = (id: string, patch: Partial<QuoteLine>) => update({ lines: quote.lines.map((line) => line.id === id ? { ...line, ...patch } : line) });
  const addLine = () => update({ lines: [...quote.lines, { id: `manual-${Date.now()}`, description: t('quoteNewLine'), quantity: 1, unitPrice: 0 }] });
  const removeLine = (id: string) => update({ lines: quote.lines.filter((line) => line.id !== id) });
  const save = () => { saveQuoteDraft(quote); setSaved(true); };
  const exportPdf = () => {
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    doc.setTextColor('#0b241c'); doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.text(t('quoteTitle'), 40, 52);
    doc.setFontSize(10); doc.setFont('helvetica', 'normal'); doc.text(`${quote.quoteNumber} — ${quote.date}`, 40, 70); doc.text(`${t('quoteClient')}: ${quote.clientName || '—'}`, 40, 87); doc.text(`${t('quoteValidity')}: ${quote.validDays} ${t('days')}`, 40, 104);
    autoTable(doc, { startY: 125, head: [[t('quoteDescription'), t('quoteQuantity'), t('quoteUnitPrice'), t('quoteAmount')]], body: quote.lines.map((line) => [line.description, String(line.quantity), `${formatXof(line.unitPrice)} XOF`, `${formatXof(line.quantity * line.unitPrice)} XOF`]), styles: { fontSize: 9 }, headStyles: { fillColor: '#0f3d2e' }, alternateRowStyles: { fillColor: '#e7f3ec' } });
    const y = (doc as any).lastAutoTable.finalY + 24;
    doc.setFont('helvetica', 'normal'); doc.text(`${t('quoteSubtotal')}: ${formatXof(totals.subtotal)} XOF`, 350, y); doc.text(`${t('quoteLabour')}: ${formatXof(quote.labour)} XOF`, 350, y + 16); doc.text(`${t('quoteTransport')}: ${formatXof(quote.transport)} XOF`, 350, y + 32); doc.text(`${t('quoteDiscount')}: -${formatXof(quote.discount)} XOF`, 350, y + 48); doc.text(`${t('quoteTax')}: ${formatXof(totals.tax)} XOF`, 350, y + 64); doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(`${t('quoteTotal')}: ${formatXof(totals.total)} XOF`, 350, y + 88);
    doc.save(`${quote.quoteNumber}.pdf`);
  };

  return <section className="mt-10 border border-forest-200 rounded-lg bg-white p-5 sm:p-6" aria-labelledby="quote-title">
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-forest-100 pb-4">
      <div><p className="font-mono-num text-xs tracking-widest text-forest-700">{t('quoteLabel')}</p><h3 id="quote-title" className="font-display text-2xl font-semibold text-forest-950">{t('quoteTitle')}</h3><p className="mt-1 text-sm text-ink/60">{t('quoteLocalNote')}</p></div>
      <div className="flex gap-2"><button onClick={save} className="rounded-md border border-forest-300 px-3 py-2 text-sm font-medium hover:border-forest-700">{saved ? t('quoteSaved') : t('quoteSave')}</button><button onClick={exportPdf} className="rounded-md bg-forest-900 px-3 py-2 text-sm font-medium text-white hover:bg-forest-700">{t('quoteExportPdf')}</button></div>
    </div>
    <div className="mt-5 grid gap-4 sm:grid-cols-4">
      <Field label={t('quoteNumber')} value={quote.quoteNumber} onChange={(value) => update({ quoteNumber: value })} />
      <Field label={t('quoteClient')} value={quote.clientName} onChange={(value) => update({ clientName: value })} />
      <Field label={t('quoteContact')} value={quote.clientContact} onChange={(value) => update({ clientContact: value })} />
      <NumberField label={t('quoteValidity')} value={quote.validDays} onChange={(value) => update({ validDays: value })} suffix={t('days')} />
    </div>
    <div className="mt-6 overflow-x-auto"><table className="w-full min-w-[680px] text-sm"><thead><tr className="border-b border-forest-200 text-left text-xs uppercase tracking-wide text-ink/60"><th className="p-2">{t('quoteDescription')}</th><th className="w-24 p-2">{t('quoteQuantity')}</th><th className="w-36 p-2">{t('quoteUnitPrice')}</th><th className="w-36 p-2 text-right">{t('quoteAmount')}</th><th className="w-16 p-2"></th></tr></thead><tbody>{quote.lines.map((line) => <tr key={line.id} className="border-b border-forest-100"><td className="p-2"><input value={line.description} onChange={(event) => updateLine(line.id, { description: event.target.value })} className="w-full rounded border border-forest-200 px-2 py-2" /></td><td className="p-2"><input type="number" min="0" value={line.quantity} onChange={(event) => updateLine(line.id, { quantity: Number(event.target.value) })} className="w-full rounded border border-forest-200 px-2 py-2" /></td><td className="p-2"><input type="number" min="0" value={line.unitPrice} onChange={(event) => updateLine(line.id, { unitPrice: Number(event.target.value) })} className="w-full rounded border border-forest-200 px-2 py-2" /></td><td className="p-2 text-right font-mono-num">{formatXof(line.quantity * line.unitPrice)} XOF</td><td className="p-2 text-right"><button onClick={() => removeLine(line.id)} className="text-alert hover:underline" aria-label={t('remove')}>×</button></td></tr>)}</tbody></table></div>
    <button onClick={addLine} className="mt-4 rounded-md border border-dashed border-forest-400 px-3 py-2 text-sm text-forest-800 hover:bg-forest-100">{t('quoteAddLine')}</button>
    <div className="mt-6 grid gap-4 sm:grid-cols-4"><NumberField label={t('quoteLabour')} value={quote.labour} onChange={(value) => update({ labour: value })} suffix="XOF" /><NumberField label={t('quoteTransport')} value={quote.transport} onChange={(value) => update({ transport: value })} suffix="XOF" /><NumberField label={t('quoteDiscount')} value={quote.discount} onChange={(value) => update({ discount: value })} suffix="XOF" /><NumberField label={t('quoteTaxRate')} value={quote.taxRate} onChange={(value) => update({ taxRate: value })} suffix="%" /></div>
    <div className="mt-6 ml-auto max-w-sm space-y-2 border-t border-forest-200 pt-4 text-sm"><Total label={t('quoteSubtotal')} value={totals.subtotal} /><Total label={t('quoteBeforeTax')} value={totals.beforeTax} /><Total label={t('quoteTax')} value={totals.tax} /><Total label={t('quoteTotal')} value={totals.total} strong /></div>
  </section>;
}
function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) { return <label className="text-sm text-ink/75">{label}<input value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 w-full rounded border border-forest-200 px-2 py-2" /></label>; }
function NumberField({ label, value, onChange, suffix }: { label: string; value: number; onChange: (value: number) => void; suffix: string }) { return <label className="text-sm text-ink/75">{label}<div className="mt-1 flex items-center rounded border border-forest-200"><input type="number" min="0" value={value} onChange={(event) => onChange(Number(event.target.value))} className="w-full px-2 py-2" /><span className="px-2 text-xs text-ink/50">{suffix}</span></div></label>; }
function Total({ label, value, strong = false }: { label: string; value: number; strong?: boolean }) { return <div className={`flex justify-between ${strong ? 'text-lg font-semibold text-forest-950' : 'text-ink/70'}`}><span>{label}</span><span className="font-mono-num">{formatXof(value)} XOF</span></div>; }
