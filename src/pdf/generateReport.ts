import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { ProjectState } from '../types';
import type { Results } from '../engine/useResults';
import { energieQuotidienneAppareil, puissanceDemarrageAppareil } from '../engine/calculations';
import type { Language } from '../i18n';
import type { ReportBranding } from '../lib/branding';
import type { ReportEdits } from '../lib/reportEdits';
import { ENERTECH_FULL_LOGO_BASE64 } from '../assets/logo/logoBase64';


const FOREST = '#1F4D2E';
const PALE = '#F2F4F3';
const SUMMARY_PALE = '#E8F0EA';
const TEXT = '#4A5058';
const INK = '#1E2226';
const BORDER = '#CDD2D0';
const PLACEHOLDER = '#8A9490';
const PAGE_W = 595.276;
const PAGE_H = 841.89;
const LEFT = 40;
const RIGHT = PAGE_W - LEFT;
const CONTENT_W = RIGHT - LEFT;

type Cell = string | number;

export async function generateReport(state: ProjectState, results: Results, _language: Language = 'fr', branding?: ReportBranding, edits?: ReportEdits) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const date = new Date().toLocaleDateString('fr-FR');
  const brand = {
    companyName: branding?.companyName || 'PV Systèmes',
    address: branding?.address || 'Cotonou',
    phone: branding?.phone || '300375639',
    email: branding?.email || 'Gryrjbdv@gmail.com',
  };

  let y = drawHeader(doc, state, branding, edits, brand, date);
  y = drawSummary(doc, state, results, y);
  y = drawSection(doc, '1. Informations du projet', y + 18);
  y = drawKeyValueTable(doc, y, [
    ['Nom du projet', state.info.nomProjet || 'À compléter'],
    ['Nom du client', state.info.nomClient || 'À compléter'],
    ['Localisation', state.info.localisation || 'À compléter'],
    ["Type d'installation", state.info.typeInstallation],
    ['Tension du système', `${state.info.tensionSysteme} V`],
    ['Objectif', state.info.objectif],
  ]);

  y = drawSection(doc, '2. Bilan de consommation', y + 13);
  autoTable(doc, {
    startY: y, margin: { left: LEFT, right: PAGE_W - RIGHT }, tableWidth: CONTENT_W, theme: 'plain',
    head: [['Appareil', 'P. nominale\n(W)', 'P. démarrage (W)', 'Qté', 'h/jour', 'Coef.', 'Énergie (Wh/j)']],
    body: state.appareils.map((a) => {
      const startup = puissanceDemarrageAppareil(a);
      return [a.nom, `${a.puissanceW}`, startup !== null ? `${startup}` : 'Non renseignée', `${a.quantite}`, `${a.heuresParJour}`, `${a.coefficient}`, energieQuotidienneAppareil(a).toFixed(0)];
    }),
    styles: { font: 'helvetica', fontSize: 8.5, textColor: TEXT, cellPadding: { top: 4, right: 5, bottom: 4, left: 6 }, lineColor: BORDER, lineWidth: 0.35, valign: 'middle' },
    headStyles: { fillColor: FOREST, textColor: '#FFFFFF', fontStyle: 'bold', halign: 'center', cellPadding: { top: 5, right: 4, bottom: 5, left: 4 } },
    columnStyles: { 0: { cellWidth: 104, halign: 'left' }, 1: { cellWidth: 65, halign: 'center' }, 2: { cellWidth: 108, halign: 'center' }, 3: { cellWidth: 38, halign: 'center' }, 4: { cellWidth: 48, halign: 'center' }, 5: { cellWidth: 45, halign: 'center' }, 6: { cellWidth: 107, halign: 'right', fontStyle: 'bold', textColor: FOREST } },
    alternateRowStyles: { fillColor: PALE },
  });
  y = (doc as any).lastAutoTable.finalY;
  doc.setFillColor(SUMMARY_PALE); doc.rect(LEFT, y, CONTENT_W, 45, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(FOREST); doc.text('Total', LEFT + 7, y + 15);
  doc.setFont('helvetica', 'normal'); doc.setTextColor(TEXT); doc.text(`Puissance nominale : ${results.bilan.puissanceTotaleW.toFixed(0)} W`, LEFT + 48, y + 15);
  doc.text(`Puissance de démarrage : ${results.onduleur.puissanceDemarrageConnue ? `${results.onduleur.puissanceDemarrageTotaleW.toFixed(0)} W` : 'non renseignée'}`, LEFT + 235, y + 15);
  doc.setFont('helvetica', 'bold'); doc.setTextColor(FOREST); doc.text('Énergie consommée', LEFT + 7, y + 33);
  doc.setFont('helvetica', 'normal'); doc.setTextColor(TEXT); doc.text(`Jour : ${(results.bilan.energieJourWh / 1000).toFixed(2)} kWh`, LEFT + 100, y + 33); doc.text(`Mois : ${(results.bilan.energieMoisWh / 1000).toFixed(1)} kWh`, LEFT + 225, y + 33); doc.text(`Année : ${(results.bilan.energieAnneeWh / 1000).toFixed(0)} kWh`, LEFT + 355, y + 33);
  y += 56;

  y = drawSection(doc, '3. Paramètres solaires et champ photovoltaïque', y);
  y = drawKeyValueTable(doc, y, [
    ['Heures solaires de pointe (HSP)', `${state.solaire.hsp} h/jour`],
    ['Rendement global du système', formatNumber(state.solaire.rendementGlobal)],
    ['Orientation / azimut', `${formatNumber(state.solaire.azimutDeg)}°`],
    ['Inclinaison', `${formatNumber(state.solaire.inclinaisonDeg)}°`],
    ['Ombrage moyen estimé', `${formatNumber(state.solaire.ombragePourcent)} %`],
    ['Puissance PV théorique nécessaire', `${results.puissancePvW.toFixed(0)} W`],
    ['Champ PV', `${state.panneau.puissanceW} W - Voc ${formatNumber(state.panneau.voc)} V, Vmp ${formatNumber(state.panneau.vmp)} V, Isc ${formatNumber(state.panneau.isc)} A, Imp ${formatNumber(state.panneau.imp)} A`],
    ['Nombre de panneaux', `${results.dimensionnementPanneaux.nombrePanneaux}`],
    ['Puissance installée', `${(results.dimensionnementPanneaux.puissanceInstalleeW / 1000).toFixed(2)} kWc`],
    ['Configuration compatible', results.configPV.totalPanneaux > 0 ? `${results.configPV.enSerie}S × ${results.configPV.enParallele}P - Vmp ${results.configPV.vmpChamp.toFixed(1)} V, Voc ${results.configPV.vocChamp.toFixed(1)} V, ${results.configPV.courantChamp.toFixed(1)} A` : '—'],
  ]);

  y = ensureSectionSpace(doc, y + 13, 70);
  y = drawSection(doc, '4. Analyse du parc batteries', y);
  const selectedBatteryOption = results.analyseParcBatterie.configurations.find((option) =>
    option.id === `${state.batterieChoisie?.id ?? 'custom'}:${results.configBatterie.enParallele}`,
  );
  y = drawKeyValueTable(doc, y, [
    ['Mode de décision', results.optimisationBatterie.mode === 'strict' ? 'Strict' : results.optimisationBatterie.mode === 'manuel' ? 'Manuel' : 'Optimisé'],
    ['Autonomie souhaitée (jours)', `${state.batterieParams.autonomieJours} jour${state.batterieParams.autonomieJours > 1 ? 's' : ''}`],
    ['Profondeur de décharge (DcD)', formatNumber(state.batterieParams.dod)],
    ['Rendement batterie', formatNumber(state.batterieParams.rendementBatterie)],
    ['Énergie nécessaire', `${results.besoinBatterie.energieBatterieKWh.toFixed(2)} kWh`],
    ['Capacité nécessaire', `${results.besoinBatterie.capaciteAh.toFixed(0)} Ah`],
    ['Batterie', `${state.batterie.technologie} - ${state.batterie.tensionNominale} V / ${state.batterie.capaciteAh} Ah`],
    ['Configuration', results.configBatterie.totalBatteries > 0 ? `${results.configBatterie.enSerie}S × ${results.configBatterie.enParallele}P = ${results.configBatterie.totalBatteries} batterie(s), ${results.configBatterie.tensionTotale} V, ${results.configBatterie.capaciteTotaleAh.toFixed(0)} Ah` : '—'],
    ['Capacité installée', `${results.configBatterie.capaciteTotaleAh.toFixed(1)} Ah`],
    ['Déficit / surplus', selectedBatteryOption ? `${selectedBatteryOption.deficitAh > 0 ? `Déficit ${selectedBatteryOption.deficitAh.toFixed(1)} Ah` : `Surplus ${selectedBatteryOption.surplusAh.toFixed(1)} Ah`} (${selectedBatteryOption.ecartPourcent > 0 ? '+' : ''}${selectedBatteryOption.ecartPourcent.toFixed(2)} %)` : 'Non disponible'],
    ['Couverture de capacité', selectedBatteryOption ? `${selectedBatteryOption.couverturePourcent.toFixed(2)} %` : 'Non disponible'],
    ['Autonomie demandée', selectedBatteryOption ? formatDurationDays(selectedBatteryOption.autonomieDemandeeJours) : 'Non disponible'],
    ['Autonomie estimée', selectedBatteryOption ? formatDurationDays(selectedBatteryOption.autonomieEstimeeJours) : 'Non disponible'],
    ['Diagnostic', selectedBatteryOption?.diagnostic ?? 'Non disponible'],
    ['Décision déficit', selectedBatteryOption?.deficitAh ? (results.optimisationBatterie.deficitAccepte ? 'Accepté explicitement par l’utilisateur' : 'Non accepté — validation requise') : 'Sans objet'],
    ['Recommandation', selectedBatteryOption?.recommandation ?? 'Données insuffisantes pour produire une recommandation.'],
  ]);
  y = ensureSectionSpace(doc, y + 13, 140);
  y = drawSection(doc, "5. Dimensionnement de l'onduleur et du contrôleur", y);
  y = drawKeyValueTable(doc, y, [
    ['Puissance totale nominale', `${(results.onduleur.puissanceContinueW / 1000).toFixed(2)} kW`],
    ['Puissance totale de démarrage', results.onduleur.puissanceDemarrageConnue ? `${(results.onduleur.puissanceDemarrageTotaleW / 1000).toFixed(2)} kW` : 'Non renseignée'],
    ['Marge de dimensionnement (%)', `${state.onduleurParams.margePourcent} %`],
    ['Puissance minimale recommandée', `${(results.onduleur.puissanceMinRecommandeeW / 1000).toFixed(2)} kW`],
    ['Onduleur choisi', state.onduleurChoisi ? `${state.onduleurChoisi.manufacturer} ${state.onduleurChoisi.model}` : 'À compléter'],
    ['Charges à démarrage important signalées', results.onduleur.aChargesDemarrage ? 'Oui' : 'Non'],
    ['Type de contrôleur', state.regulateurParams.type],
    ['Marge de dimensionnement (%)', `${state.regulateurParams.margePourcent} %`],
    ['Courant recommandé', `${results.regulateur.courantAvecMargeA.toFixed(1)} A`],
    ['Contrôleur choisi', state.regulateurChoisi ? `${state.regulateurChoisi.manufacturer} ${state.regulateurChoisi.model}` : 'À compléter'],
    ['Calibre choisi', `${state.regulateurParams.calibreChoisi} A`],
  ]);

  y = ensureSectionSpace(doc, y + 13, 95);
  y = drawSection(doc, '6. Câblage et protection DC', y);
  y = drawKeyValueTable(doc, y, [
    ['Longueur aller (m)', `${state.cablage.longueurAllerM} m`],
    ['Câble PV', state.cableChoisi ? `${state.cableChoisi.manufacturer} ${state.cableChoisi.model} (${state.cableChoisi.crossSectionMm2} mm²)` : 'À compléter'],
    ['Chute de tension', results.chuteDeTension ? `${results.chuteDeTension.chutePourcent.toFixed(2)} % (${results.chuteDeTension.chuteVoltsV.toFixed(2)} V)` : '—'],
    ['Calibre protection recommandé', `${results.calibreProtectionRecommandeeA.toFixed(1)} A`],
    ['Protection DC', state.protectionChoisie ? `${state.protectionChoisie.manufacturer} ${state.protectionChoisie.model}` : 'À compléter'],
  ]);

  if (edits?.technicalNotes || edits?.conclusion) doc.setProperties({ subject: [edits.technicalNotes, edits.conclusion].filter(Boolean).join(' ') });
  for (let page = 1; page <= doc.getNumberOfPages(); page += 1) { doc.setPage(page); drawFooter(doc, page, brand.companyName); }
  const filename = `rapport-dimensionnement-${(state.info.nomProjet || 'projet').replace(/\s+/g, '-').toLowerCase()}.pdf`;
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

  // Keep a durable copy when the Android version permits access to Documents.
  // Sharing uses Cache because it reliably produces a shareable content URI
  // across Android WebView versions and does not require storage permissions.
  try {
    await Filesystem.writeFile({
      path: `EnerTech/${filename}`,
      data: base64,
      directory: Directory.Documents,
      recursive: true,
    });
  } catch {
    // The shareable cache copy is sufficient when Documents is restricted.
  }

  await Share.share({
    title: 'Rapport EnerTech',
    text: 'Rapport de dimensionnement photovoltaïque',
    files: [cached.uri],
    dialogTitle: 'Partager ou enregistrer le rapport PDF',
  });
}

function drawHeader(doc: jsPDF, state: ProjectState, branding: ReportBranding | undefined, edits: ReportEdits | undefined, brand: { companyName: string; address: string; phone: string; email: string }, date: string) {
  const leftX = LEFT + 63;
  const rightX = RIGHT - 63;
  const leftMaxW = 198;
  const rightMaxW = 175;

  doc.setFont('helvetica', 'bold'); doc.setFontSize(13);
  const companyLines = doc.splitTextToSize(brand.companyName, leftMaxW);

  doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
  const contactLine = [brand.address, brand.phone].filter(Boolean).join(' | ');
  const contactLines = contactLine ? doc.splitTextToSize(contactLine, leftMaxW) : [];
  const emailLines = brand.email ? doc.splitTextToSize(brand.email, leftMaxW) : [];

  doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5);
  const titleLines = doc.splitTextToSize(edits?.title || 'RAPPORT DE DIMENSIONNEMENT', rightMaxW);

  doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
  const subtitleLines = doc.splitTextToSize('Installation photovoltaïque autonome', rightMaxW);
  const metaLines = doc.splitTextToSize(`Généré le ${date} | Architecture : ${state.info.architectureSysteme}`, rightMaxW);

  const leftBlockH = companyLines.length * 15 + (contactLines.length > 0 ? 3 + contactLines.length * 11 : 0) + (emailLines.length > 0 ? 1 + emailLines.length * 11 : 0);
  const rightBlockH = titleLines.length * 12 + 3 + subtitleLines.length * 11 + 2 + metaLines.length * 11;
  const headerH = Math.max(88, Math.max(leftBlockH, rightBlockH) + 28);
  const logoY = (headerH - 51) / 2;

  doc.setFillColor(FOREST); doc.rect(0, 0, PAGE_W, headerH, 'F');
  drawLogoSlot(doc, LEFT, logoY, 51, 51, branding?.logoDataUrl, 'LOGO');
  drawLogoSlot(doc, RIGHT - 51, logoY, 51, 51, ENERTECH_FULL_LOGO_BASE64, 'ENERTECH');

  doc.setTextColor('#FFFFFF');
  let ly = (headerH - leftBlockH) / 2 + 11;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(13);
  doc.text(companyLines, leftX, ly);
  ly += companyLines.length * 15;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
  if (contactLines.length > 0) {
    ly += 1;
    doc.text(contactLines, leftX, ly);
    ly += contactLines.length * 11;
  }
  if (emailLines.length > 0) {
    ly += 1;
    doc.text(emailLines, leftX, ly);
  }

  let ry = (headerH - rightBlockH) / 2 + 9;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5);
  doc.text(titleLines, rightX, ry, { align: 'right' });
  ry += titleLines.length * 12 + 2;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
  doc.text(subtitleLines, rightX, ry, { align: 'right' });
  ry += subtitleLines.length * 11 + 1;
  doc.text(metaLines, rightX, ry, { align: 'right' });

  doc.setFillColor('#D9DEDB'); doc.rect(0, headerH, PAGE_W, 4, 'F');
  return headerH + 22;
}

function drawLogoSlot(doc: jsPDF, x: number, y: number, w: number, h: number, dataUrl: string | undefined, label: string) {
  doc.setFillColor('#FFFFFF'); doc.roundedRect(x, y, w, h, 5, 5, 'F');
  if (dataUrl) { doc.addImage(dataUrl, dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG', x + 5, y + 5, w - 10, h - 10); }
  else { doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(FOREST); doc.text(label, x + w / 2, y + h / 2 + 3, { align: 'center' }); }
}

function drawSummary(doc: jsPDF, state: ProjectState, results: Results, y: number) {
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(FOREST); doc.text('Synthèse du dimensionnement', LEFT, y);
  const top = y + 9; const cardW = CONTENT_W / 4; const h = 50;
  const cards = [[`${(results.bilan.energieJourWh / 1000).toFixed(2)} kWh`, 'Consommation', 'journalière'], [`${(results.dimensionnementPanneaux.puissanceInstalleeW / 1000).toFixed(2)} kWc`, 'Puissance PV', 'installée'], [`${results.configBatterie.tensionTotale || '—'} V / ${results.configBatterie.capaciteTotaleAh ? results.configBatterie.capaciteTotaleAh.toFixed(0) : '—'} Ah`, `Batterie ${state.batterie.technologie}`, results.configBatterie.totalBatteries ? `(${results.configBatterie.enSerie} × ${state.batterie.tensionNominale} V en série)` : ''], [`${results.regulateur.courantAvecMargeA.toFixed(0)} A`, 'Calibre du', 'contrôleur MPPT']];
  cards.forEach(([value, line1, line2], i) => { const x = LEFT + i * cardW; doc.setFillColor(SUMMARY_PALE); doc.rect(x, top, cardW, h, 'F'); doc.setDrawColor('#FFFFFF'); doc.setLineWidth(0.7); if (i > 0) doc.line(x, top, x, top + h); doc.setFont('helvetica', 'bold'); doc.setFontSize(i === 2 ? 13 : 15); doc.setTextColor(FOREST); doc.text(value, x + cardW / 2, top + 21, { align: 'center' }); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(TEXT); doc.text(line1, x + cardW / 2, top + 35, { align: 'center' }); if (line2) doc.text(line2, x + cardW / 2, top + 44, { align: 'center' }); });
  return top + h;
}

function drawSection(doc: jsPDF, title: string, y: number) { doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(FOREST); doc.text(title, LEFT, y); doc.setDrawColor(FOREST); doc.setLineWidth(1); doc.line(LEFT, y + 7, RIGHT, y + 7); return y + 14; }

function drawKeyValueTable(doc: jsPDF, startY: number, rows: Cell[][]) {
  autoTable(doc, { startY, margin: { left: LEFT, right: PAGE_W - RIGHT }, tableWidth: CONTENT_W, theme: 'plain', body: rows, styles: { font: 'helvetica', fontSize: 9, textColor: TEXT, cellPadding: { top: 4, right: 6, bottom: 4, left: 6 }, lineColor: BORDER, lineWidth: 0.35, valign: 'middle' }, columnStyles: { 0: { cellWidth: 230, halign: 'left' }, 1: { cellWidth: CONTENT_W - 230, halign: 'right', fontStyle: 'bold', textColor: INK } }, alternateRowStyles: { fillColor: PALE }, didParseCell: (data) => { if (data.section === 'body' && data.column.index === 1 && String(data.cell.raw).toLowerCase().includes('compléter')) { data.cell.styles.fontStyle = 'italic'; data.cell.styles.textColor = PLACEHOLDER; } } });
  return (doc as any).lastAutoTable.finalY;
}

function ensureSectionSpace(doc: jsPDF, y: number, minimum: number) {
  if (y + minimum > PAGE_H - 40) {
    doc.addPage();
    return 54;
  }
  return y;
}

function drawFooter(doc: jsPDF, page: number, companyName: string) { const y = PAGE_H - 28; doc.setDrawColor(BORDER); doc.setLineWidth(0.5); doc.line(LEFT, y - 8, RIGHT, y - 8); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor('#666666'); doc.text(`${companyName} - Rapport de dimensionnement`, LEFT, y); doc.text(`Page ${page}`, RIGHT, y, { align: 'right' }); }
function formatNumber(value: number) { return Number.isInteger(value) ? `${value}` : value.toFixed(2).replace('.', ','); }

function formatDurationDays(days: number | null) {
  if (days === null || !Number.isFinite(days) || days < 0) return 'Non disponible';
  const minutes = Math.round(days * 24 * 60);
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}

