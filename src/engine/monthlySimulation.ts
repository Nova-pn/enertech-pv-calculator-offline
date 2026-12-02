import type { Appareil, ParametresSolaires } from '../types';

export const MONTH_LABELS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
export const DAYS_BY_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export interface MonthlySimulationInput {
  appareils: Appareil[];
  puissancePvW: number;
  solaire: ParametresSolaires;
  energieBatterieUtilisableWh?: number;
}

export interface MonthlyRow {
  month: number;
  label: string;
  days: number;
  hsp: number;
  consumptionWh: number;
  pvProductionWh: number;
  directSolarWh: number;
  batteryChargeWh: number;
  batteryDischargeWh: number;
  surplusWh: number;
  deficitWh: number;
  batteryStateWh: number;
}

export interface MonthlySimulationResult {
  rows: MonthlyRow[];
  annualConsumptionWh: number;
  annualProductionWh: number;
  annualDirectSolarWh: number;
  annualSurplusWh: number;
  annualDeficitWh: number;
  selfConsumptionRate: number;
  solarCoverageRate: number;
  lossesWh: number;
}

const safe = (value: number | undefined, fallback = 0) => Number.isFinite(value) && (value as number) >= 0 ? value as number : fallback;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function orientationFactor(solaire: ParametresSolaires): number {
  const azimuth = Number.isFinite(solaire.azimutDeg) ? solaire.azimutDeg : 0;
  const tilt = Number.isFinite(solaire.inclinaisonDeg) ? solaire.inclinaisonDeg : 25;
  // Approximation pédagogique : 1.0 est le plein sud (azimut 0), inclinaison proche de 25°.
  const azimuthFactor = 0.82 + 0.18 * Math.max(0, Math.cos((azimuth * Math.PI) / 180));
  const tiltFactor = 1 - Math.min(0.12, Math.abs(tilt - 25) * 0.0025);
  const shadeFactor = 1 - clamp(safe(solaire.ombragePourcent) / 100, 0, 0.95);
  return azimuthFactor * tiltFactor * shadeFactor;
}

export function simulerProductionMensuelle(input: MonthlySimulationInput): MonthlySimulationResult {
  const dailyConsumptionWh = input.appareils.reduce((sum, appareil) => {
    const power = safe(appareil.puissanceW);
    const quantity = safe(appareil.quantite);
    const hours = clamp(safe(appareil.heuresParJour), 0, 24);
    const coefficient = safe(appareil.coefficient, 1);
    return sum + power * quantity * hours * coefficient;
  }, 0);
  const pvPowerW = safe(input.puissancePvW);
  const efficiency = clamp(safe(input.solaire.rendementGlobal), 0, 1);
  const usableBattery = safe(input.energieBatterieUtilisableWh);
  const factors = input.solaire.profilMensuelHsp?.length === 12 ? input.solaire.profilMensuelHsp : Array(12).fill(1);
  const consumptionFactors = input.solaire.profilConsommationMensuel?.length === 12 ? input.solaire.profilConsommationMensuel : Array(12).fill(1);
  const orientation = orientationFactor(input.solaire);
  let batteryStateWh = 0;
  const rows = MONTH_LABELS.map((label, index) => {
    const days = DAYS_BY_MONTH[index];
    const hsp = safe(input.solaire.hsp) * clamp(safe(factors[index], 1), 0, 3);
    const consumptionWh = dailyConsumptionWh * days * clamp(safe(consumptionFactors[index], 1), 0, 3);
    const pvProductionWh = pvPowerW * hsp * days * efficiency * orientation;
    const directSolarWh = Math.min(consumptionWh, pvProductionWh);
    const batteryChargeWh = Math.min(Math.max(0, pvProductionWh - directSolarWh), Math.max(0, usableBattery - batteryStateWh));
    batteryStateWh += batteryChargeWh;
    const remainingLoadWh = Math.max(0, consumptionWh - directSolarWh);
    const batteryDischargeWh = Math.min(remainingLoadWh, batteryStateWh);
    batteryStateWh -= batteryDischargeWh;
    const deficitWh = Math.max(0, remainingLoadWh - batteryDischargeWh);
    const surplusWh = Math.max(0, pvProductionWh - directSolarWh - batteryChargeWh);
    return { month: index + 1, label, days, hsp, consumptionWh, pvProductionWh, directSolarWh, batteryChargeWh, batteryDischargeWh, surplusWh, deficitWh, batteryStateWh };
  });
  const sum = (key: keyof MonthlyRow) => rows.reduce((total, row) => total + (typeof row[key] === 'number' ? row[key] as number : 0), 0);
  const annualConsumptionWh = sum('consumptionWh');
  const annualProductionWh = sum('pvProductionWh');
  const annualDirectSolarWh = sum('directSolarWh') + sum('batteryDischargeWh');
  return {
    rows,
    annualConsumptionWh,
    annualProductionWh,
    annualDirectSolarWh,
    annualSurplusWh: sum('surplusWh'),
    annualDeficitWh: sum('deficitWh'),
    selfConsumptionRate: annualProductionWh > 0 ? clamp((annualProductionWh - sum('surplusWh')) / annualProductionWh, 0, 1) : 0,
    solarCoverageRate: annualConsumptionWh > 0 ? clamp(annualDirectSolarWh / annualConsumptionWh, 0, 1) : 0,
    lossesWh: Math.max(0, annualProductionWh - annualDirectSolarWh - sum('surplusWh')),
  };
}
