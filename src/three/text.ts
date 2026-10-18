import type { LanguageCode } from "../game/state/types";

const messages = {
  "pt-BR": {
    loading: "Preparando a mesa…", retry: "Tentar novamente",
    compatibility: "Verifique se a aceleração gráfica e o WebGL estão disponíveis no navegador.",
    unavailable: "Não foi possível carregar a mesa 3D neste dispositivo.",
    quality: "Qualidade gráfica", low: "Leve", standard: "Padrão", hand: "Sua mão",
    numeric: "Numérico", effects: "Efeitos", discard: "Descarte", total: "Soma",
    rollError: "Os dados não estabilizaram. Tente rolar novamente.",
    hint: "Selecione uma carta para começar", turn: "Sua vez", waiting: "Aguarde sua vez",
    brand: "ESTRATÉGIA · CÁLCULO · PROBABILIDADE", selected: "selecionada",
  },
  en: {
    loading: "Preparing the table…", retry: "Try again",
    compatibility: "Check that hardware acceleration and WebGL are available in your browser.",
    unavailable: "The 3D table could not load on this device.",
    quality: "Graphics quality", low: "Low", standard: "Standard", hand: "Your hand",
    numeric: "Numbers", effects: "Effects", discard: "Discard", total: "Sum",
    rollError: "The dice did not settle. Please roll again.",
    hint: "Select a card to begin", turn: "Your turn", waiting: "Waiting for your turn",
    brand: "STRATEGY · CALCULATION · PROBABILITY", selected: "selected",
  },
  es: {
    loading: "Preparando la mesa…", retry: "Intentar de nuevo",
    compatibility: "Comprueba que la aceleración gráfica y WebGL estén disponibles en el navegador.",
    unavailable: "No se pudo cargar la mesa 3D en este dispositivo.",
    quality: "Calidad gráfica", low: "Ligera", standard: "Estándar", hand: "Tu mano",
    numeric: "Numérico", effects: "Efectos", discard: "Descarte", total: "Suma",
    rollError: "Los dados no se estabilizaron. Vuelve a lanzarlos.",
    hint: "Selecciona una carta para empezar", turn: "Tu turno", waiting: "Espera tu turno",
    brand: "ESTRATEGIA · CÁLCULO · PROBABILIDAD", selected: "seleccionada",
  },
};

export const sceneText = (language: LanguageCode) => messages[language];
