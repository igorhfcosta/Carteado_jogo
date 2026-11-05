import type { LanguageCode } from '../../game/state/types';

export const dialogueEvents = {
  thinking: 'Pensando na jogada', goodPlay: 'Boa jogada', greatPlay: 'Grande descarte',
  unfavorable: 'Resultado desfavorável', purchase: 'Compra de carta', opponentGreat: 'Grande jogada do adversário',
  opponentNear: 'Adversário perto de vencer', effect: 'Carta de efeito', victory: 'Vitória', defeat: 'Derrota',
} as const;
export type DialogueEvent = keyof typeof dialogueEvents;
export type DialogueCharacter = 'igor' | 'ana' | 'rogerio';
export const dialogues: Readonly<Record<DialogueCharacter, Readonly<Record<DialogueEvent, readonly string[]>>>> = {
  igor: {
    thinking: ['Já tenho um plano...', 'Calma, tô bolando!', 'Deixa comigo...'],
    goodPlay: ['Boa, essa foi minha!', 'Tá ficando bom!', 'Pegou essa?'],
    greatPlay: ['Aí sim, de uma vez!', 'Olha essa limpeza!', 'Foi tudo junto!'],
    unfavorable: ['Essa doeu, hein!', 'Opa, me pegou!', 'Ainda tem jogo!'],
    purchase: ['Mais uma pra conta!', 'Veio reforço!', 'Essa eu não pedi!'],
    opponentGreat: ['Aí você caprichou!', 'Opa, jogou bonito!', 'Boa! Quero ver outra!'],
    opponentNear: ['Ei, espera por mim!', 'Já tá acabando?', 'Vou ter que correr!'],
    effect: ['Tem surpresa aí!', 'Mudou o jogo, hein!', 'Essa mexeu com tudo!'],
    victory: ['Ganhei! Bora outra?', 'Essa rodada é minha!', 'Valeu a disputa!'],
    defeat: ['Na próxima eu busco!', 'Boa! Quero revanche!', 'Hoje você levou!'],
  },
  ana: {
    thinking: ['Pera, tive uma ideia!', 'Hum, deixa eu ver!', 'Já sei, já sei!'],
    goodPlay: ['Amei essa jogada!', 'Boa! Deu certinho!', 'Isso, consegui!'],
    greatPlay: ['Uau, foi tudo!', 'Que alívio, gente!', 'Olha quanta carta!'],
    unfavorable: ['Ah, não acredito!', 'Poxa, quase deu!', 'Ai, essa complicou!'],
    purchase: ['Ai, mais uma?', 'Olha o que veio!', 'Minha mão só cresce!'],
    opponentGreat: ['Uau, que jogada!', 'Gente, foi tudo?', 'Arrasou nessa!'],
    opponentNear: ['Ai, tá pertinho!', 'Já vai acabar?', 'Agora deu friozinho!'],
    effect: ['Eita, surpresa!', 'Opa, mudou tudo!', 'Essa foi inesperada!'],
    victory: ['Ganhei, que alegria!', 'Deu certo, gente!', 'Adorei essa rodada!'],
    defeat: ['Poxa, eu tava perto!', 'Ah, valeu a rodada!', 'Quero tentar de novo!'],
  },
  rogerio: {
    thinking: ['Uma coisa por vez.', 'Vamos pensar...', 'Tem um caminho aqui.'],
    goodPlay: ['Boa, encaixou.', 'Assim está bom.', 'Um passo a menos.'],
    greatPlay: ['A mão ficou leve.', 'Rendeu bem essa.', 'Tudo no seu lugar.'],
    unfavorable: ['Hora de ajustar.', 'Faz parte do jogo.', 'Vou por outro lado.'],
    purchase: ['Mais uma opção.', 'Vamos com essa.', 'A mão ganhou peso.'],
    opponentGreat: ['Bela escolha.', 'Essa rendeu.', 'Boa, bem pensado.'],
    opponentNear: ['Ficou perto, hein.', 'É bom ficar atento.', 'Hora de caprichar.'],
    effect: ['Mudança de planos.', 'Vamos nos ajustar.', 'Essa muda a conta.'],
    victory: ['Deu certo o plano.', 'Boa partida, pessoal.', 'Hoje encaixou tudo.'],
    defeat: ['Fica o aprendizado.', 'Boa, você levou.', 'Na próxima ajusto.'],
  },
};

/** Presentation-only memory, scoped to one character instance at one table. */
export class DialogueSelector {
  private recent = new Map<string, number>();
  private sequence = 0;
  last = '';
  readonly character: string | undefined;
  constructor(character: string | undefined) { this.character = character; }
  options(event: DialogueEvent): readonly string[] {
    return this.character && Object.hasOwn(dialogues, this.character) ? dialogues[this.character as DialogueCharacter][event] ?? [] : [];
  }
  select(event: DialogueEvent, fallback: string, language?: LanguageCode, index?: number) {
    // Keep the established localized fallback outside the Portuguese catalogue.
    const options = !language || language === 'pt-BR' ? this.options(event) : [];
    if (!options.length) return fallback;
    let text = index !== undefined ? options[index] : undefined;
    if (!text) {
      const candidates = options.filter(value => value !== this.last);
      const oldest = Math.min(...candidates.map(value => this.recent.get(value) ?? -1));
      // Stable ties use catalogue order: dialogue never consumes the game's RNG.
      text = candidates.find(value => (this.recent.get(value) ?? -1) === oldest) ?? fallback;
    }
    this.last = text; this.recent.set(text, ++this.sequence); return text;
  }
  reset() { this.recent.clear(); this.sequence = 0; this.last = ''; }
}
