import { useEffect, useMemo, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { useProject } from '../context/ProjectContext';
import { useResults } from '../engine/useResults';
import { useI18n } from '../i18n';
import { loadBranding } from '../lib/branding';
import { ENERTECH_FULL_LOGO_BASE64 } from '../assets/logo/logoBase64';
import {
  calculateQuoteTotals,
  createQuoteFromProject,
  CURRENCY_OPTIONS,
  formatCurrency,
  formatCurrencyPdf,
  loadQuoteDraft,
  saveQuoteDraft,
  syncQuoteEquipmentLines,
  type QuoteDraft,
  type QuoteLine,
} from '../quote/quoteEngine';

const FOREST = '#1F4D2E';
const FOREST_MID = '#2F6B52';
const PALE = '#F2F6F3';
const BORDER = '#CDD8D1';
const TEXT = '#23352D';
const MUTED = '#5F7168';
const PAGE_W = 595.276;
const PAGE_H = 841.89;
const LEFT = 40;
const RIGHT = PAGE_W - LEFT;
const CONTENT_W = RIGHT - LEFT;

export default function QuoteBuilder() {
  const { state } = useProject();
  const results = useResults(state);
  const { t } = useI18n();
  const [quote, setQuote] = useState<QuoteDraft>(() => {
    const initial = loadQuoteDraft() ?? createQuoteFromProject(state, results);
    return syncQuoteEquipmentLines(initial, state, results);
  });
  const [saved, setSaved] = useState(false);

  const selectionSignature = useMemo(
    () =>
      [
        state.info.architectureSysteme,
        state.info.nomClient,
        state.panneauChoisi?.id,
        state.panneau.puissanceW,
        state.panneau.voc,
        results.configPV.totalPanneaux,
        results.dimensionnementPanneaux.nombrePanneaux,
        state.batterieChoisie?.id,
        state.batterie.technologie,
        state.batterie.tensionNominale,
        state.batterie.capaciteAh,
        results.configBatterie.totalBatteries,
        state.onduleurChoisi?.id,
        state.onduleurChoisi?.nominalPowerW,
        state.onduleurChoisi?.mpptVoltageRange,
        state.regulateurChoisi?.id,
        state.regulateurParams.type,
        state.regulateurParams.calibreChoisi,
        state.cableChoisi?.id,
        state.cableChoisi?.crossSectionMm2,
        state.cablage.longueurAllerM,
        state.protectionChoisie?.id,
      ].join('|'),
    [
      state.info.architectureSysteme,
      state.info.nomClient,
      state.panneauChoisi?.id,
      state.panneau.puissanceW,
      state.panneau.voc,
      results.configPV.totalPanneaux,
      results.dimensionnementPanneaux.nombrePanneaux,
      state.batterieChoisie?.id,
      state.batterie.technologie,
      state.batterie.tensionNominale,
      state.batterie.capaciteAh,
      results.configBatterie.totalBatteries,
      state.onduleurChoisi?.id,
      state.onduleurChoisi?.nominalPowerW,
      state.onduleurChoisi?.mpptVoltageRange,
      state.regulateurChoisi?.id,
      state.regulateurParams.type,
      state.regulateurParams.calibreChoisi,
      state.cableChoisi?.id,
      state.cableChoisi?.crossSectionMm2,
      state.cablage.longueurAllerM,
      state.protectionChoisie?.id,
    ],
  );

  useEffect(() => {
    setQuote((current) => syncQuoteEquipmentLines(current, state, results));
  }, [selectionSignature]);

  const totals = useMemo(() => calculateQuoteTotals(quote), [quote]);
  const update = (patch: Partial<QuoteDraft>) => {
    setQuote((current) => ({ ...current, ...patch }));
    setSaved(false);
  };
  const updateLine = (id: string, patch: Partial<QuoteLine>) =>
    update({ lines: quote.lines.map((line) => (line.id === id ? { ...line, ...patch } : line)) });
  const addLine = () =>
    update({
      lines: [
        ...quote.lines,
        { id: `manual-${Date.now()}`, description: t('quoteNewLine'), reference: '', quantity: 1, unitPrice: 0, source: 'manual' },
      ],
    });
  const removeLine = (id: string) => update({ lines: quote.lines.filter((line) => line.id !== id) });
  const save = () => {
    saveQuoteDraft(quote);
    setSaved(true);
  };

  const exportPdf = async () => {
    const branding = loadBranding();
    const companyName = branding.companyName || 'EnerTech PV Calculator';
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });

    // --- Header (dynamic height, bounded left/right columns, email on its own line) ---
    const leftX = LEFT + 62;
    const rightX = RIGHT - 62;
    const leftMaxW = 205;
    const rightMaxW = 175;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    const companyLines = doc.splitTextToSize(companyName, leftMaxW);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const contactStr = [branding.address, branding.phone].filter(Boolean).join(' | ');
    const contactLines = contactStr ? doc.splitTextToSize(contactStr, leftMaxW) : [];
    const emailLines = branding.email ? doc.splitTextToSize(branding.email, leftMaxW) : [];

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    const titleLines = doc.splitTextToSize(t('quoteTitle').toUpperCase(), rightMaxW);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    const meta1 = doc.splitTextToSize(`N° ${quote.quoteNumber || '—'}`, rightMaxW);
    const meta2 = doc.splitTextToSize(`Date : ${quote.date} · Validité : ${quote.validDays} ${t('days')}`, rightMaxW);

    const leftH = companyLines.length * 15 + (contactLines.length ? 2 + contactLines.length * 11 : 0) + (emailLines.length ? 1 + emailLines.length * 11 : 0);
    const rightH = titleLines.length * 15 + 3 + meta1.length * 11 + meta2.length * 11;
    const headerH = Math.max(90, Math.max(leftH, rightH) + 28);
    const logoY = (headerH - 50) / 2;

    doc.setFillColor(FOREST);
    doc.rect(0, 0, PAGE_W, headerH, 'F');
    doc.setFillColor('#D9DEDB');
    doc.rect(0, headerH, PAGE_W, 4, 'F');

    drawLogoBox(doc, LEFT, logoY, 50, branding.logoDataUrl || undefined, 'LOGO');
    drawLogoBox(doc, RIGHT - 50, logoY, 50, ENERTECH_FULL_LOGO_BASE64, 'ENERTECH');

    doc.setTextColor('#FFFFFF');
    let ly = (headerH - leftH) / 2 + 11;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(companyLines, leftX, ly);
    ly += companyLines.length * 15;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    if (contactLines.length) {
      ly += 1;
      doc.text(contactLines, leftX, ly);
      ly += contactLines.length * 11;
    }
    if (emailLines.length) {
      ly += 1;
      doc.text(emailLines, leftX, ly);
    }

    let ry = (headerH - rightH) / 2 + 11;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(titleLines, rightX, ry, { align: 'right' });
    ry += titleLines.length * 15 + 2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(meta1, rightX, ry, { align: 'right' });
    ry += meta1.length * 11;
    doc.text(meta2, rightX, ry, { align: 'right' });

    // --- Client & Project Info Cards ---
    let y = headerH + 22;
    const cardGap = 14;
    const cardW = (CONTENT_W - cardGap) / 2;
    const clientRows = [
      `${t('quoteClient')} : ${quote.clientName || state.info.nomClient || '—'}`,
      `${t('quoteContact')} : ${quote.clientContact || '—'}`,
      state.info.localisation ? `Localisation : ${state.info.localisation}` : null,
    ].filter(Boolean) as string[];
    const projectRows = [
      `Projet : ${state.info.nomProjet || '—'}`,
      `Architecture : ${state.info.architectureSysteme} · ${state.info.tensionSysteme} V`,
      `Devise : ${quote.currency}`,
    ];
    const clientLines = clientRows.flatMap((line) => doc.splitTextToSize(line, cardW - 24));
    const projectLines = projectRows.flatMap((line) => doc.splitTextToSize(line, cardW - 24));
    const infoCardH = Math.max(66, Math.max(clientLines.length, projectLines.length) * 13 + 30);

    doc.setFillColor(PALE);
    doc.setDrawColor(BORDER);
    doc.setLineWidth(0.6);
    doc.roundedRect(LEFT, y, cardW, infoCardH, 5, 5, 'FD');
    doc.roundedRect(LEFT + cardW + cardGap, y, cardW, infoCardH, 5, 5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(FOREST);
    doc.text('INFORMATIONS CLIENT', LEFT + 12, y + 15);
    doc.text('RÉSUMÉ DU DEVIS', LEFT + cardW + cardGap + 12, y + 15);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(TEXT);
    doc.text(clientLines, LEFT + 12, y + 31);
    doc.text(projectLines, LEFT + cardW + cardGap + 12, y + 31);

    // --- 5-Column Equipment Table ---
    y += infoCardH + 20;
    const fmt = (n: number) => formatCurrencyPdf(n, quote.currency);
    const bodyRows = quote.lines.map((line) => [
      line.description || '—',
      line.reference || '—',
      String(Number.isFinite(line.quantity) ? line.quantity : 0),
      fmt(line.unitPrice),
      fmt((Number.isFinite(line.quantity) ? line.quantity : 0) * (Number.isFinite(line.unitPrice) ? line.unitPrice : 0)),
    ]);

    autoTable(doc, {
      startY: y,
      margin: { left: LEFT, right: LEFT, bottom: 58 },
      tableWidth: CONTENT_W,
      theme: 'plain',
      head: [[t('quoteDescription'), t('quoteReference'), t('quoteQuantity'), t('quoteUnitPrice'), t('quoteAmount')]],
      body: bodyRows.length > 0 ? bodyRows : [['Aucun équipement', '—', '0', fmt(0), fmt(0)]],
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        textColor: TEXT,
        cellPadding: { top: 7, right: 6, bottom: 7, left: 6 },
        lineColor: BORDER,
        lineWidth: 0.4,
        valign: 'middle',
        overflow: 'linebreak',
      },
      headStyles: {
        fillColor: FOREST_MID,
        textColor: '#FFFFFF',
        fontStyle: 'bold',
        fontSize: 8.5,
        cellPadding: { top: 8, right: 6, bottom: 8, left: 6 },
      },
      alternateRowStyles: { fillColor: PALE },
      columnStyles: {
        0: { cellWidth: 105, halign: 'left', fontStyle: 'bold', textColor: FOREST },
        1: { cellWidth: 172, halign: 'left' },
        2: { cellWidth: 42, halign: 'right' },
        3: { cellWidth: 95, halign: 'right' },
        4: { cellWidth: 101.276, halign: 'right', fontStyle: 'bold', textColor: TEXT },
      },
      didParseCell: (data) => {
        if (data.section === 'head' && data.column.index >= 2) {
          data.cell.styles.halign = 'right';
        }
        if (data.section === 'body' && (data.column.index === 3 || data.column.index === 4)) {
          const text = String(data.cell.raw ?? '');
          if (text.length > 15) data.cell.styles.fontSize = 7.5;
          if (text.length > 20) data.cell.styles.fontSize = 6.8;
        }
      },
    });

    // --- Totals Card (right-aligned values, guaranteed inside bounds) ---
    y = ((doc as any).lastAutoTable?.finalY ?? y + 40) + 18;
    const boxW = 268;
    const boxX = RIGHT - boxW;
    const rowH = 19;
    const summaryRows: Array<[string, string]> = [
      [t('quoteSubtotal'), fmt(totals.subtotal)],
      [t('quoteLabour'), fmt(quote.labour)],
      [t('quoteTransport'), fmt(quote.transport)],
      [t('quoteDiscount'), `-${fmt(quote.discount)}`],
      [`${t('quoteTax')} (${Number.isFinite(quote.taxRate) ? quote.taxRate : 0} %)`, fmt(totals.tax)],
    ];
    const totalBarH = 32;
    const boxH = summaryRows.length * rowH + 14 + totalBarH;
    const notesBlockH = 56;

    if (y + Math.max(boxH, notesBlockH) > PAGE_H - 52) {
      doc.addPage();
      y = 48;
    }

    // Left note / validity box
    const noteW = CONTENT_W - boxW - 18;
    doc.setFillColor('#FAFCFA');
    doc.setDrawColor(BORDER);
    doc.setLineWidth(0.5);
    doc.roundedRect(LEFT, y, noteW, boxH, 5, 5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(FOREST);
    doc.text('CONDITIONS', LEFT + 12, y + 18);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(MUTED);
    const condLines = doc.splitTextToSize(
      `Ce devis est valable ${quote.validDays} ${t('days')} à compter du ${quote.date}.\nMontants exprimés en ${quote.currency}.\nLes équipements sont synchronisés avec le dimensionnement technique.`,
      noteW - 24,
    );
    doc.text(condLines, LEFT + 12, y + 34);

    // Right totals box
    doc.setFillColor(PALE);
    doc.setDrawColor(BORDER);
    doc.setLineWidth(0.6);
    doc.roundedRect(boxX, y, boxW, boxH, 5, 5, 'FD');

    let ty = y + 20;
    const maxAmountW = boxW - 126;
    summaryRows.forEach(([label, val]) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(TEXT);
      doc.text(label, boxX + 12, ty);

      let amountSize = 8.5;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(amountSize);
      while (doc.getTextWidth(val) > maxAmountW && amountSize > 6.5) {
        amountSize -= 0.5;
        doc.setFontSize(amountSize);
      }
      doc.text(val, RIGHT - 12, ty, { align: 'right' });
      ty += rowH;
    });

    const barY = y + boxH - totalBarH;
    doc.setFillColor(FOREST);
    doc.roundedRect(boxX, barY, boxW, totalBarH, 4, 4, 'F');
    doc.rect(boxX, barY, boxW, 6, 'F'); // square top corners inside card

    const totalText = fmt(totals.total);
    doc.setTextColor('#FFFFFF');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(t('quoteTotal'), boxX + 12, barY + 20);

    let totalSize = 11.5;
    doc.setFontSize(totalSize);
    while (doc.getTextWidth(totalText) > boxW - 115 && totalSize > 7) {
      totalSize -= 0.5;
      doc.setFontSize(totalSize);
    }
    doc.text(totalText, RIGHT - 12, barY + 20, { align: 'right' });

    // --- Footer on every page ---
    const pageCount = doc.getNumberOfPages();
    for (let page = 1; page <= pageCount; page += 1) {
      doc.setPage(page);
      doc.setDrawColor(BORDER);
      doc.setLineWidth(0.5);
      doc.line(LEFT, PAGE_H - 38, RIGHT, PAGE_H - 38);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(MUTED);
      doc.text(`${companyName} · Devis ${quote.quoteNumber}`, LEFT, PAGE_H - 25);
      doc.text(`Page ${page} / ${pageCount}`, RIGHT, PAGE_H - 25, { align: 'right' });
    }

    const filename = `${(quote.quoteNumber || 'devis').replace(/\s+/g, '-')}.pdf`;
    if (!Capacitor.isNativePlatform()) {
      doc.save(filename);
      return;
    }

    const dataUri = doc.output('datauristring');
    const base64 = dataUri.substring(dataUri.indexOf(',') + 1);
    const cached = await Filesystem.writeFile({
      path: filename,
      data: base64,
      directory: Directory.Cache,
    });
    await Share.share({
      title: `Devis ${quote.quoteNumber}`,
      text: `${t('quoteTitle')} — ${companyName}`,
      files: [cached.uri],
      dialogTitle: 'Partager ou enregistrer le devis PDF',
    });
  };

  return (
    <section className="mt-10 border border-forest-200 rounded-lg bg-white p-5 sm:p-6" aria-labelledby="quote-title">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-forest-100 pb-4">
        <div>
          <p className="font-mono-num text-xs tracking-widest text-forest-700">{t('quoteLabel')}</p>
          <h3 id="quote-title" className="font-display text-2xl font-semibold text-forest-950">
            {t('quoteTitle')}
          </h3>
          <p className="mt-1 text-sm text-ink/60">{t('quoteLocalNote')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={save}
            className="rounded-md border border-forest-300 px-3 py-2 text-sm font-medium hover:border-forest-700"
          >
            {saved ? t('quoteSaved') : t('quoteSave')}
          </button>
          <button
            type="button"
            onClick={() => void exportPdf()}
            className="rounded-md bg-forest-900 px-3 py-2 text-sm font-medium text-white hover:bg-forest-700"
          >
            {t('quoteExportPdf')}
          </button>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Field label={t('quoteNumber')} value={quote.quoteNumber} onChange={(value) => update({ quoteNumber: value })} />
        <Field label={t('quoteClient')} value={quote.clientName} onChange={(value) => update({ clientName: value })} />
        <Field label={t('quoteContact')} value={quote.clientContact} onChange={(value) => update({ clientContact: value })} />
        <NumberField label={t('quoteValidity')} value={quote.validDays} onChange={(value) => update({ validDays: value })} suffix={t('days')} />
        <label className="text-sm text-ink/75">
          Devise du devis
          <select
            value={quote.currency}
            onChange={(event) => update({ currency: event.target.value as QuoteDraft['currency'] })}
            className="mt-1 w-full rounded border border-forest-200 bg-white px-2 py-2"
          >
            {CURRENCY_OPTIONS.map((currency) => (
              <option key={currency.code} value={currency.code}>
                {currency.code} — {currency.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-forest-200 bg-forest-50/70 text-left text-xs uppercase tracking-wide text-forest-800">
              <th className="w-44 p-2.5 font-medium">{t('quoteDescription')}</th>
              <th className="p-2.5 font-medium">{t('quoteReference')}</th>
              <th className="w-20 p-2.5 font-medium text-right">{t('quoteQuantity')}</th>
              <th className="w-36 p-2.5 font-medium text-right">{t('quoteUnitPrice')}</th>
              <th className="w-40 p-2.5 font-medium text-right">{t('quoteAmount')}</th>
              <th className="w-10 p-2.5"></th>
            </tr>
          </thead>
          <tbody>
            {quote.lines.map((line) => (
              <tr key={line.id} className="border-b border-forest-100 last:border-b-0">
                <td className="p-2">
                  <input
                    value={line.description}
                    onChange={(event) => updateLine(line.id, { description: event.target.value })}
                    className="w-full rounded border border-forest-200 px-2 py-2 font-medium text-forest-950"
                  />
                </td>
                <td className="p-2">
                  <input
                    value={line.reference ?? ''}
                    placeholder="Référence / modèle"
                    onChange={(event) => updateLine(line.id, { reference: event.target.value })}
                    className="w-full rounded border border-forest-200 px-2 py-2 text-ink/80"
                  />
                </td>
                <td className="p-2">
                  <input
                    type="number"
                    min="0"
                    value={line.quantity}
                    onChange={(event) => updateLine(line.id, { quantity: Number(event.target.value) })}
                    className="w-full rounded border border-forest-200 px-2 py-2 text-right font-mono-num"
                  />
                </td>
                <td className="p-2">
                  <input
                    type="number"
                    min="0"
                    value={line.unitPrice}
                    onChange={(event) => updateLine(line.id, { unitPrice: Number(event.target.value) })}
                    className="w-full rounded border border-forest-200 px-2 py-2 text-right font-mono-num"
                  />
                </td>
                <td className="p-2 text-right font-mono-num whitespace-nowrap font-medium text-forest-950">
                  {formatCurrency((Number.isFinite(line.quantity) ? line.quantity : 0) * (Number.isFinite(line.unitPrice) ? line.unitPrice : 0), quote.currency)}
                </td>
                <td className="p-2 text-right">
                  <button type="button" onClick={() => removeLine(line.id)} className="text-alert hover:underline" aria-label={t('remove')}>
                    ×
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <button
        type="button"
        onClick={addLine}
        className="mt-4 rounded-md border border-dashed border-forest-400 px-3 py-2 text-sm text-forest-800 hover:bg-forest-100"
      >
        {t('quoteAddLine')}
      </button>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <NumberField label={t('quoteLabour')} value={quote.labour} onChange={(value) => update({ labour: value })} suffix={quote.currency} />
        <NumberField label={t('quoteTransport')} value={quote.transport} onChange={(value) => update({ transport: value })} suffix={quote.currency} />
        <NumberField label={t('quoteDiscount')} value={quote.discount} onChange={(value) => update({ discount: value })} suffix={quote.currency} />
        <NumberField label={t('quoteTaxRate')} value={quote.taxRate} onChange={(value) => update({ taxRate: value })} suffix="%" />
      </div>

      <div className="mt-6 ml-auto w-full max-w-md space-y-2 rounded-md border border-forest-200 bg-forest-50/50 p-4 text-sm">
        <Total label={t('quoteSubtotal')} value={totals.subtotal} currency={quote.currency} />
        <Total label={t('quoteBeforeTax')} value={totals.beforeTax} currency={quote.currency} />
        <Total label={t('quoteTax')} value={totals.tax} currency={quote.currency} />
        <div className="border-t border-forest-200 pt-2">
          <Total label={t('quoteTotal')} value={totals.total} currency={quote.currency} strong />
        </div>
      </div>
    </section>
  );
}

function drawLogoBox(doc: jsPDF, x: number, y: number, size: number, dataUrl: string | undefined, label: string) {
  doc.setFillColor('#FFFFFF');
  doc.roundedRect(x, y, size, size, 5, 5, 'F');
  if (dataUrl) {
    try {
      doc.addImage(dataUrl, dataUrl.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG', x + 4, y + 4, size - 8, size - 8);
      return;
    } catch {
      // Fallback label below if stored logo data URL is invalid.
    }
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(FOREST);
  doc.text(label, x + size / 2, y + size / 2 + 3, { align: 'center' });
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="text-sm text-ink/75">
      {label}
      <input value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 w-full rounded border border-forest-200 px-2 py-2" />
    </label>
  );
}

function NumberField({ label, value, onChange, suffix }: { label: string; value: number; onChange: (value: number) => void; suffix: string }) {
  return (
    <label className="text-sm text-ink/75">
      {label}
      <div className="mt-1 flex items-center overflow-hidden rounded border border-forest-200 bg-white">
        <input
          type="number"
          min="0"
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          className="min-w-0 w-full px-2 py-2 font-mono-num"
        />
        <span className="shrink-0 bg-forest-50 px-2 py-2 text-xs text-ink/60">{suffix}</span>
      </div>
    </label>
  );
}

function Total({ label, value, currency, strong = false }: { label: string; value: number; currency: QuoteDraft['currency']; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${strong ? 'text-base sm:text-lg font-semibold text-forest-950' : 'text-ink/75'}`}>
      <span className="min-w-0">{label}</span>
      <span className="shrink-0 whitespace-nowrap font-mono-num">{formatCurrency(value, currency)}</span>
    </div>
  );
}
