import { Link } from 'react-router-dom';
import fullLogo from '../assets/logo/enertech-logo-full.jpg';
import { useI18n } from '../i18n';
import { trackEvent } from '../lib/analytics';

export default function Home() {
  const { t } = useI18n();
  const fonctionnalites = [
    { num: '01', titre: t('energyBalance'), desc: t('totalNominalPower') },
    { num: '02', titre: t('solar'), desc: t('choosePanel') },
    { num: '03', titre: t('battery'), desc: t('requiredCapacity') },
    { num: '04', titre: t('inverter'), desc: t('recommendedMinimum') },
    { num: '05', titre: t('controller'), desc: t('chooseController', { type: 'MPPT / PWM' }) },
    { num: '06', titre: t('pumpSessionTitle'), desc: t('pumpSessionDesc') },
  ];

  return (
    <div>
      <section className="bg-forest-950 text-forest-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-20">
          <div className="max-w-3xl">
            <div className="bg-white rounded-xl shadow-lg inline-block p-3 sm:p-4 mb-7">
              <img src={fullLogo} alt="EnerTech" className="h-16 sm:h-24 w-auto block" />
            </div>
            <p className="font-mono-num text-xs tracking-widest text-sun mb-3">ENERTECH PV CALCULATOR OFFLINE</p>
            <h1 className="font-display text-4xl sm:text-6xl font-semibold leading-[1.05] mb-5">{t('completeTool')}</h1>
            <p className="text-lg text-forest-100/85 mb-2">{t('homeIntro')}</p>
            <p className="text-forest-200/70 mb-3 max-w-2xl leading-relaxed">{t('heroDescription')}</p>
            <p className="text-sm text-sun mb-8">{t('trainingAudience')}</p>
          </div>

          <div className="grid md:grid-cols-2 gap-5 max-w-5xl" aria-label="Choisir une session de dimensionnement">
            <SessionCard
              number="01"
              title={t('pvSessionTitle')}
              description={t('pvSessionDesc')}
              action={t('start')}
              to="/dimensionnement/projet"
              onClick={() => { void trackEvent('sizing_started'); }}
              primary
            />
            <SessionCard
              number="02"
              title={t('pumpSessionTitle')}
              description={t('pumpSessionDesc')}
              action={t('pumpSessionTitle')}
              to="/dimensionnement/pompes"
            />
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
          <div>
            <p className="font-mono-num text-xs tracking-widest text-forest-700 mb-2">{t('features')}</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-forest-950">{t('accessibilityNote')}</h2>
          </div>
          <Link to="/projets" className="inline-flex items-center justify-center bg-forest-900 hover:bg-forest-700 text-white font-medium px-5 py-3 rounded-md">{t('savedProjectsCta')}</Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {fonctionnalites.map((f) => (
            <div key={f.num} className="rounded-lg border border-forest-200 bg-white p-5 hover:border-forest-500 hover:shadow-md transition-all">
              <span className="font-mono-num text-xs text-sun-dark">{f.num}</span>
              <h3 className="font-display font-medium text-forest-950 mt-1 mb-1.5">{f.titre}</h3>
              <p className="text-sm text-ink/65 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 border border-sun-dark/40 bg-sun/10 rounded-lg px-5 py-4 text-sm text-ink/80">{t('disclaimer')}</div>
      </section>
    </div>
  );
}

function SessionCard({ number, title, description, action, to, primary = false, onClick }: { number: string; title: string; description: string; action: string; to: string; primary?: boolean; onClick?: () => void }) {
  return (
    <article className="rounded-xl border border-forest-200 bg-white text-forest-950 p-5 sm:p-6 shadow-lg">
      <span className="font-mono-num text-xs text-sun-dark">SESSION {number}</span>
      <h2 className="font-display text-xl sm:text-2xl font-semibold mt-2 mb-2">{title}</h2>
      <p className="text-sm text-ink/70 leading-relaxed min-h-14 mb-5">{description}</p>
      <Link to={to} onClick={onClick} className={`inline-flex min-h-12 items-center justify-center rounded-md px-5 py-3 text-sm font-semibold transition-colors focus-visible:outline ${primary ? 'bg-sun hover:bg-sun-dark text-forest-950' : 'bg-forest-900 hover:bg-forest-700 text-white'}`}>{action}</Link>
    </article>
  );
}
