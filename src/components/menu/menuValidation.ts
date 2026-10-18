import type { RoomForm } from './OnlineViews';
export function validRoomCode(code:string){return /^[A-HJ-NP-Z2-9]{4,6}$/.test(code);}
export function cleanRoomForm(form:RoomForm):RoomForm{return {...form,name:form.name.trim(),roomName:form.roomName.trim(),code:form.code.trim().toUpperCase()};}
