import { useProject } from '../context/ProjectContext';
import { useUiMode } from '../context/UiModeContext';
import { calculerBilan, energieQuotidienneAppareil, puissanceDemarrageAppareil } from '../engine/calculations';
import { APPLIANCE_PRESETS } from '../data/presets';
import StepHeader from './StepHeader';
import StepNav from './StepNav';
import { useI18n } from '../i18n';

export default function StepConsumption() {
  const { state, addAppareil, addPresetAppareil, updateAppareil, removeAppareil } = useProject();
  const { isExpert, setMode } = useUiMode();
  const { t } = useI18n();
  const bilan = calculerBilan(state.appareils);
  const auMoinsUnAppareilValide = state.appareils.some((a) => a.puissanceW > 0 && a.quantite >= 1);

  const puissanceDemarrageTotaleW = state.appareils.reduce((s, a) => {
    const demarrage = puissanceDemarrageAppareil(a);
    if (demarrage === null || !Number.isFinite(a.quantite)) return s;
    return s + demarrage * a.quantite;
  }, 0);
  const auMoinsUneDemarrageRenseignee = state.appareils.some((a) => puissanceDemarrageAppareil(a) !== null);

  return (
    <div>
      <StepHeader
        num="2"
        titre={t('consumptionBalance')}
        description="Ajoutez chaque appareil du site. L'énergie quotidienne est recalculée en direct : Puissance × Quantité × Heures × Coefficient."
      />

      <div className="mb-5">
        <p className="text-xs font-medium text-forest-800 mb-2">Ajout rapide d’appareils courants</p>
        <div className="flex flex-wrap gap-2">
          {APPLIANCE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => addPresetAppareil(preset)}
              className="rounded-md border border-forest-200 bg-white px-2.5 py-1.5 text-xs font-medium text-forest-900 hover:border-forest-500 hover:bg-forest-50 transition-colors"
            >
              + {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Vue compacte en cartes sur téléphone */}
      <div className="space-y-3 md:hidden">
        {state.appareils.map((a) => (
          <div key={a.id} className="rounded-lg border border-forest-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <input
                aria-label={t('device')}
                className="flex-1 min-w-0 rounded border border-forest-200 px-2.5 py-1.5 text-sm font-medium focus:border-forest-500"
                value={a.nom}
                onChange={(e) => updateAppareil(a.id, { nom: e.target.value })}
              />
              <button type="button" onClick={() => removeAppareil(a.id)} className="text-alert text-xs font-medium shrink-0 hover:underline">
                {t('remove')}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-ink/60">{t('nominalPower')}</span>
                <input
                  type="number"
                  className="w-full rounded border border-forest-200 px-2.5 py-1.5 font-mono-num text-sm focus:border-forest-500"
                  value={a.puissanceW}
                  min={0}
                  onChange={(e) => updateAppareil(a.id, { puissanceW: parseFloat(e.target.value) || 0 })}
                />
              </label>
              <label className="space-y-1">
                <span className="text-ink/60">P. démarrage (W)</span>
                <input
                  type="number"
                  className="w-full rounded border border-forest-200 px-2.5 py-1.5 font-mono-num text-sm focus:border-forest-500"
                  placeholder="—"
                  value={puissanceDemarrageAppareil(a) ?? ''}
                  min={0}
                  step={1}
                  onChange={(e) => updateAppareil(a.id, { puissanceDemarrageW: e.target.value === '' ? null : parseFloat(e.target.value), coefficientDemarrage: null })}
                />
              </label>
              <label className="space-y-1">
                <span className="text-ink/60">{t('quantity')}</span>
                <input
                  type="number"
                  className="w-full rounded border border-forest-200 px-2.5 py-1.5 font-mono-num text-sm focus:border-forest-500"
                  value={Number.isFinite(a.quantite) ? a.quantite : ''}
                  min={0}
                  onChange={(e) => {
                    const raw = e.target.value;
                    updateAppareil(a.id, { quantite: raw === '' ? (NaN as number) : parseInt(raw, 10) });
                  }}
                />
              </label>
              <label className="space-y-1">
                <span className="text-ink/60">{t('hoursDay')}</span>
                <input
                  type="number"
                  className="w-full rounded border border-forest-200 px-2.5 py-1.5 font-mono-num text-sm focus:border-forest-500"
                  value={a.heuresParJour}
                  min={0}
                  max={24}
                  onChange={(e) => updateAppareil(a.id, { heuresParJour: parseFloat(e.target.value) || 0 })}
                />
              </label>
              {isExpert && (
                <label className="space-y-1">
                  <span className="text-ink/60">Coefficient</span>
                  <input
                    type="number"
                    className="w-full rounded border border-forest-200 px-2.5 py-1.5 font-mono-num text-sm focus:border-forest-500"
                    value={a.coefficient}
                    min={0}
                    max={1}
                    step={0.1}
                    onChange={(e) => updateAppareil(a.id, { coefficient: parseFloat(e.target.value) || 0 })}
                  />
                </label>
              )}
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-forest-100 text-xs">
              <label className="inline-flex items-center gap-2 text-ink/75">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-forest-700"
                  checked={a.demarrageImportant}
                  onChange={(e) => updateAppareil(a.id, { demarrageImportant: e.target.checked })}
                />
                {t('importantStartup')}
              </label>
              <span className="font-mono-num font-semibold text-forest-950">{energieQuotidienneAppareil(a).toFixed(0)} Wh/j</span>
            </div>
          </div>
        ))}
      </div>

      {/* Tableau complet sur écran moyen/large */}
      <div className="hidden md:block overflow-x-auto rounded-lg border border-forest-200 bg-white">
        <table className={`w-full text-sm ${isExpert ? 'min-w-[820px]' : 'min-w-[680px]'}`}>
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-forest-700 bg-forest-100/70 border-b border-forest-200">
              <th className="py-3 pl-4 pr-2 font-medium">{t('device')}</th>
              <th className="py-3 px-2 font-medium">{t('nominalPower')}</th>
              <th className="py-3 px-2 font-medium">Puissance de démarrage (W)</th>
              <th className="py-3 px-2 font-medium">{t('quantity')}</th>
              <th className="py-3 px-2 font-medium">{t('hoursDay')}</th>
              {isExpert && <th className="py-3 px-2 font-medium">Coefficient d'utilisation</th>}
              <th className="py-3 px-2 font-medium">{t('importantStartup')}</th>
              <th className="py-3 px-2 font-medium text-right">{t('dailyEnergy')}</th>
              <th className="py-3 pr-4 pl-2" />
            </tr>
          </thead>
          <tbody>
            {state.appareils.map((a) => (
              <tr key={a.id} className="border-b border-forest-100 last:border-b-0 hover:bg-forest-100/30 transition-colors">
                <td className="py-2 pl-4 pr-2">
                  <input
                    className="w-full min-w-[120px] rounded border border-forest-200 px-2 py-1.5 focus:border-forest-500"
                    value={a.nom}
                    onChange={(e) => updateAppareil(a.id, { nom: e.target.value })}
                  />
                </td>
                <td className="py-2 px-2">
                  <input
                    type="number"
                    className="w-24 rounded border border-forest-200 px-2 py-1.5 font-mono-num focus:border-forest-500"
                    value={a.puissanceW}
                    min={0}
                    onChange={(e) => updateAppareil(a.id, { puissanceW: parseFloat(e.target.value) || 0 })}
                  />
                </td>
                <td className="py-2 px-2">
                  <input
                    type="number"
                    className="w-24 rounded border border-forest-200 px-2 py-1.5 font-mono-num focus:border-forest-500"
                    placeholder="—"
                    value={puissanceDemarrageAppareil(a) ?? ''}
                    min={0}
                    step={1}
                    onChange={(e) => updateAppareil(a.id, { puissanceDemarrageW: e.target.value === '' ? null : parseFloat(e.target.value), coefficientDemarrage: null })}
                  />
                </td>
                <td className="py-2 px-2">
                  <input
                    type="number"
                    className="w-16 rounded border border-forest-200 px-2 py-1.5 font-mono-num focus:border-forest-500"
                    value={Number.isFinite(a.quantite) ? a.quantite : ''}
                    min={0}
                    onChange={(e) => {
                      const raw = e.target.value;
                      updateAppareil(a.id, { quantite: raw === '' ? (NaN as number) : parseInt(raw, 10) });
                    }}
                  />
                </td>
                <td className="py-2 px-2">
                  <input
                    type="number"
                    className="w-16 rounded border border-forest-200 px-2 py-1.5 font-mono-num focus:border-forest-500"
                    value={a.heuresParJour}
                    min={0}
                    max={24}
                    onChange={(e) => updateAppareil(a.id, { heuresParJour: parseFloat(e.target.value) || 0 })}
                  />
                </td>
                {isExpert && (
                  <td className="py-2 px-2">
                    <input
                      type="number"
                      className="w-16 rounded border border-forest-200 px-2 py-1.5 font-mono-num focus:border-forest-500"
                      value={a.coefficient}
                      min={0}
                      max={1}
                      step={0.1}
                      onChange={(e) => updateAppareil(a.id, { coefficient: parseFloat(e.target.value) || 0 })}
                    />
                  </td>
                )}
                <td className="py-2 px-2 text-center">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-forest-700"
                    checked={a.demarrageImportant}
                    onChange={(e) => updateAppareil(a.id, { demarrageImportant: e.target.checked })}
                  />
                </td>
                <td className="py-2 px-2 text-right font-mono-num">{energieQuotidienneAppareil(a).toFixed(0)} Wh</td>
                <td className="py-2 pr-4 pl-2">
                  <button type="button" onClick={() => removeAppareil(a.id)} className="text-alert text-xs hover:underline">
                    {t('remove')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <button
        type="button"
        onClick={addAppareil}
        className="mt-4 text-sm font-medium text-forest-700 hover:text-forest-900 border border-forest-200 hover:border-forest-500 rounded-md px-4 py-2 transition-colors"
      >
        {t('addDevice')}
      </button>

      <p className="text-xs text-ink/55 mt-3 max-w-xl leading-relaxed">
        {isExpert ? (
          <>Le coefficient d'utilisation représente le fonctionnement moyen réel de l'appareil. La puissance de démarrage indique la puissance de démarrage unitaire en W : la puissance totale de démarrage vaut la somme de (puissance de démarrage unitaire × quantité). La pointe d'onduleur ajoute ensuite le plus grand surplus de démarrage à la puissance nominale totale.</>
        ) : (
          <>
            Renseignez la puissance de démarrage unitaire en W pour les appareils concernés (frigo, pompe, ventilateur, climatiseur) : elle sert au choix de l’onduleur.{' '}
            <button type="button" onClick={() => setMode('expert')} className="text-forest-800 underline hover:text-forest-950">
              Mode Expert : régler le coefficient d’utilisation
            </button>
          </>
        )}
      </p>

      <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Stat label={t('totalNominalPower')} value={`${bilan.puissanceTotaleW.toFixed(0)} W`} />
        <Stat
          label={t('totalStartupPower')}
          value={auMoinsUneDemarrageRenseignee ? `${puissanceDemarrageTotaleW.toFixed(0)} W` : 'Non renseignée'}
        />
        <Stat label={t('energyDay')} value={`${(bilan.energieJourWh / 1000).toFixed(2)} kWh`} />
        <Stat label={t('energyMonth')} value={`${(bilan.energieMoisWh / 1000).toFixed(1)} kWh`} />
      </div>

      {!auMoinsUnAppareilValide && (
        <p className="text-xs text-alert mt-4">Ajoutez au moins un appareil avec une puissance et une quantité valides.</p>
      )}

      <StepNav
        prevTo="/dimensionnement/projet"
        nextTo="/dimensionnement/solaire"
        nextLabel={t('continueSolar')}
        nextDisabled={!auMoinsUnAppareilValide}
      />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-l-2 border-forest-500 pl-3">
      <p className="text-xs text-ink/55">{label}</p>
      <p className="font-mono-num text-lg font-semibold text-forest-950">{value}</p>
    </div>
  );
}
