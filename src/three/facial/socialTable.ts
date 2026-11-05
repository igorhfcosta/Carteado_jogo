import type { Object3D } from 'three';
import { SocialController } from './SocialController';
import type { ReactionController } from './ReactionController';
export interface SocialMember { id: string; characterId: string; name: string; source: Object3D; controller: ReactionController }
export class SocialTable extends SocialController {
  private state: readonly SocialMember[] = [];
  private listeners = new Set<() => void>();
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  attach(member: SocialMember) {
    const unregister = this.register(member.id, member.controller, member.characterId);
    this.state = [...this.state.filter(m => m.id !== member.id), member]; this.listeners.forEach(f => f());
    return () => { unregister(); this.state = this.state.filter(m => m !== member); this.listeners.forEach(f => f()); };
  }
}
const tables = new WeakMap<Object3D, SocialTable>();
export function socialTable(scene: Object3D) { let table = tables.get(scene); if (!table) { table = new SocialTable(); tables.set(scene, table); } return table; }
