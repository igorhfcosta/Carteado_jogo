import { httpsCallable } from 'firebase/functions';
import { ensureAnonymousAuth, functions } from '../firebase';
export const ONLINE_VERSION=2;
export function onlineErrorMessage(error: unknown): string {
  const value=error as {code?:string;message?:string};
  if(value?.code==='permission-denied')return 'Seu acesso à sala terminou. Volte ao menu para entrar novamente.';
  if(['functions/invalid-argument','functions/failed-precondition','functions/not-found','functions/permission-denied'].includes(value?.code??''))return value.message??'Não foi possível concluir a ação.';
  if(value?.code==='functions/unauthenticated')return 'Não foi possível recuperar sua sessão. Tente novamente.';
  if(value?.code==='functions/unavailable'||value?.code==='functions/deadline-exceeded'||!navigator.onLine)return 'Conexão interrompida. Tentando reconectar…';
  return 'Não foi possível conectar ao modo online. Tente novamente em instantes.';
}
export async function onlineCommand(data:Record<string,unknown>):Promise<{code?:string|null;serverTime?:number}> {
  try {
    await ensureAnonymousAuth();
    const callable=httpsCallable<Record<string,unknown>,{code?:string|null;serverTime?:number}>(functions,'onlineCommand');
    const retryable=['join','resume','heartbeat','ready','recover','leave'].includes(String(data.type)) || (['action','create'].includes(String(data.type))&&typeof data.requestId==='string');
    for(let attempt=0;;attempt++) {
      try {return (await callable({...data,version:ONLINE_VERSION})).data;}
      catch(error) {
        const code=(error as {code?:string}).code;
        if(attempt>0 || !retryable || !navigator.onLine || !['functions/unavailable','functions/deadline-exceeded'].includes(code??''))throw error;
        // Keep the same request ID: a lost response must not duplicate the move.
        await new Promise(resolve=>window.setTimeout(resolve,800));
      }
    }
  } catch(error) {
    const safe=new Error(onlineErrorMessage(error));
    Object.assign(safe,{code:(error as {code?:string})?.code});throw safe;
  }
}
export const onlineContext=new Map<string,{matchId:string;turnNumber:number}>();
export async function sendOnlineAction(code:string,action:string,args:Record<string,unknown>={}) {
  const context=onlineContext.get(code);
  if(!context)throw new Error('Aguarde a sincronização da partida.');
  await onlineCommand({type:'action',code,action,args,...context,requestId:crypto.randomUUID()});
}
