import { useMemo, useState } from 'react';
import { format, parseISO, startOfDay } from 'date-fns';
import { IconPlus, IconPhone, IconCalendarEvent, IconAlertTriangle, IconToolsKitchen2 } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { Button } from '@/components/ui/button';
import { CalendarWidget, useCalendar, type CalendarEvent, type CalendarTone } from '@/components/widgets/CalendarWidget';
import { ChartWidget, type ChartRow } from '@/components/widgets/ChartWidget';
import { extractRecordId, extractRecordIds } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { useClock, gruss, namen } from '@/lib/polish';
import { countOf } from '@/config/plan';
import { tx, appLabel, dateFnsLocale } from '@/i18n';
import type { Bestellungen, Bestellpositionen } from '@/types/app';

type Filter = 'all' | 'upcoming' | 'noPositions';

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { bestellungen, bestellpositionen, allergeneMap } = data;
  const crud = useEntityCrud(data);
  const enrichedBestellungen = crud.enriched.bestellungen;
  const enrichedPositionen = crud.enriched.bestellpositionen;
  const clock = useClock();
  const cal = useCalendar({ initialView: 'month' });
  const [filter, setFilter] = useState<Filter>('all');

  const todayKey = format(clock, 'yyyy-MM-dd');

  const positionCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of bestellpositionen) {
      const id = extractRecordId(p.fields.bestellung);
      if (id) m.set(id, (m.get(id) ?? 0) + 1);
    }
    return m;
  }, [bestellpositionen]);

  const isUpcoming = (b: Bestellungen) => !!b.fields.festdatum && b.fields.festdatum.slice(0, 10) >= todayKey;
  const upcoming = useMemo(
    () => bestellungen.filter(isUpcoming).sort((a, b) => (a.fields.festdatum ?? '').localeCompare(b.fields.festdatum ?? '')),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bestellungen, todayKey],
  );
  const withoutPositions = useMemo(
    () => bestellungen.filter(b => !positionCount.get(b.record_id)),
    [bestellungen, positionCount],
  );

  const visible = useMemo(() => {
    if (filter === 'upcoming') return upcoming;
    if (filter === 'noPositions') return withoutPositions;
    return bestellungen;
  }, [filter, upcoming, withoutPositions, bestellungen]);

  const events = useMemo<CalendarEvent[]>(
    () =>
      visible
        .filter(b => !!b.fields.festdatum)
        .map(b => {
          const tone: CalendarTone = !positionCount.get(b.record_id)
            ? 'warning'
            : isUpcoming(b) ? 'primary' : 'default';
          return {
            id: `bestellung:${b.record_id}`,
            start: b.fields.festdatum!,
            title: b.fields.vereinsname ?? '—',
            subtitle: enrichedBestellungen.find(e => e.record_id === b.record_id)?.hauptpaketName || undefined,
            tone,
          };
        }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visible, positionCount, enrichedBestellungen, todayKey],
  );

  const chartRows = useMemo<ChartRow<(typeof enrichedBestellungen)[number]>[]>(
    () => enrichedBestellungen.map(b => ({ id: `bestellung:${b.record_id}`, data: b })),
    [enrichedBestellungen],
  );

  // Positionen mit Allergen-Hinweis für anstehende Feste, nach Festdatum
  const allergenPositions = useMemo(() => {
    const dateOf = (p: Bestellpositionen) => {
      const id = extractRecordId(p.fields.bestellung);
      return bestellungen.find(b => b.record_id === id)?.fields.festdatum ?? '';
    };
    return enrichedPositionen
      .filter(p => extractRecordIds(p.fields.allergene).length > 0 && dateOf(p).slice(0, 10) >= todayKey)
      .sort((a, b) => dateOf(a).localeCompare(dateOf(b)));
  }, [enrichedPositionen, bestellungen, todayKey]);

  const openBestellung = (id: string | null) => {
    const b = bestellungen.find(x => x.record_id === id);
    if (b) crud.bestellungen.openDetail(b);
  };

  const contextLine = (() => {
    if (bestellungen.length === 0) return tx('Noch keine Bestellungen — sobald Kunden bestellen, siehst du sie hier.');
    if (upcoming.length === 0) return tx('Aktuell stehen keine Feste an.');
    const names = namen(upcoming.map(b => b.fields.vereinsname ?? ''), 3);
    const next = upcoming[0];
    return tx`Als Nächstes: ${names} — erstes Fest am ${formatDate(next.fields.festdatum)}.`;
  })();

  const openNew = () => crud.bestellungen.openCreate({});

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="text-sm text-muted-foreground">{contextLine}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <a href="#/intents/bestellung-erfassen">
              <IconPhone size={16} className="shrink-0" />
              {tx('Bestellung telefonisch erfassen')}
            </a>
          </Button>
          {crud.bestellungen.canWrite && (
            <Button onClick={openNew}>
              <IconPlus size={16} className="shrink-0" />
              {tx('Neue Bestellung')}
            </Button>
          )}
        </div>
      </div>

      <DashboardGrid
        variant="wide"
        hero={
          bestellungen.length === 0 ? (
            <HeroBanner
              icon={<IconToolsKitchen2 size={18} />}
              action={{ label: tx('Erste Bestellung anlegen'), onClick: openNew }}
            >
              {tx('Noch keine Bestellung eingegangen. Lege die erste an oder teile den Bestelllink mit deinen Kunden.')}
            </HeroBanner>
          ) : undefined
        }
        kpis={
          bestellungen.length > 0 ? (
            <StatStrip>
              <StatStripItem
                title={tx('Anstehende Feste')}
                value={upcoming.length}
                icon={<IconCalendarEvent size={18} className="text-muted-foreground" />}
                tone="primary"
                onClick={() => setFilter(f => (f === 'upcoming' ? 'all' : 'upcoming'))}
                active={filter === 'upcoming'}
              />
              <StatStripItem
                title={tx('Ohne Positionen')}
                value={withoutPositions.length}
                icon={<IconAlertTriangle size={18} className="text-muted-foreground" />}
                tone={withoutPositions.length > 0 ? 'warning' : 'default'}
                onClick={() => setFilter(f => (f === 'noPositions' ? 'all' : 'noPositions'))}
                active={filter === 'noPositions'}
              />
            </StatStrip>
          ) : undefined
        }
        primary={
          <CalendarWidget
            events={events}
            view={cal.view}
            referenceDate={cal.cursor}
            locale={dateFnsLocale()}
            onViewChange={cal.setView}
            onCursorChange={cal.setCursor}
            onEventClick={ev => openBestellung(ev.id.split(':')[1] ?? null)}
            onEmptyClick={
              crud.bestellungen.canWrite
                ? date => crud.bestellungen.openCreate({ festdatum: format(date, "yyyy-MM-dd'T'HH:mm") })
                : undefined
            }
          />
        }
        aside={
          <>
            <ChartWidget
              title={tx('Bestellungen je Hauptpaket')}
              rows={chartRows}
              dimension={{ kind: 'category', accessor: r => r.data.hauptpaketName || undefined, label: tx('Hauptpaket') }}
            />
            <ChartWidget
              title={tx('Verteilung je Zahlart')}
              rows={chartRows}
              dimension={{ kind: 'category', accessor: r => r.data.fields.zahlart, label: tx('Zahlart'), mark: 'donut' }}
            />
            <WorkList
              title={tx('Allergen-Hinweise anstehender Feste')}
              items={allergenPositions.map(p => {
                const bId = extractRecordId(p.fields.bestellung);
                const b = bestellungen.find(x => x.record_id === bId);
                return {
                  id: p.record_id,
                  title: `${p.fields.anzahl ?? ''}× ${p.fields.gericht ?? ''}`,
                  secondLine: (
                    <>
                      <span className="font-medium text-amber-600">{p.allergeneName || '—'}</span>
                      <span className="text-muted-foreground"> · {b?.fields.vereinsname} · {formatDate(b?.fields.festdatum)}</span>
                    </>
                  ),
                  action: { label: tx('Bestellung'), onClick: () => openBestellung(bId) },
                };
              })}
              onItemClick={id => {
                const p = bestellpositionen.find(x => x.record_id === id);
                if (p) crud.bestellpositionen.openDetail(p);
              }}
              max={6}
              empty={{
                text: allergenPositions.length === 0 && Object.keys(allergeneMap).length > 0
                  ? tx('Keine anstehenden Positionen mit Allergen-Hinweis.')
                  : tx('Keine Allergen-Hinweise erfasst.'),
              }}
            />
          </>
        }
      />
      {crud.surfaces}
    </div>
  );
}

// parseISO/startOfDay/countOf/appLabel kept available for future filters
void parseISO; void startOfDay; void countOf; void appLabel;
