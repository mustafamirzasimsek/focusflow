/** Bir satırın listeye nereden geldiği. Geri alınan görev soldan döner, yeni görev yazıldığı kutudan çıkar. */
export type Arrival = { from: 'left' } | { from: 'sheet'; y: number };

const KEEP_MS = 1200;
const arrivals = new Map<string, Arrival>();

export function announceArrival(ids: readonly string[], arrival: Arrival): void {
  for (const id of ids) arrivals.set(id, arrival);
  setTimeout(() => { for (const id of ids) if (arrivals.get(id) === arrival) arrivals.delete(id); }, KEEP_MS);
}

export const arrivalOf = (id: string): Arrival | undefined => arrivals.get(id);

/** Yeni görevin kutudan satırına varma süresi ve değdiği an. */
export const FLIGHT_MS = 320;
export const FLIGHT_CONTACT_MS = 290;
/** Satırın yerinin üstüne havada vardığı an ve kaç piksel yukarıda durduğu. */
export const FLIGHT_OVER_MS = 200;
export const FLIGHT_LIFT = 7;
