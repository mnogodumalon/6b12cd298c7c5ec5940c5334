import { useEffect, useMemo, useState } from 'react';
import { PublicShell } from '@/components/PublicShell';
import {
  loadPublicPagesConfig,
  type PublicPagesConfig, type PublicPageConfig,
} from '@/lib/publicClient';
import {
  useStepForm, useJourneySubmit, useRecordSearch, fieldText, fieldNumber,
  type PlanStep, type SummaryItem, type FormValues, type JourneyRecord,
} from '@/lib/journey';
import { createPublicPort } from '@/lib/journey/publicPort';
import { IntentWizardShell } from '@/components/blocks/IntentWizardShell';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { ListEntries } from '@/components/blocks/ListEntries';
import { Field } from '@/components/blocks/Field';
import { Bound } from '@/components/blocks/Bound';
import { tx } from '@/i18n';

const DRAFT_KEY = 'catering-bestellen';
const SLUG = 'catering-bestellen';

interface Entry { id: string; values: FormValues; labels: Record<string, string>; rows: SummaryItem[] }

const BESTELLUNG_FIELDS = [
  'vereinsname', 'festdatum', 'hauptpaket', 'extras',
  'rechnung_vorname', 'rechnung_nachname', 'rechnung_strasse', 'rechnung_hausnummer', 'rechnung_plz', 'rechnung_ort', 'rechnung_telefon', 'rechnung_email',
  'liefer_vorname', 'liefer_nachname', 'liefer_strasse', 'liefer_hausnummer', 'liefer_plz', 'liefer_ort', 'liefer_telefon', 'liefer_email',
  'zahlart', 'anmerkungen',
];
const BESTELLUNG_STEPS: Record<string, number> = Object.fromEntries(BESTELLUNG_FIELDS.map(k => [k, k === 'hauptpaket' ? 1 : k === 'extras' ? 2 : 3]));
const POSITION_FIELDS = ['gericht', 'anzahl', 'allergene', 'leihgeschirr'];
const POSITION_STEPS: Record<string, number> = { gericht: 4, anzahl: 4, allergene: 4, leihgeschirr: 4 };
const REVIEW_STEP = 5;

export default function CateringBestellen() {
  const [cfg, setCfg] = useState<PublicPagesConfig | null>(null);
  const [page, setPage] = useState<PublicPageConfig | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPublicPagesConfig(SLUG).then(c => {
      setCfg(c);
      setPage(c?.pages[SLUG] ?? null);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading || !cfg || !page) {
    return <PublicShell loading={loading} unavailable={!loading} />;
  }
  return <Order cfg={cfg} page={page} />;
}

function Order({ cfg, page }: { cfg: PublicPagesConfig; page: PublicPageConfig }) {
  const port = useMemo(() => createPublicPort(cfg, page), [cfg, page]);
  const [step, setStep] = useState(1);
  const [entries, setEntries] = useState<Entry[]>([]);

  const bestellung = useStepForm('bestellungen', { fields: ['vereinsname', 'festdatum', 'hauptpaket', 'extras', 'rechnung_vorname', 'rechnung_nachname', 'rechnung_strasse', 'rechnung_hausnummer', 'rechnung_plz', 'rechnung_ort', 'rechnung_telefon', 'rechnung_email', 'liefer_vorname', 'liefer_nachname', 'liefer_strasse', 'liefer_hausnummer', 'liefer_plz', 'liefer_ort', 'liefer_telefon', 'liefer_email', 'zahlart', 'anmerkungen'], steps: BESTELLUNG_STEPS, autoComplete: true });
  const position = useStepForm('bestellpositionen', { fields: ['gericht', 'anzahl', 'allergene', 'leihgeschirr'], steps: POSITION_STEPS, autoComplete: true });

  const preisText = (r: JourneyRecord) => {
    const p = fieldNumber(r, 'preis');
    return p === null ? undefined : tx`${p.toFixed(2).replace('.', ',')} € pro Person`;
  };
  const paketItem = (r: JourneyRecord) => ({
    id: r.id,
    title: fieldText(r, 'bezeichnung'),
    subtitle: [preisText(r), fieldText(r, 'beschreibung')].filter(Boolean).join(' · ') || undefined,
  });

  const hauptSearch = useRecordSearch(port, 'pakete', { searchFields: ['bezeichnung'], toItem: paketItem });
  const extraSearch = useRecordSearch(port, 'pakete', { searchFields: ['bezeichnung'], toItem: paketItem });
  const allergenSearch = useRecordSearch(port, 'allergene', {
    searchFields: ['bezeichnung'],
    toItem: r => ({ id: r.id, title: fieldText(r, 'bezeichnung') }),
  });
  const geschirrSearch = useRecordSearch(port, 'leihgeschirr', {
    searchFields: ['bezeichnung'],
    toItem: r => ({ id: r.id, title: fieldText(r, 'bezeichnung'), subtitle: fieldText(r, 'hinweis') || undefined }),
  });

  const hauptId = typeof bestellung.get('hauptpaket') === 'string' ? (bestellung.get('hauptpaket') as string) : null;
  const extraSearchWithoutMain = extraSearch.select.items.filter(i => i.id !== hauptId);

  const addEntry = (): boolean => {
    if (!position.validate()) return false;
    const rows = position.summary().filter(r => r.value !== '—');
    const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const values = position.payload();
    const labels = { ...position.labels };
    setEntries(list => [...list, { id, values, labels, rows }]);
    position.reset();
    return true;
  };
  const editorFilled = () => {
    const v = position.payload();
    return Object.keys(v).length > 0;
  };

  const list = {
    entries,
    count: entries.length,
    label: tx('Gericht'),
    add: addEntry,
    remove: (id: string) => setEntries(l => l.filter(e => e.id !== id)),
    edit: (id: string) => {
      const e = entries.find(x => x.id === id);
      if (!e) return;
      setEntries(l => l.filter(x => x.id !== id));
      position.reset(e.values, e.labels);
    },
  };

  const plan: PlanStep[] = [
    { key: 'bestellungen', entity: 'bestellungen', form: bestellung, label: tx('Bestellung'), primary: true },
    ...entries.map((entry, i) => ({
      key: `bestellpositionen:${entry.id}`,
      entity: 'bestellpositionen',
      label: tx('Gericht') + ' ' + (i + 1),
      needs: ['bestellungen'],
      values: () => ({ ...entry.values }),
      link: { bestellung: 'bestellungen' },
      review: () => entry.rows.map(r => ({ ...r, key: `bestellpositionen:${entry.id}:${r.key}`, label: `${i + 1}. ${r.label}`, step: POSITION_STEPS[r.key] })),
    } as PlanStep)),
  ];

  const submit = useJourneySubmit(port, plan, { draftKey: DRAFT_KEY });

  const stepList = [
    { label: tx('Hauptpaket'), heading: tx('Wähle dein Hauptpaket'), description: tx('Der Preis gilt pro Person.') },
    { label: tx('Extras'), heading: tx('Weitere Pakete als Extras'), description: tx('Optional: kreuze alle Pakete an, die du zusätzlich möchtest.') },
    { label: tx('Fest & Kontakt'), heading: tx('Fest, Rechnung und Lieferung') },
    { label: tx('Gerichte'), heading: tx('Gerichte erfassen'), description: tx('Je Gericht: Anzahl, zu beachtende Allergene und benötigtes Leihgeschirr.') },
    { label: tx('Prüfen'), heading: tx('Bestellung prüfen') },
  ];

  const restart = () => {
    submit.reset();
    bestellung.reset();
    position.reset();
    setEntries([]);
    setStep(1);
  };

  const validateBestellung = (n: number) => bestellung.validate(bestellung.keys.filter(k => BESTELLUNG_STEPS[k] === n));

  const forms = [bestellung, position];

  if (submit.result) {
    return (
      <PublicShell title={page.title} description={page.description} wide>
        <SuccessStep
          result={submit.result}
          forms={[bestellung]}
          title={tx('Bestellung eingegangen')}
          whatHappensNext={tx('Wir prüfen deine Bestellung und melden uns bei dir. Bitte notiere dir die Bestellnummer.')}
          next={[{ label: tx('Weitere Bestellung aufgeben'), onClick: restart }]}
        />
      </PublicShell>
    );
  }

  return (
    <PublicShell title={page.title} description={page.description} wide>
      <IntentWizardShell
        steps={stepList}
        currentStep={step}
        onStepChange={setStep}
        back={false}
        forms={forms}
        draftKey={DRAFT_KEY}
      >
        {step === 1 && (
          <>
            <EntitySelectStep
              {...hauptSearch.select}
              selectedId={hauptId}
              onSelect={id => (bestellung.set as (k: string, v: unknown, l?: string) => void)('hauptpaket', id, hauptSearch.labelOf(id))}
              id={bestellung.fieldId('hauptpaket')}
              invalid={!!bestellung.error('hauptpaket')}
              create={false}
              avatar="none"
            />
            <StepNav hideBack onNext={() => validateBestellung(1)} nextStepLabel={tx('Extras')} />
          </>
        )}
        {step === 2 && (
          <>
            <Field form={bestellung} name="extras" hideLabel>
              <EntitySelectStep
                {...extraSearch.select}
                items={extraSearchWithoutMain}
                {...bestellung.records('extras', id => extraSearch.labelOf(id))}
                create={false}
                avatar="none"
              />
            </Field>
            <StepNav onBack={() => setStep(1)} onNext={() => validateBestellung(2)} nextStepLabel={tx('Fest & Kontakt')} />
          </>
        )}
        {step === 3 && (
          <>
            <div className="space-y-4">
              <Bound form={bestellung} name="vereinsname" />
              <Bound form={bestellung} name="festdatum" />
              <h3 className="pt-2 text-base font-semibold">{tx('Rechnungskontakt')}</h3>
              <Bound form={bestellung} name="rechnung_vorname" />
              <Bound form={bestellung} name="rechnung_nachname" />
              <Bound form={bestellung} name="rechnung_strasse" />
              <Bound form={bestellung} name="rechnung_hausnummer" />
              <Bound form={bestellung} name="rechnung_plz" />
              <Bound form={bestellung} name="rechnung_ort" />
              <Bound form={bestellung} name="rechnung_telefon" />
              <Bound form={bestellung} name="rechnung_email" />
              <h3 className="pt-2 text-base font-semibold">{tx('Lieferkontakt')}</h3>
              <Bound form={bestellung} name="liefer_vorname" />
              <Bound form={bestellung} name="liefer_nachname" />
              <Bound form={bestellung} name="liefer_strasse" />
              <Bound form={bestellung} name="liefer_hausnummer" />
              <Bound form={bestellung} name="liefer_plz" />
              <Bound form={bestellung} name="liefer_ort" />
              <Bound form={bestellung} name="liefer_telefon" />
              <Bound form={bestellung} name="liefer_email" />
              <h3 className="pt-2 text-base font-semibold">{tx('Zahlung')}</h3>
              <Bound form={bestellung} name="zahlart" hint={tx('Deine Wunsch-Zahlart — wir bestätigen sie dir.')} />
              <Bound form={bestellung} name="anmerkungen" />
            </div>
            <StepNav onBack={() => setStep(2)} onNext={() => validateBestellung(3)} nextStepLabel={tx('Gerichte')} />
          </>
        )}
        {step === 4 && (
          <>
            <ListEntries list={list}>
              <Bound form={position} name="gericht" />
              <Bound form={position} name="anzahl" />
              <Field form={position} name="allergene">
                <EntitySelectStep
                  {...allergenSearch.select}
                  {...position.records('allergene', id => allergenSearch.labelOf(id))}
                  create={false}
                  avatar="none"
                />
              </Field>
              <Field form={position} name="leihgeschirr">
                <EntitySelectStep
                  {...geschirrSearch.select}
                  {...position.records('leihgeschirr', id => geschirrSearch.labelOf(id))}
                  create={false}
                  avatar="none"
                />
              </Field>
            </ListEntries>
            <StepNav
              onBack={() => setStep(3)}
              onNext={() => {
                if (editorFilled()) return addEntry();
                return entries.length > 0 ? true : position.validate();
              }}
              nextStepLabel={tx('Prüfen')}
            />
          </>
        )}
        {step === REVIEW_STEP && !submit.done && (
          <SummaryStep
            forms={[bestellung]}
            submit={submit}
            whatHappensNext={tx('Nach dem Absenden siehst du deine Bestellung mit Bestellnummer.')}
          />
        )}
      </IntentWizardShell>
    </PublicShell>
  );
}
