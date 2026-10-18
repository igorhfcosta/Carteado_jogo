import {useEffect,useState} from 'react';
import {onlineCommand} from '../services/onlineTransport';
export type OnlineConnection='connecting'|'online'|'reconnecting'|'offline';
export function useOnlineConnection(code:string,onError:(message:string)=>void,readyMatch:string|null=null) {
  const [connection,setConnection]=useState<OnlineConnection>('connecting');
  const [clockOffset,setClockOffset]=useState(0);
  useEffect(()=>{
    if(!code)return;
    let stopped=false,timer=0,failedAt=0,inFlight=false;
    const pulse=async()=>{
      if(stopped||inFlight)return;
      inFlight=true;const sent=Date.now();
      try {
        if(!navigator.onLine)throw new Error('Conexão interrompida. Tentando reconectar…');
        const result=await onlineCommand({type:'heartbeat',code,readyMatch});
        if(stopped)return;
        if(result.serverTime)setClockOffset(result.serverTime-(sent+Date.now())/2);
        failedAt=0;setConnection('online');
      } catch(error) {
        if(stopped)return;
        failedAt ||=Date.now();setConnection(Date.now()-failedAt>90000?'offline':'reconnecting');
        const value=error as Error & {code?:string};
        if(['functions/permission-denied','functions/failed-precondition','functions/not-found'].includes(value.code??'')){onError(value.message);setConnection('offline');stopped=true;}
      } finally {inFlight=false;if(!stopped)timer=window.setTimeout(()=>void pulse(),5000);}
    };
    const reconnect=()=>{window.clearTimeout(timer);void pulse();};
    const disconnect=()=>setConnection('reconnecting');
    void pulse();window.addEventListener('online',reconnect);window.addEventListener('offline',disconnect);
    return ()=>{stopped=true;window.clearTimeout(timer);window.removeEventListener('online',reconnect);window.removeEventListener('offline',disconnect);};
  },[code,onError,readyMatch]);
  return {connection,clockOffset};
}
