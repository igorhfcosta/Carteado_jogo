import type { Texture } from 'three';
interface Entry { refs: number; promise: Promise<Texture>; texture?: Texture }
/** Compatible instances share immutable sampling. Last lease releases GPU and CPU ownership. */
export class TexturePool {
  private entries = new Map<string, Entry>();
  acquire(key: string, load: () => Promise<Texture>) {
    let entry = this.entries.get(key);
    if (!entry) {
      const created: Entry = { refs: 0, promise: Promise.resolve().then(load) };
      entry = created; this.entries.set(key, created);
      created.promise = created.promise.then(texture => {
        created.texture = texture;
        if (created.refs === 0) { texture.dispose(); if (this.entries.get(key) === created) this.entries.delete(key); }
        return texture;
      }, error => { if (this.entries.get(key) === created) this.entries.delete(key); throw error; });
    }
    entry.refs++; const held = entry; let released = false;
    return { promise: held.promise, release: () => {
      if (released) return; released = true; held.refs--;
      if (!held.refs) {
        if (this.entries.get(key) === held) this.entries.delete(key);
        held.texture?.dispose();
      }
    } };
  }
  get size() { return this.entries.size; }
}
export const facialTexturePool = new TexturePool();
