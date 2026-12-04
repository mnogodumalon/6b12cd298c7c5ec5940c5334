import type { Bestellpositionen, Bestellungen } from './app';

export type EnrichedBestellungen = Bestellungen & {
  hauptpaketName: string;
  extrasName: string;
};

export type EnrichedBestellpositionen = Bestellpositionen & {
  bestellungName: string;
  allergeneName: string;
  leihgeschirrName: string;
};
