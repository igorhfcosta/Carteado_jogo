import type { LanguageCode } from '../game/state/types';

const pt = {
  title:'Testes de animação', character:'Personagem', ana:'Ana — esquerda', igor:'Igor — centro', rogerio:'Rogério — direita',
  wait:'Espera', reactions:'Reações', victory:'Vitória', parameters:'Parâmetros do teste', calibration:'Inspeção e calibração existentes',
  breathe:'Testar respiração', tableLook:'Testar olhar para mesa', posture:'Testar mudança de postura', sideLook:'Testar olhar lateral',
  thinking:'Testar pensando', watchDice:'Testar observando dados', draw:'Testar comprando carta', discard:'Testar descartando carta',
  satisfied:'Testar satisfeito', frustrated:'Testar frustrado', surprise:'Testar surpresa', celebrate:'Testar comemoração completa',
  stop:'Interromper animação', base:'Restaurar pose-base', automatic:'Voltar ao modo automático', speed:'Velocidade', intensity:'Intensidade', repeat:'Repetições',
  missing:'Ossos ausentes', none:'nenhum', conflict:'Conflito', mode:'Modo', clip:'Animação', state:'Estado', progress:'Progresso', absent:'Assento sem modelo carregado',
};
const en:typeof pt = {
  title:'Animation tests', character:'Character', ana:'Ana — left', igor:'Igor — center', rogerio:'Rogério — right',
  wait:'Idle', reactions:'Reactions', victory:'Victory', parameters:'Test parameters', calibration:'Existing inspection and calibration',
  breathe:'Test breathing',tableLook:'Test table look',posture:'Test posture',sideLook:'Test side look',thinking:'Test thinking',watchDice:'Test watching dice',
  draw:'Test drawing card',discard:'Test discarding card',satisfied:'Test satisfied',frustrated:'Test frustrated',surprise:'Test surprise',celebrate:'Test full celebration',
  stop:'Interrupt animation',base:'Restore base pose',automatic:'Return to automatic',speed:'Speed',intensity:'Intensity',repeat:'Repetitions',
  missing:'Missing bones',none:'none',conflict:'Conflict',mode:'Mode',clip:'Animation',state:'State',progress:'Progress',absent:'Seat without a loaded model',
};
const es:typeof pt = {
  title:'Pruebas de animación',character:'Personaje',ana:'Ana — izquierda',igor:'Igor — centro',rogerio:'Rogério — derecha',
  wait:'Espera',reactions:'Reacciones',victory:'Victoria',parameters:'Parámetros de prueba',calibration:'Inspección y calibración existentes',
  breathe:'Probar respiración',tableLook:'Probar mirada a la mesa',posture:'Probar postura',sideLook:'Probar mirada lateral',thinking:'Probar pensando',watchDice:'Probar observando dados',
  draw:'Probar compra de carta',discard:'Probar descarte',satisfied:'Probar satisfecho',frustrated:'Probar frustrado',surprise:'Probar sorpresa',celebrate:'Probar celebración completa',
  stop:'Interrumpir animación',base:'Restaurar pose base',automatic:'Volver al modo automático',speed:'Velocidad',intensity:'Intensidad',repeat:'Repeticiones',
  missing:'Huesos ausentes',none:'ninguno',conflict:'Conflicto',mode:'Modo',clip:'Animación',state:'Estado',progress:'Progreso',absent:'Asiento sin modelo cargado',
};
export const rigAnimationText = (language:LanguageCode='pt-BR')=>language==='en'?en:language==='es'?es:pt;
