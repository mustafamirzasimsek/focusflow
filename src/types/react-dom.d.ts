/** Projede react-dom türleri kurulu değil; web tema geçişinin kullandığı tek işlev. */
declare module 'react-dom' {
  export function flushSync<Result>(callback: () => Result): Result;
}
