export interface FinancialParameters {
  investissementInitial: number;
  tarifAchatKwh: number;
  tarifInjectionKwh: number;
  maintenanceAnnuellePourcent: number;
  coutRemplacement: number;
  anneeRemplacement: number;
  dureeAnalyseAnnees: number;
  tauxActualisationPourcent: number;
  facteurCo2KgParKwh: number;
}

export interface FinancialScenario extends FinancialParameters {
  nom: string;
}

export interface FinancialAnalysis {
  available: boolean;
  annualConsumptionKWh: number;
  annualProductionKWh: number;
  annualSurplusKWh: number;
  annualDeficitKWh: number;
  annualSavings: number;
  annualMaintenance: number;
  simplePaybackYears: number | null;
  npv: number | null;
  lcoe: number | null;
  co2AvoidedKgPerYear: number;
  cumulativeCashflow: number[];
}

const nonNegative = (value: number) => Number.isFinite(value) && value >= 0 ? value : 0;
const positiveInt = (value: number, fallback: number) => Number.isFinite(value) && value > 0 ? Math.round(value) : fallback;

export function analyserEconomie(input: {
  annualConsumptionWh: number;
  annualProductionWh: number;
  annualSurplusWh: number;
  annualDeficitWh: number;
  parameters: FinancialParameters;
}): FinancialAnalysis {
  const p = input.parameters;
  const annualConsumptionKWh = nonNegative(input.annualConsumptionWh) / 1000;
  const annualProductionKWh = nonNegative(input.annualProductionWh) / 1000;
  const annualSurplusKWh = nonNegative(input.annualSurplusWh) / 1000;
  const annualDeficitKWh = nonNegative(input.annualDeficitWh) / 1000;
  const investment = nonNegative(p.investissementInitial);
  const tariff = nonNegative(p.tarifAchatKwh);
  const injection = nonNegative(p.tarifInjectionKwh);
  const maintenance = investment * nonNegative(p.maintenanceAnnuellePourcent) / 100;
  const annualSavings = Math.max(0, annualConsumptionKWh - annualDeficitKWh) * tariff + annualSurplusKWh * injection;
  const years = Math.min(50, positiveInt(p.dureeAnalyseAnnees, 20));
  const discount = Math.max(0, nonNegative(p.tauxActualisationPourcent) / 100);
  const replacementYear = Math.round(nonNegative(p.anneeRemplacement));
  const replacement = nonNegative(p.coutRemplacement);
  const cashflows: number[] = [-investment];
  let npv = -investment;
  let cumulative = -investment;
  const cumulativeCashflow = [cumulative];
  for (let year = 1; year <= years; year += 1) {
    const replacementCost = replacementYear === year ? replacement : 0;
    const net = annualSavings - maintenance - replacementCost;
    cumulative += net;
    cashflows.push(net);
    cumulativeCashflow.push(cumulative);
    npv += net / Math.pow(1 + discount, year);
  }
  const paybackIndex = cumulativeCashflow.findIndex((value, index) => index > 0 && value >= 0);
  const simplePaybackYears = investment > 0 && paybackIndex > 0 ? paybackIndex - 1 + Math.abs(cumulativeCashflow[paybackIndex - 1]) / Math.max(1, cashflows[paybackIndex]) : null;
  const discountedEnergyKWh = Array.from({ length: years }, (_, index) => annualProductionKWh / Math.pow(1 + discount, index + 1)).reduce((a, b) => a + b, 0);
  const discountedMaintenance = Array.from({ length: years }, (_, index) => maintenance / Math.pow(1 + discount, index + 1)).reduce((a, b) => a + b, 0);
  const discountedReplacement = replacementYear >= 1 && replacementYear <= years ? replacement / Math.pow(1 + discount, replacementYear) : 0;
  const lcoe = discountedEnergyKWh > 0 ? (investment + discountedMaintenance + discountedReplacement) / discountedEnergyKWh : null;
  return {
    available: investment > 0 && (tariff > 0 || injection > 0),
    annualConsumptionKWh,
    annualProductionKWh,
    annualSurplusKWh,
    annualDeficitKWh,
    annualSavings,
    annualMaintenance: maintenance,
    simplePaybackYears,
    npv: investment > 0 ? npv : null,
    lcoe,
    co2AvoidedKgPerYear: Math.max(0, annualConsumptionKWh - annualDeficitKWh) * nonNegative(p.facteurCo2KgParKwh),
    cumulativeCashflow,
  };
}

export function comparerScenarios(baseInput: Omit<Parameters<typeof analyserEconomie>[0], 'parameters'>, scenarios: FinancialScenario[]) {
  return scenarios.map((scenario) => ({ scenario: scenario.nom, analyse: analyserEconomie({ ...baseInput, parameters: scenario }) }));
}
