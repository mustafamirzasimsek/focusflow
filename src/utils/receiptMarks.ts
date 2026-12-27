/**
 * Bir kaydın hangi oturumları zaten saydığı. Yalnız son kimliği tutmak yetmez: iki sekmenin yazıları
 * birbirine girerse yarım kalan oturum yeniden denendiğinde ikinci kez sayılır.
 * Eski sürümler yalnız `lastPomodoroReceiptId` okur, o yüzden o da yazılmaya devam eder.
 */
export interface ReceiptMarks {
  lastPomodoroReceiptId?: string;
  /** Son sayılan oturumlar, en yenisi sonda. */
  receiptIds?: string[];
}

const KEPT_IDS = 8;

/** Saklanan bir kayıttan yalnız geçerli işaretleri alır. */
export function readReceiptMarks(value: { lastPomodoroReceiptId?: unknown; receiptIds?: unknown } | null | undefined): ReceiptMarks {
  const last = value?.lastPomodoroReceiptId;
  const ids = Array.isArray(value?.receiptIds)
    ? value.receiptIds.filter((id): id is string => typeof id === 'string').slice(-KEPT_IDS) : [];
  return {
    ...(typeof last === 'string' ? { lastPomodoroReceiptId: last } : {}),
    ...(ids.length ? { receiptIds: ids } : {}),
  };
}

export function hasReceipt(record: ReceiptMarks | undefined, id: string): boolean {
  const { lastPomodoroReceiptId, receiptIds } = readReceiptMarks(record);
  return lastPomodoroReceiptId === id || (receiptIds?.includes(id) ?? false);
}

/** Bu oturum da sayıldıktan sonraki işaretler. Eski sürümün yazdığı son kimlik listede yoksa ona da yer açılır. */
export function markReceipt(record: ReceiptMarks | undefined, id: string): Required<ReceiptMarks> {
  const { lastPomodoroReceiptId: last, receiptIds = [] } = readReceiptMarks(record);
  const before = last === undefined || receiptIds.includes(last) ? receiptIds : [...receiptIds, last];
  return { lastPomodoroReceiptId: id, receiptIds: [...before.filter((item) => item !== id), id].slice(-KEPT_IDS) };
}
