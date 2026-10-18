/**
 * Temas de carta.
 * Começamos simples, mas isso já deixa a estrutura pronta
 * para alternar visual CSS / imagem no futuro.
 */

export interface CardTheme {
  id: string;
  name: string;
  useImages: boolean;
}

export const cardThemes: CardTheme[] = [
  {
    id: "css-default",
    name: "CSS padrão",
    useImages: false,
  },
  {
    id: "physical-scan",
    name: "Cartas físicas",
    useImages: true,
  },
];
