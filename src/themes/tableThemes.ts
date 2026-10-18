/**
 * Temas de mesa.
 * A lógica do jogo não depende de nada daqui.
 */

export interface TableTheme {
  id: string;
  name: string;
  background: string;
  feltColor: string;
  borderColor: string;
  shadowColor: string;
}

export const tableThemes: TableTheme[] = [
  {
    id: "classic-purple",
    name: "Roxa clássica",
    background: "radial-gradient(circle at center, #2b0b63 0%, #1a0642 72%)",
    feltColor: "#2b0b63",
    borderColor: "#a855f7",
    shadowColor: "rgba(0,0,0,.38)",
  },
  {
    id: "deep-violet",
    name: "Violeta escura",
    background: "radial-gradient(circle at center, #2b0b63 0%, #12002f 72%)",
    feltColor: "#2b0b63",
    borderColor: "#8b3df1",
    shadowColor: "rgba(0,0,0,.42)",
  },
];
