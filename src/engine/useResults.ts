import { useMemo } from 'react';
import type { ProjectState } from '../types';
import {
  calculerBilan,
  calculerPuissancePV,
  calculerNombrePanneaux,
  trouverConfigurationSeriParallele,
  construireConfigurationPVManuelle,
  calculerBesoinBatterie,
  trouverConfigurationBatterie,
  calculerOnduleur,
  calculerRegulateur,
  calculerRegulateurPWM,
  calculerChuteDeTension,
  calculerCalibreProtection,
  construireAvertissements,
} from './calculations';
import { parseVoltageRange } from '../data/catalog';
import { batteryCatalog, inverterCatalog, regulatorCatalog } from '../data/catalog';
import { selectionnerBatterieAutomatique, selectionnerOnduleurAutomatique, selectionnerRegulateurAutomatique } from './automaticSizing';
import { simulerProductionMensuelle } from './monthlySimulation';
import { analyserEconomie } from './financialAnalysis';

export function useResults(state: ProjectState) {
  return useMemo(() => {
    const tensionSysteme = Number(state.info.tensionSysteme);

    const bilan = calculerBilan(state.appareils);
    const puissancePvW = calculerPuissancePV(bilan.energieJourWh, state.solaire.hsp, state.solaire.rendementGlobal);
    const dimensionnementPanneaux = calculerNombrePanneaux(puissancePvW, state.panneau);
    const mpptRange = parseVoltageRange(state.onduleurChoisi?.mpptVoltageRange);
    const limites = state.info.architectureSysteme === 'Hybride' && state.onduleurChoisi
      ? {
          ...state.limites,
          tensionPvMax: state.onduleurChoisi.maxDcVoltage ?? state.limites.tensionPvMax,
          tensionMpptMin: mpptRange?.min ?? state.limites.tensionMpptMin,
          tensionMpptMax: mpptRange?.max ?? state.limites.tensionMpptMax,
          courantPvMax: state.onduleurChoisi.maxShortCircuitCurrent ?? state.limites.courantPvMax,
        }
      : state.limites;
    const configPV = state.configurationPVManuelle
      ? construireConfigurationPVManuelle(state.panneau, state.configurationPVManuelle.enSerie, state.configurationPVManuelle.enParallele, limites)
      : trouverConfigurationSeriParallele(state.panneau, dimensionnementPanneaux.nombrePanneaux, limites);
    const besoinBatterie = calculerBesoinBatterie(bilan.energieJourWh, state.batterieParams, tensionSysteme);
    const configBatterie = trouverConfigurationBatterie(state.batterie, besoinBatterie.capaciteAh, tensionSysteme);
    const onduleur = calculerOnduleur(state.appareils, state.onduleurParams.margePourcent);

    const courantIscChampA = configPV.enParallele * state.panneau.isc;

    const regulateur =
      state.regulateurParams.type === 'PWM'
        ? calculerRegulateurPWM(courantIscChampA, state.regulateurParams.margePourcent, state.regulateurParams.calibreChoisi)
        : calculerRegulateur(
            dimensionnementPanneaux.puissanceInstalleeW,
            tensionSysteme,
            state.regulateurParams.margePourcent,
            state.regulateurParams.calibreChoisi
          );

    const chuteDeTension = state.cableChoisi
      ? calculerChuteDeTension(
          state.cablage.longueurAllerM,
          courantIscChampA,
          state.cableChoisi.resistanceOhmPerKm,
          configPV.vmpChamp || tensionSysteme,
          state.cablage.chuteTensionMaxPourcent
        )
      : null;

    const calibreProtectionCalc = calculerCalibreProtection(courantIscChampA);
    const calibreProtection = state.protectionChoisie
      ? {
          recommandeA: calibreProtectionCalc.calibreRecommandeA,
          choisi: {
            min: state.protectionChoisie.ratedCurrentMinA,
            max: state.protectionChoisie.ratedCurrentMaxA,
            tensionV: state.protectionChoisie.ratedVoltageDcV,
          },
          vocChampV: configPV.vocChamp,
        }
      : null;

    const recommandationsAutomatiques = {
      batterie: selectionnerBatterieAutomatique(
        batteryCatalog,
        besoinBatterie.capaciteAh,
        tensionSysteme,
        onduleur.puissanceMinRecommandeeW,
      ),
      onduleur: selectionnerOnduleurAutomatique(inverterCatalog, {
        puissanceMinW: onduleur.puissanceMinRecommandeeW,
        puissancePvW: dimensionnementPanneaux.puissanceInstalleeW,
        tensionBatterieV: tensionSysteme,
        architectureHybride: state.info.architectureSysteme === 'Hybride',
      }),
      regulateur: selectionnerRegulateurAutomatique(regulatorCatalog, {
        type: state.regulateurParams.type,
        tensionBatterieV: tensionSysteme,
        courantRecommandeA: regulateur.courantAvecMargeA,
        tensionPvVocV: configPV.vocChamp,
        puissancePvW: dimensionnementPanneaux.puissanceInstalleeW,
      }),
    };

    const avertissements = construireAvertissements({
      configPV,
      configBatterie,
      onduleur,
      regulateur,
      regulateurType: state.regulateurParams.type,
      chuteDeTension,
      calibreProtection,
    });
    const simulationMensuelle = simulerProductionMensuelle({
      appareils: state.appareils,
      puissancePvW: configPV.puissanceChamp || dimensionnementPanneaux.puissanceInstalleeW,
      solaire: state.solaire,
      energieBatterieUtilisableWh: configBatterie.energieUtilisableWh,
    });
    const analyseEconomique = analyserEconomie({
      annualConsumptionWh: simulationMensuelle.annualConsumptionWh,
      annualProductionWh: simulationMensuelle.annualProductionWh,
      annualSurplusWh: simulationMensuelle.annualSurplusWh,
      annualDeficitWh: simulationMensuelle.annualDeficitWh,
      parameters: state.economie ?? { investissementInitial: 0, tarifAchatKwh: 0, tarifInjectionKwh: 0, maintenanceAnnuellePourcent: 0, coutRemplacement: 0, anneeRemplacement: 0, dureeAnalyseAnnees: 20, tauxActualisationPourcent: 5, facteurCo2KgParKwh: 0.5 },
    });

    return {
      bilan,
      puissancePvW,
      dimensionnementPanneaux,
      configPV,
      besoinBatterie,
      configBatterie,
      onduleur,
      regulateur,
      courantIscChampA,
      chuteDeTension,
      calibreProtectionRecommandeeA: calibreProtectionCalc.calibreRecommandeA,
      avertissements,
      recommandationsAutomatiques,
      simulationMensuelle,
      analyseEconomique,
    };
  }, [state]);
}

export type Results = ReturnType<typeof useResults>;
