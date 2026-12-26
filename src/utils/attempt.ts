/**
 * `try … finally` bir bileşenin içinde durursa React Compiler o bileşeni atlar ve ekran her değişiklikte
 * baştan çizilir. Bekleyen iş burada denenir, bileşen yalnız ne yapılacağını söyler.
 */
export async function attempt(work: () => Promise<void>, done: () => void, failed?: () => void): Promise<void> {
  try {
    await work();
  } catch (error) {
    if (!failed) throw error;
    failed();
  } finally {
    done();
  }
}
