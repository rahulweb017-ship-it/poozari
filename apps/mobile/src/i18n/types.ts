/** Same shape as the English messages, every leaf a string: Hindi must translate every key. */
export type Messages<T> = { [K in keyof T]: T[K] extends string ? string : Messages<T[K]> };

export interface Namespace<T> {
  en: T;
  hi: Messages<T>;
}

/** Declares a message namespace; `hi` is checked against the keys of `en`. */
export function defineMessages<T>(ns: Namespace<T>): Namespace<T> {
  return ns;
}
