/**
 * Temas de dados.
 * No futuro, isso pode controlar CSS, SVG ou imagem.
 */

export interface DiceTheme {
  id: string;
  name: string;
  bodyColor: string;
  pipColor: string;
  shadow: string;
}

export const diceThemes: DiceTheme[] = [
  {
    id: "classic-ivory",
    name: "Marfim clássico",
    bodyColor: "#f6f1e8",
    pipColor: "#2b0b63",
    shadow: "0 10px 24px rgba(0,0,0,.24)",
  },
  {
    id: "royal-purple",
    name: "Roxo real",
    bodyColor: "#5f22c8",
    pipColor: "#ffffff",
    shadow: "0 10px 24px rgba(43,11,99,.36)",
  },
];
