/**
 * Bestellung telefonisch erfassen — 4-Schritt-Wizard + Prüfen.
 * Steps: 1) Verein, Festdatum, Hauptpaket & Extras → 2) Rechnungs- und Lieferkontakt → 3) Zahlart & Anmerkungen
 *        → 4) Gerichte mit Anzahl, Allergenen und Leihgeschirr → 5) Prüfen & anlegen.
 * Reads: pakete, allergene, leihgeschirr. Writes: bestellungen, bestellpositionen (mehrere pro Lauf).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, Field, ListEntries, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { Field } from '@/components/blocks/Field';
import { ListEntries } from '@/components/blocks/ListEntries';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldNumber } from '@/lib/journey';
import { useBestellungErfassenFlow } from '@/lib/journey/flows/BestellungErfassen';
import { tx } from '@/i18n';

export default function BestellungErfassenPage() {
  const [step, setStep] = useState(1);
  const flow = useBestellungErfassenFlow({
    steps: {
      vereinsname: 1, festdatum: 1, hauptpaket: 1, extras: 1,
      rechnung_vorname: 2, rechnung_nachname: 2, rechnung_strasse: 2, rechnung_hausnummer: 2,
      rechnung_plz: 2, rechnung_ort: 2, rechnung_telefon: 2, rechnung_email: 2,
      liefer_vorname: 2, liefer_nachname: 2, liefer_strasse: 2, liefer_hausnummer: 2,
      liefer_plz: 2, liefer_ort: 2, liefer_telefon: 2, liefer_email: 2,
      zahlart: 3, anmerkungen: 3,
      gericht: 4, anzahl: 4, allergene: 4, leihgeschirr: 4,
    },
    items: {
      hauptpaket: r => ({
        id: r.id,
        title: fieldText(r, 'bezeichnung'),
        subtitle: fieldNumber(r, 'preis') != null ? tx`${fieldNumber(r, 'preis')} € pro Person` : fieldText(r, 'beschreibung'),
      }),
      extras: r => ({
        id: r.id,
        title: fieldText(r, 'bezeichnung'),
        subtitle: fieldNumber(r, 'preis') != null ? tx`${fieldNumber(r, 'preis')} € pro Person` : fieldText(r, 'beschreibung'),
      }),
      leihgeschirr: r => ({ id: r.id, title: fieldText(r, 'bezeichnung'), subtitle: fieldText(r, 'hinweis') }),
    },
  });
  const order = flow.forms.bestellungen;
  const position = flow.forms.bestellpositionen;

  return (
    <IntentWizardShell
      title={tx('Bestellung erfassen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Erfasse eine telefonische Bestellung eines Vereins mit Paketen, Kontakten und Gerichten.'),
        needs: [tx('Name des Vereins und Festdatum'), tx('Rechnungs- und Lieferadresse'), tx('Gerichte mit Anzahl')],
      }}
    >
      <WizardStep label={tx('Verein & Pakete')} description={tx('Verein, Festdatum und die gewünschten Pakete wählen.')}>
        <div className="space-y-4">
          <Bound form={order} name="vereinsname" />
          <Bound form={order} name="festdatum" />
          <Field form={order} name="hauptpaket">
            <EntitySelectStep {...flow.picks.hauptpaket.select} {...flow.pick('hauptpaket')} />
          </Field>
          <Field form={order} name="extras">
            <EntitySelectStep {...flow.picks.extras.select} {...flow.pickMany('extras')} />
          </Field>
          <StepNav hideBack onNext={() => flow.validateStep(1)} nextStepLabel={tx('Kontakte')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Kontakte')} description={tx('Wer bekommt die Rechnung, wohin wird geliefert?')}>
        <div className="space-y-6">
          <section className="space-y-3">
            <h3 className="text-base font-semibold">{tx('Rechnungskontakt')}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Bound form={order} name="rechnung_vorname" />
              <Bound form={order} name="rechnung_nachname" />
              <Bound form={order} name="rechnung_strasse" />
              <Bound form={order} name="rechnung_hausnummer" />
              <Bound form={order} name="rechnung_plz" />
              <Bound form={order} name="rechnung_ort" />
              <Bound form={order} name="rechnung_telefon" />
              <Bound form={order} name="rechnung_email" />
            </div>
          </section>
          <section className="space-y-3">
            <h3 className="text-base font-semibold">{tx('Lieferkontakt')}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Bound form={order} name="liefer_vorname" />
              <Bound form={order} name="liefer_nachname" />
              <Bound form={order} name="liefer_strasse" />
              <Bound form={order} name="liefer_hausnummer" />
              <Bound form={order} name="liefer_plz" />
              <Bound form={order} name="liefer_ort" />
              <Bound form={order} name="liefer_telefon" />
              <Bound form={order} name="liefer_email" />
            </div>
          </section>
          <StepNav onBack={() => setStep(1)} onNext={() => flow.validateStep(2)} nextStepLabel={tx('Zahlart')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Zahlart')} description={tx('Wie wird bezahlt? Anmerkungen kannst du frei ergänzen.')}>
        <div className="space-y-4">
          <Bound form={order} name="zahlart" />
          <Bound form={order} name="anmerkungen" rows={4} />
          <StepNav onBack={() => setStep(2)} onNext={() => flow.validateStep(3)} nextStepLabel={tx('Gerichte')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Gerichte')} description={tx('Jedes Gericht mit Anzahl, Allergenen und Leihgeschirr hinzufügen.')}>
        <div className="space-y-4">
          <ListEntries list={flow.lists.bestellpositionen}>
            <Bound form={position} name="gericht" />
            <Bound form={position} name="anzahl" />
            <Field form={position} name="allergene">
              <EntitySelectStep {...flow.picks.allergene.select} {...flow.pickMany('allergene')} />
            </Field>
            <Field form={position} name="leihgeschirr">
              <EntitySelectStep {...flow.picks.leihgeschirr.select} {...flow.pickMany('leihgeschirr')} />
            </Field>
          </ListEntries>
          <StepNav onBack={() => setStep(3)} onNext={() => flow.validateStep(4)} nextStepLabel={tx('Prüfen')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            whatHappensNext={tx('Die Bestellung und alle Gerichte werden angelegt.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          next={[{ label: tx('Zum Dashboard'), href: '#/' }]}
        />
      )}
    </IntentWizardShell>
  );
}
