import type { EnrichedBestellpositionen, EnrichedBestellungen } from '@/types/enriched';
import type { Allergene, Bestellpositionen, Bestellungen, Leihgeschirr, Pakete } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import { displayPart } from '@/lib/journey/rules';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => displayPart(r.fields[f])).filter(Boolean).join(' ').trim();
}

interface BestellungenMaps {
  paketeMap: Map<string, Pakete>;
}

export function enrichBestellungen(
  bestellungen: Bestellungen[],
  maps: BestellungenMaps
): EnrichedBestellungen[] {
  return bestellungen.map(r => ({
    ...r,
    hauptpaketName: resolveDisplay(r.fields.hauptpaket, maps.paketeMap, 'bezeichnung'),
    extrasName: resolveDisplay(r.fields.extras, maps.paketeMap, 'bezeichnung'),
  }));
}

interface BestellpositionenMaps {
  bestellungenMap: Map<string, Bestellungen>;
  allergeneMap: Map<string, Allergene>;
  leihgeschirrMap: Map<string, Leihgeschirr>;
}

export function enrichBestellpositionen(
  bestellpositionen: Bestellpositionen[],
  maps: BestellpositionenMaps
): EnrichedBestellpositionen[] {
  return bestellpositionen.map(r => ({
    ...r,
    bestellungName: resolveDisplay(r.fields.bestellung, maps.bestellungenMap, 'vereinsname'),
    allergeneName: resolveDisplay(r.fields.allergene, maps.allergeneMap, 'bezeichnung'),
    leihgeschirrName: resolveDisplay(r.fields.leihgeschirr, maps.leihgeschirrMap, 'bezeichnung'),
  }));
}
