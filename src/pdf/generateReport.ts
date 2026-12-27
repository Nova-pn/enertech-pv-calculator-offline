import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { ProjectState } from '../types';
import type { Results } from '../engine/useResults';
import { energieQuotidienneAppareil } from '../engine/calculations';
import type { Language } from '../i18n';
import type { ReportBranding } from '../lib/branding';
import type { ReportEdits } from '../lib/reportEdits';
import { ENERTECH_FULL_LOGO_BASE64 } from '../assets/logo/logoBase64';
import { buildBatteryReportWarning } from '../engine/batteryOptimization';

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

  drawHeader(doc, state, branding, edits, brand, date);
  let y = 108;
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
    body: state.appareils.map((a) => [a.nom, `${a.puissanceW}`, a.puissanceDemarrageW !== null && Number.isFinite(a.puissanceDemarrageW) ? `${a.puissanceDemarrageW}` : 'Non renseignée', `${a.quantite}`, `${a.heuresParJour}`, `${a.coefficient}`, energieQuotidienneAppareil(a).toFixed(0)]),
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
  const selectedBatteryWarning = buildBatteryReportWarning(selectedBatteryOption, results.configBatterie.compatible, results.configBatterie.raisons, results.optimisationBatterie.deficitAccepte);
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
  y += 8;
  if (selectedBatteryWarning.startsWith('AVERTISSEMENT')) {
    const warningLines = doc.splitTextToSize(selectedBatteryWarning, CONTENT_W - 20);
    const warningHeight = 16 + warningLines.length * 11;
    y = ensureSectionSpace(doc, y, warningHeight);
    doc.setFillColor('#FFF0E8'); doc.rect(LEFT, y, CONTENT_W, warningHeight, 'F');
    doc.setDrawColor('#B54708'); doc.setLineWidth(2); doc.line(LEFT, y, LEFT, y + warningHeight);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor('#8A2C0D'); doc.text(warningLines, LEFT + 10, y + 13);
    y += warningHeight + 8;
  }
  y = ensureSectionSpace(doc, y, 90);
  y = drawSection(doc, 'Comparaison des configurations batteries', y);
  autoTable(doc, {
    startY: y, margin: { left: LEFT, right: PAGE_W - RIGHT }, tableWidth: CONTENT_W, theme: 'plain',
    head: [['Référence', 'Parc', 'V', 'Ah', 'Couverture', 'Écart', 'Autonomie', 'Coût', 'Diagnostic']],
    body: results.analyseParcBatterie.configurations.map((option) => [
      option.reference,
      `${option.configuration.totalBatteries} (${option.configuration.enSerie}S×${option.configuration.enParallele}P)`,
      `${option.configuration.tensionTotale}`,
      `${option.configuration.capaciteTotaleAh.toFixed(1)}`,
      `${option.couverturePourcent.toFixed(1)} %`,
      `${option.ecartPourcent > 0 ? '+' : ''}${option.ecartPourcent.toFixed(1)} %`,
      formatDurationDays(option.autonomieEstimeeJours),
      option.coutTotal === null ? 'N/D' : option.coutTotal.toFixed(0),
      option.contraintes.length > 0 ? `Bloquée : ${option.contraintes.join(' ')}` : option.diagnostic,
    ]),
    styles: { font: 'helvetica', fontSize: 6.4, textColor: TEXT, cellPadding: 3, lineColor: BORDER, lineWidth: 0.3, valign: 'middle' },
    headStyles: { fillColor: FOREST, textColor: '#FFFFFF', fontStyle: 'bold', halign: 'center' },
    alternateRowStyles: { fillColor: PALE },
    columnStyles: { 0: { cellWidth: 107 }, 1: { cellWidth: 55 }, 2: { cellWidth: 23 }, 3: { cellWidth: 36 }, 4: { cellWidth: 49 }, 5: { cellWidth: 38 }, 6: { cellWidth: 56 }, 7: { cellWidth: 35 }, 8: { cellWidth: 78 } },
    didParseCell: (data) => { if (data.section === 'body' && data.column.index === 8 && String(data.cell.raw).toLowerCase().includes('déficit')) { data.cell.styles.textColor = '#B42318'; data.cell.styles.fontStyle = 'bold'; } },
  });
  y = (doc as any).lastAutoTable.finalY + 12;
  y = ensureSectionSpace(doc, y, 185);
  y = drawSection(doc, 'Comparaison des autonomies estimées', y);
  y = drawBatteryAutonomyChart(doc, results.analyseParcBatterie.configurations, selectedBatteryOption, results.analyseParcBatterie.recommandee, y);

  y = drawSection(doc, "5. Dimensionnement de l'onduleur et du contrôleur", y + 13);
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

  y = drawSection(doc, '6. Câblage et protection DC', y + 13);
  y = drawKeyValueTable(doc, y, [
    ['Longueur aller (m)', `${state.cablage.longueurAllerM} m`],
    ['Câble PV', state.cableChoisi ? `${state.cableChoisi.manufacturer} ${state.cableChoisi.model} (${state.cableChoisi.crossSectionMm2} mm²)` : 'À compléter'],
    ['Chute de tension', results.chuteDeTension ? `${results.chuteDeTension.chutePourcent.toFixed(2)} % (${results.chuteDeTension.chuteVoltsV.toFixed(2)} V)` : '—'],
    ['Calibre protection recommandé', `${results.calibreProtectionRecommandeeA.toFixed(1)} A`],
    ['Protection DC', state.protectionChoisie ? `${state.protectionChoisie.manufacturer} ${state.protectionChoisie.model}` : 'À compléter'],
  ]);
  y += 12;
  doc.setFillColor(PALE); doc.rect(LEFT, y, CONTENT_W, 34, 'F'); doc.setFillColor(FOREST); doc.rect(LEFT, y, 3, 34, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(FOREST); doc.text('Avertissement.', LEFT + 9, y + 14);
  doc.setFont('helvetica', 'normal'); doc.setTextColor(TEXT); doc.text(doc.splitTextToSize('Ce rapport présente le dimensionnement de l’installation selon les données saisies. Une vérification par un professionnel qualifié reste recommandée avant toute installation.', CONTENT_W - 82), LEFT + 72, y + 14);

  y = ensureSectionSpace(doc, y + 48, 150);
  y = drawSection(doc, '7. Simulation mensuelle et hypothèses', y);
  autoTable(doc, { startY: y, margin: { left: LEFT, right: PAGE_W - RIGHT }, tableWidth: CONTENT_W, theme: 'plain', head: [['Mois', 'HSP', 'Consommation (kWh)', 'Production PV (kWh)', 'Surplus', 'Déficit']], body: results.simulationMensuelle.rows.map((row) => [row.label, row.hsp.toFixed(2), (row.consumptionWh / 1000).toFixed(1), (row.pvProductionWh / 1000).toFixed(1), (row.surplusWh / 1000).toFixed(1), (row.deficitWh / 1000).toFixed(1)]), styles: { font: 'helvetica', fontSize: 7.5, textColor: TEXT, cellPadding: 3, lineColor: BORDER, lineWidth: 0.3 }, headStyles: { fillColor: FOREST, textColor: '#FFFFFF' }, alternateRowStyles: { fillColor: PALE } });
  y = (doc as any).lastAutoTable.finalY + 10;
  y = drawKeyValueTable(doc, y, [['Couverture solaire', `${(results.simulationMensuelle.solarCoverageRate * 100).toFixed(0)} %`], ['Autoconsommation PV', `${(results.simulationMensuelle.selfConsumptionRate * 100).toFixed(0)} %`], ['Surplus annuel', `${(results.simulationMensuelle.annualSurplusWh / 1000).toFixed(1)} kWh`], ['Déficit annuel', `${(results.simulationMensuelle.annualDeficitWh / 1000).toFixed(1)} kWh`], ['Hypothèse', 'Profil HSP relatif modifiable ; ne constitue pas une prévision météo locale']]);
  y = ensureSectionSpace(doc, y + 14, 100);
  y = drawSection(doc, '8. Analyse économique indicative', y);
  y = drawKeyValueTable(doc, y, [['Investissement initial', `${state.economie.investissementInitial}`], ['Économie annuelle estimée', `${results.analyseEconomique.annualSavings.toFixed(0)}`], ['Retour simple', results.analyseEconomique.simplePaybackYears === null ? 'Non disponible' : `${results.analyseEconomique.simplePaybackYears.toFixed(1)} ans`], ['VAN', results.analyseEconomique.npv === null ? 'Non disponible' : results.analyseEconomique.npv.toFixed(0)], ['CO₂ évité / an', `${results.analyseEconomique.co2AvoidedKgPerYear.toFixed(0)} kg`]]);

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
  doc.setFillColor(FOREST); doc.rect(0, 0, PAGE_W, 86, 'F');
  drawLogoSlot(doc, LEFT, 18, 51, 51, branding?.logoDataUrl, 'LOGO'); drawLogoSlot(doc, RIGHT - 51, 18, 51, 51, ENERTECH_FULL_LOGO_BASE64, 'ENERTECH');
  doc.setTextColor('#FFFFFF'); doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text(brand.companyName, LEFT + 65, 35);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.text(`${brand.address} | ${brand.phone} | ${brand.email}`, LEFT + 65, 50);
  const rightX = RIGHT - 65; doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.text(edits?.title || 'RAPPORT DE DIMENSIONNEMENT', rightX, 27, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.text('Installation photovoltaïque autonome', rightX, 42, { align: 'right' }); doc.text(`Généré le ${date} | Architecture : ${state.info.architectureSysteme}`, rightX, 57, { align: 'right' });
  doc.setFillColor('#D9DEDB'); doc.rect(0, 86, PAGE_W, 4, 'F');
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

function drawBatteryAutonomyChart(
  doc: jsPDF,
  configurations: Results['analyseParcBatterie']['configurations'],
  selected: Results['analyseParcBatterie']['configurations'][number] | undefined,
  recommended: Results['analyseParcBatterie']['configurations'][number] | null,
  y: number,
) {
  const compared: Results['analyseParcBatterie']['configurations'] = [];
  const add = (option: Results['analyseParcBatterie']['configurations'][number] | null | undefined) => {
    if (option && option.autonomieEstimeeJours !== null && !compared.some((entry) => entry.id === option.id) && compared.length < 5) compared.push(option);
  };
  add(selected);
  add(recommended);
  configurations
    .filter((option) => option.autonomieEstimeeJours !== null && option.contraintes.length === 0)
    .sort((a, b) => Math.abs(a.ecartAh) - Math.abs(b.ecartAh) || a.configuration.totalBatteries - b.configuration.totalBatteries)
    .forEach(add);

  if (compared.length === 0) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(TEXT);
    doc.text('Graphique indisponible : données suffisantes pour estimer l’autonomie non disponibles.', LEFT, y + 10);
    return y + 22;
  }
  const requestedHours = compared[0].autonomieDemandeeJours * 24;
  const rows = [
    { label: 'Demandée', hours: requestedHours, color: FOREST },
    ...compared.map((option) => ({
      label: `${option.id === selected?.id ? 'Sélection' : option.id === recommended?.id ? 'Recommandée' : 'Option'} · ${option.configuration.enSerie}S×${option.configuration.enParallele}P`,
      hours: (option.autonomieEstimeeJours ?? 0) * 24,
      color: option.id === selected?.id ? '#1F4D2E' : option.id === recommended?.id ? '#B07A20' : '#6B8E73',
    })),
  ];
  const maxHours = Math.max(...rows.map((row) => row.hours), 1);
  const barX = LEFT + 99;
  const barW = CONTENT_W - 178;
  rows.forEach((row, index) => {
    const rowY = y + 10 + index * 21;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(TEXT); doc.text(row.label, LEFT, rowY + 9);
    doc.setFillColor('#E8F0EA'); doc.roundedRect(barX, rowY, barW, 12, 3, 3, 'F');
    doc.setFillColor(row.color); doc.roundedRect(barX, rowY, Math.max(1, barW * Math.min(1, row.hours / maxHours)), 12, 3, 3, 'F');
    doc.setFont('helvetica', 'bold'); doc.setTextColor(INK); doc.text(formatDurationDays(row.hours / 24), RIGHT, rowY + 9, { align: 'right' });
  });
  doc.setFont('helvetica', 'italic'); doc.setFontSize(7.5); doc.setTextColor(TEXT);
  const hasManufacturerData = compared.some((option) => option.autonomieEstimation === 'fiche-fabricant');
  const noteLines = doc.splitTextToSize(`${hasManufacturerData ? 'Autonomie catalogue quand documentée; sinon estimation proportionnelle.' : 'Estimations proportionnelles basées sur les hypothèses saisies.'} Non garanties; shortlist de 5 configurations maximum.`, CONTENT_W);
  const noteY = y + 16 + rows.length * 21;
  doc.text(noteLines, LEFT, noteY);
  return noteY + 5 + noteLines.length * 7;
}
