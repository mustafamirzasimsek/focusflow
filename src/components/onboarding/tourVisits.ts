import type { TOUR_PATHS } from './guidedTour.ts';

export type TourPath = (typeof TOUR_PATHS)[number];
/** Ekranı turun anlatacağı hâle getirir; dönen işlev kişinin bıraktığı hâle çevirir. */
export type TourVisit = () => () => void;

const visits = new Map<TourPath, TourVisit>();

/** Bir ekran, tur geldiğinde ne göstereceğini buraya yazar. */
export function listenForTour(path: TourPath, visit: TourVisit): () => void {
  visits.set(path, visit);
  return () => { if (visits.get(path) === visit) visits.delete(path); };
}

/** Bir turun uğradığı ekranlar. Aynı ekrana ikinci uğrayış, ilkinde bırakılan hâli unutturmaz. */
export function createTourTrip() {
  const undo = new Map<TourPath, () => void>();
  return {
    enter(path: TourPath) {
      const back = visits.get(path)?.();
      if (back && !undo.has(path)) undo.set(path, back);
    },
    end() {
      undo.forEach((back) => back());
      undo.clear();
    },
  };
}
