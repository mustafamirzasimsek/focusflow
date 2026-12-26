import { useCallback, useLayoutEffect, useRef } from 'react';

/**
 * Kimliği hiç değişmeyen, çağrıldığında en son hâli çalıştıran işlev. Parmak hareketlerine verilir:
 * hareket tanımı her çizimde yeniden kurulmaz.
 */
export function useStableCallback<Args extends unknown[], Result>(handler: (...args: Args) => Result): (...args: Args) => Result {
  const latest = useRef(handler);
  useLayoutEffect(() => { latest.current = handler; }, [handler]);
  return useCallback((...args: Args) => latest.current(...args), []);
}
