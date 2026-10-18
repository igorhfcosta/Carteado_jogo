import { ptBR } from "./pt-BR";
import { en } from "./en";
import { es } from "./es";
import type { LanguageCode } from "../game/state/types";

/** Mapa de idiomas. */
export const dictionaries = {
  "pt-BR": ptBR,
  en,
  es,
} as const;

/** Helper simples para pegar o dicionário atual. */
export function getDictionary(language: LanguageCode) {
  return dictionaries[language];
}

type TranslateParams = Record<string, string | number | undefined>;

export function translate(
  language: LanguageCode,
  key: string,
  params: TranslateParams = {}
) {
  const dictionary = getDictionary(language);
  const value = key.split(".").reduce<unknown>((current, part) => {
    if (!current || typeof current !== "object") return undefined;
    return (current as Record<string, unknown>)[part];
  }, dictionary);

  if (typeof value !== "string") return key;

  return value.replace(/\{(\w+)\}/g, (_, paramKey: string) =>
    String(params[paramKey] ?? "")
  );
}
