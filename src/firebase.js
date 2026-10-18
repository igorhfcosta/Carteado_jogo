import { initializeApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getFunctions, connectFunctionsEmulator } from 'firebase/functions';
import { getAuth, signInAnonymously, connectAuthEmulator } from 'firebase/auth';
const emulated=import.meta.env.DEV && import.meta.env.VITE_FIREBASE_EMULATORS==='true';
const app=initializeApp({
  apiKey:emulated?'demo-key':'AIzaSyDQSTvO7aciuaCJ8szdvXXqkj96rDGtEU8',
  authDomain:'carteado-da-probabilidade.firebaseapp.com',
  projectId:emulated?'demo-carteado':'carteado-da-probabilidade',
  storageBucket:'carteado-da-probabilidade.firebasestorage.app',
  messagingSenderId:'482141757232',appId:'1:482141757232:web:af9c13f3105a3cfe76b2f5'
});
export const db=getFirestore(app);
export const auth=getAuth(app);
export const functions=getFunctions(app,'us-central1');
if(emulated) {
  connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});
  connectFirestoreEmulator(db,'127.0.0.1',8080);
  connectFunctionsEmulator(functions,'127.0.0.1',5001);
}
let authentication;
export function ensureAnonymousAuth() {
  if(!authentication)authentication=(async()=>{
    await auth.authStateReady();
    return auth.currentUser??(await signInAnonymously(auth)).user;
  })().catch(error=>{authentication=null;throw error;});
  return authentication;
}
