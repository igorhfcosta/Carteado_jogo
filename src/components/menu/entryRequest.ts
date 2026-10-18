/** Guards entry requests without changing the multiplayer protocol. Late rooms are left explicitly. */
export function createEntryRequest(timeoutMs=90000) {
  let active=false,disposed=false,generation=0;
  const cancel=new Set<()=>void>();
  return {
    get busy(){return active;},
    dispose(){disposed=true;generation++;active=false;cancel.forEach(fn=>fn());cancel.clear();},
    async run<T>(task:()=>Promise<T>,accept:(result:T)=>void,late:(result:T)=>Promise<unknown>,fail:(error:unknown)=>void):Promise<void>{
      if(active||disposed)return;
      active=true;const id=++generation;
      let finish!:()=>void;
      const ended=new Promise<void>(resolve=>{finish=resolve;});
      const stop=()=>{clearTimeout(timer);finish();cancel.delete(stop);};
      cancel.add(stop);
      const timer=setTimeout(()=>{
        if(!disposed&&id===generation){generation++;active=false;fail(new Error('entry-timeout'));}
        stop();
      },timeoutMs);
      void Promise.resolve().then(task).then(result=>{
        if(disposed||id!==generation){void late(result).catch(error=>console.error('Late entry cleanup failed',error));return;}
        active=false;accept(result);
      },error=>{if(!disposed&&id===generation){active=false;fail(error);}}).finally(stop);
      await ended;
    }
  };
}
