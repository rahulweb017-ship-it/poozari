import account from './messages/account';
import auth from './messages/auth';
import booking from './messages/booking';
import browse from './messages/browse';
import common from './messages/common';
import forms from './messages/forms';
import home from './messages/home';
import live from './messages/live';
import pandit from './messages/pandit';
import puja from './messages/puja';
import shop from './messages/shop';

const namespaces = { common, home, puja, booking, account, live, auth, pandit, shop, browse, forms };

export type Lang = 'en' | 'hi';
export const LANGS: Lang[] = ['en', 'hi'];

type Tree = { [key: string]: string | Tree };
type English = { [N in keyof typeof namespaces]: (typeof namespaces)[N]['en'] };

/** Dotted paths to every string, e.g. "common.tabs.home". */
type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

export type MessageKey = Leaves<English>;
export type Vars = Record<string, string | number>;

const dictionaries: Record<Lang, Tree> = {
  en: Object.fromEntries(Object.entries(namespaces).map(([n, m]) => [n, m.en as Tree])),
  hi: Object.fromEntries(Object.entries(namespaces).map(([n, m]) => [n, m.hi as Tree])),
};

function lookup(tree: Tree, key: string): string | undefined {
  let node: string | Tree | undefined = tree;
  for (const part of key.split('.')) {
    if (!node || typeof node === 'string') return undefined;
    node = node[part];
  }
  return typeof node === 'string' ? node : undefined;
}

/** Looks a key up in `lang`, falling back to English; `{name}` placeholders are filled from `vars`. */
export function translate(lang: Lang, key: MessageKey, vars?: Vars): string {
  const text = lookup(dictionaries[lang], key) ?? lookup(dictionaries.en, key) ?? key;
  return vars ? text.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m)) : text;
}
