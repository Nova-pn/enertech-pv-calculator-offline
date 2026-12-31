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
  construireConfigurationBatterie,
  calculerOnduleur,
  calculerRegulateur,
  calculerRegulateurPWM,
  calculerChuteDeTension,
  calculerCalibreProtection,
  construireAvertissements,
} from './calculations';
import { parseVoltageRange } from '../data/catalog';
import { batteryCatalog, inverterCatalog, regulatorCatalog, protectionCatalog } from '../data/catalog';
import { selectionnerBatterieAutomatique, selectionnerOnduleurAutomatique, selectionnerRegulateurAutomatique } from './automaticSizing';
import { simulerProductionMensuelle } from './monthlySimulation';
import { analyserEconomie } from './financialAnalysis';
import { calculerCourantCharge, calculerRatioBatterie, calculerTensionConseillee, calibreNormaliseSuperieur, limiteChargeBatterie, type Verification } from './verifications';
import { analyserConfigurationsBatterie, DEFAULT_BATTERY_OPTIMIZATION_SETTINGS } from './batteryOptimization';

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
    const onduleur = calculerOnduleur(state.appareils, state.onduleurParams.margePourcent);
    const puissanceChampPvW = configPV.puissanceChamp || dimensionnementPanneaux.puissanceInstalleeW;
    const courantChargeA = calculerCourantCharge(puissanceChampPvW, tensionSysteme);
    const batterieSynchronisee = {
      ...state.batterie,
      dodRecommande: state.batterieParams.dod > 0 && state.batterieParams.dod <= 1 ? state.batterieParams.dod : state.batterie.dodRecommande,
      rendement: state.batterieParams.rendementBatterie > 0 && state.batterieParams.rendementBatterie <= 1 ? state.batterieParams.rendementBatterie : state.batterie.rendement,
    };
    const optimisationBatterie = { ...DEFAULT_BATTERY_OPTIMIZATION_SETTINGS, ...(state.optimisationBatterie || {}), seuils: { ...DEFAULT_BATTERY_OPTIMIZATION_SETTINGS.seuils, ...(state.optimisationBatterie?.seuils || {}) } };
    const analyseParcBatterie = analyserConfigurationsBatterie({
      batterie: batterieSynchronisee,
      articleCatalogueChoisi: state.batterieChoisie,
      catalogue: batteryCatalog,
      capaciteRequiseAh: besoinBatterie.capaciteAh,
      tensionSystemeV: tensionSysteme,
      autonomieDemandeeJours: state.batterieParams.autonomieJours,
      energieJourWh: bilan.energieJourWh,
      toleranceDeficitPourcent: optimisationBatterie.toleranceDeficitPourcent,
      seuils: optimisationBatterie.seuils,
      branchesManuelles: optimisationBatterie.mode === 'strict' ? null : optimisationBatterie.branchesParallelesManuel,
      puissanceRequiseBatterieW: onduleur.puissanceMinRecommandeeW,
      courantChargeA,
    });
    const branchesParalleles = optimisationBatterie.mode !== 'strict' && optimisationBatterie.branchesParallelesManuel !== null
      ? optimisationBatterie.branchesParallelesManuel
      : null;
    const configBatterie = branchesParalleles !== null
      ? construireConfigurationBatterie(batterieSynchronisee, branchesParalleles, tensionSysteme)
      : trouverConfigurationBatterie(batterieSynchronisee, besoinBatterie.capaciteAh, tensionSysteme);
    const courantIscChampA = configPV.enParallele * state.panneau.isc;

    const regulateur =
      state.regulateurParams.type === 'PWM'
        ? calculerRegulateurPWM(courantIscChampA, state.regulateurParams.margePourcent, state.regulateurParams.calibreChoisi)
        : calculerRegulateur(
            puissanceChampPvW,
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

    const calibresNormalises = [...new Set(protectionCatalog.flatMap((item) => [item.ratedCurrentMinA, item.ratedCurrentMaxA].filter((value): value is number => value !== null && Number.isFinite(value))))];
    const calibreProtectionTheorique = calculerCalibreProtection(state.panneau.isc, configPV.enParallele);
    const calibreProtectionNormalise = calibreNormaliseSuperieur(calibreProtectionTheorique.calibreTheoriqueA, calibresNormalises);
    const calibreProtectionCalc = calculerCalibreProtection(state.panneau.isc, configPV.enParallele, calibreProtectionNormalise ?? undefined);
    const calibreProtection = state.protectionChoisie
      ? {
          recommandeA: calibreProtectionCalc.calibreRecommandeA,
          theoriqueA: calibreProtectionCalc.calibreTheoriqueA,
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
        puissancePvW: puissanceChampPvW,
        tensionBatterieV: tensionSysteme,
        architectureHybride: state.info.architectureSysteme === 'Hybride',
      }),
      regulateur: selectionnerRegulateurAutomatique(regulatorCatalog, {
        type: state.regulateurParams.type,
        tensionBatterieV: tensionSysteme,
        courantRecommandeA: regulateur.courantAvecMargeA,
        tensionPvVocV: configPV.vocChamp,
        puissancePvW: puissanceChampPvW,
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
    const tensionConseilleeV = calculerTensionConseillee(configPV.puissanceChamp || dimensionnementPanneaux.puissanceInstalleeW, bilan.energieJourWh);
    const ratioBatterie = calculerRatioBatterie(configBatterie, besoinBatterie.capaciteAh);
    const limiteCharge = limiteChargeBatterie(state.batterieChoisie, state.batterie.capaciteAh);
    const verifications: Verification[] = [];

    if (tensionSysteme < tensionConseilleeV) {
      verifications.push({ id: 'tension-conseillee', niveau: 'conseil', titre: 'Tension système à revoir', probleme: `${tensionSysteme} V est inférieur au repère de conception conseillé de ${tensionConseilleeV} V.`, pourquoi: `Le champ de ${(configPV.puissanceChamp || dimensionnementPanneaux.puissanceInstalleeW).toFixed(0)} Wc et la consommation de ${(bilan.energieJourWh / 1000).toFixed(2)} kWh/j dépassent le domaine conseillé de cette tension.`, solution: `Étudier une architecture ${tensionConseilleeV} V et modifier explicitement la tension à l’étape Projet si vous retenez ce choix.` });
    }
    if (ratioBatterie !== null && ratioBatterie < 1) {
      verifications.push({ id: 'batterie-sous-capacite', niveau: 'conseil', titre: 'Choix de batterie à corriger', probleme: `Le ratio de capacité est ${ratioBatterie.toFixed(2)}, inférieur à 1.`, pourquoi: 'La capacité installée ne couvre pas la capacité nécessaire calculée pour l’autonomie, le DoD et le rendement saisis.', solution: 'Choisir une configuration dont le ratio est compris entre 1 et 1,25, sans dépasser deux branches parallèles.' });
    } else if (ratioBatterie !== null && ratioBatterie > 1.25) {
      verifications.push({ id: 'batterie-surcapacite', niveau: 'conseil', titre: 'Choix de batterie à corriger', probleme: `Le ratio de capacité est ${ratioBatterie.toFixed(2)}${ratioBatterie > 1.5 ? ' (au-dessus de 1,5)' : ''}.`, pourquoi: 'La capacité installée est supérieure à la plage de conception conseillée, ce qui augmente le coût et le volume sans bénéfice proportionnel attendu.', solution: 'Comparer une configuration plus proche du ratio 1 à 1,25. Le moteur propose d’abord les batteries de la base qui respectent cette plage.' });
    }
    if (courantChargeA > 0) {
      const currentPerBranch = courantChargeA / Math.max(1, configBatterie.enParallele);
      const chargePct = state.batterie.capaciteAh > 0 ? (currentPerBranch / state.batterie.capaciteAh) * 100 : null;
      if (limiteCharge && (currentPerBranch < limiteCharge.minA || currentPerBranch > limiteCharge.maxA)) {
        verifications.push({ id: 'courant-charge', niveau: 'conseil', titre: 'Courant de charge à vérifier', probleme: `Le courant de charge calculé est ${courantChargeA.toFixed(1)} A au total, soit ${currentPerBranch.toFixed(1)} A par branche${chargePct === null ? '' : ` (${chargePct.toFixed(0)} % de la capacité)`}.`, pourquoi: `La limite issue de la ${limiteCharge.source} est ${limiteCharge.minA.toFixed(1)} à ${Number.isFinite(limiteCharge.maxA) ? limiteCharge.maxA.toFixed(1) : '∞'} A par batterie/branche.`, solution: 'Choisir une autre batterie compatible ou revoir la puissance PV, après validation de la fiche fabricant.' });
      } else {
        verifications.push({ id: 'courant-charge-ok', niveau: 'ok', titre: 'Courant de charge vérifié', probleme: `Le courant de charge est ${courantChargeA.toFixed(1)} A au total, soit ${currentPerBranch.toFixed(1)} A par branche${chargePct === null ? '' : ` (${chargePct.toFixed(0)} % de la capacité)`}.`, pourquoi: limiteCharge ? `Il se situe dans la plage de la ${limiteCharge.source}.` : 'Aucune limite de charge documentée n’est disponible pour la batterie sélectionnée.', solution: 'Conserver ce choix sous réserve de validation par la fiche fabricant.' });
      }
    }
    if (onduleur.puissanceDemarrageConnue && state.onduleurChoisi && state.onduleurChoisi.nominalPowerW < onduleur.puissancePointeW) {
      verifications.push({ id: 'onduleur-pointe', niveau: 'securite', titre: 'Onduleur insuffisant pour la pointe', probleme: `La pointe calculée est ${onduleur.puissancePointeW.toFixed(0)} W, supérieure à la puissance nominale de l’onduleur choisi (${state.onduleurChoisi.nominalPowerW.toFixed(0)} W).`, pourquoi: 'La pointe additionne la puissance totale et le plus grand surplus de démarrage.', solution: 'Choisir un onduleur capable de supporter cette pointe, puis cliquer sur « Appliquer » pour valider le choix.' });
    }
    if (state.cableChoisi && calibreProtectionCalc.calibreRecommandeA > state.cableChoisi.currentCarryingCapacityA) {
      verifications.push({ id: 'protection-cable', niveau: 'securite', titre: 'Protection et câble incompatibles', probleme: `Le calibre normalisé recommandé (${calibreProtectionCalc.calibreRecommandeA.toFixed(0)} A) dépasse le courant admissible du câble (${state.cableChoisi.currentCarryingCapacityA.toFixed(0)} A).`, pourquoi: `${calibreProtectionTheorique.formule}. Le câble ne doit pas être protégé par un calibre supérieur à son courant admissible.`, solution: 'Choisir une section de câble offrant un courant admissible supérieur ou revoir la configuration PV, puis faire valider le résultat par un électricien qualifié.' });
    }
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
      analyseParcBatterie,
      optimisationBatterie,
      onduleur,
      regulateur,
      courantIscChampA,
      chuteDeTension,
      calibreProtectionRecommandeeA: calibreProtectionCalc.calibreRecommandeA,
      calibreProtectionTheoriqueA: calibreProtectionCalc.calibreTheoriqueA,
      tensionConseilleeV,
      ratioBatterie,
      courantChargeA,
      verifications,
      avertissements,
      recommandationsAutomatiques,
      simulationMensuelle,
      analyseEconomique,
    };
  }, [state]);
}

export type Results = ReturnType<typeof useResults>;
