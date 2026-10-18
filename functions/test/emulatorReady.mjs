// A callable returning UNAUTHENTICATED proves Functions finished loading.
export async function waitForEmulators(timeoutMs=180000) {
  const deadline=Date.now()+timeoutMs;
  while(Date.now()<deadline) {
    try {
      const response=await fetch('http://127.0.0.1:5001/demo-carteado/us-central1/onlineCommand',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:{version:2,type:'recover'}}),signal:AbortSignal.timeout(Math.min(60000,Math.max(1,deadline-Date.now()))),
      });
      if((await response.json()).error?.status==='UNAUTHENTICATED')return;
    } catch { /* Allow the local emulator to finish booting. */ }
    await new Promise(resolve=>setTimeout(resolve,1000));
  }
  throw Error('Emuladores indisponíveis. Inicie npm run emulators:online e aguarde onlineCommand ficar pronto.');
}
