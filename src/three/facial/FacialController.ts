import { NoColorSpace, TextureLoader, type Mesh, type MeshStandardMaterial, type Texture } from 'three';
import { facialRegistry, igorBlinkMaskPath, type FacialExpression } from './facialRegistry.ts';
import { BlinkController } from './BlinkController.ts';
import { BlinkLayer } from './BlinkLayer.ts';
import type { TexturePool } from './TexturePool.ts';

export interface FacialStatus {
  selected: FacialExpression; active: FacialExpression; automatic: boolean; interval: number;
  blinkDurationMs: number; blinking: boolean; blinkSupported: boolean; available: FacialExpression[];
  loading: boolean; loaded: number; errors: string[]; texture: string; dimensions: string;
}

/** Owns one instance's material and textures. No game actions or skeletal changes. */
export class FacialController {
  private original: MeshStandardMaterial;
  private owned: MeshStandardMaterial;
  private textures = new Map<FacialExpression, Texture>();
  private mask: Texture | null = null;
  private pending = new Map<string, Promise<void>>();
  private disposed = false;
  private listeners = new Set<() => void>();
  readonly blinkClock = new BlinkController();
  readonly eyelids: BlinkLayer;
  private state: FacialStatus;
  private mesh: Mesh;
  private resolvePath: (path: string) => string;
  private load: (url: string) => Promise<Texture>;
  private paths: Readonly<Partial<Record<FacialExpression, string>>>;
  private releases = new Map<string, () => void>();
  private cacheLimit = Infinity;
  private options: { patchRect?: readonly [number, number, number, number]; pool?: TexturePool };
  private maskPath: string;
  private characterId: string;

  constructor(mesh: Mesh, characterId: string, resolvePath: (path: string) => string,
    load: (url: string) => Promise<Texture> = url => new TextureLoader().loadAsync(url),
    options: { patchRect?: readonly [number, number, number, number]; pool?: TexturePool } = {}) {
    if (Array.isArray(mesh.material) || !('map' in mesh.material) || !mesh.material.map)
      throw new Error('O experimento requer um material com atlas de cor.');
    this.mesh = mesh; this.original = mesh.material as MeshStandardMaterial;
    this.owned = this.original.clone(); this.mesh.material = this.owned;
    this.options = options; this.characterId = characterId;
    this.eyelids = new BlinkLayer(this.owned, options.patchRect);
    this.paths = facialRegistry[characterId] ?? {}; this.resolvePath = resolvePath; this.load = load;
    if (options.patchRect) this.paths = Object.fromEntries(Object.keys(this.paths).map(e => [e, `textures/facial/${characterId}/patches/${e}.png`]));
    this.maskPath = options.patchRect ? `textures/facial/${characterId}/patches/mask.png` : characterId === 'igor' ? igorBlinkMaskPath : `textures/facial/${characterId}/blink-layer-mask.png`;
    this.state = { selected: 'neutral', active: 'neutral', automatic: false, interval: 4,
      blinkDurationMs: 140, blinking: false, blinkSupported: false, available: ['neutral'],
      loading: false, loaded: 1, errors: [], texture: 'Original do GLB', dimensions: this.dimensions(this.original.map!) };
  }
  get material() { return this.owned; }
  setCacheLimit(limit: number) { this.cacheLimit = Math.max(3, limit); this.trimCache(); }
  private trimCache() {
    for (const [key, texture] of this.textures) {
      if (this.textures.size <= this.cacheLimit) break;
      if (key === 'closed' || key === this.state.selected) continue;
      this.textures.delete(key);
      if (this.options.pool) { this.releases.get(key)?.(); this.releases.delete(key); } else texture.dispose();
    }
    this.emit({ loaded: 1 + this.textures.size, available: ['neutral', ...this.textures.keys()] });
  }
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private emit(patch: Partial<FacialStatus>) {
    if (this.disposed) return;
    this.state = { ...this.state, ...patch }; this.listeners.forEach(listener => listener());
  }
  private dimensions(texture: Texture) {
    const image = texture.image as { width?: number; height?: number } | undefined;
    return `${image?.width ?? '?'} × ${image?.height ?? '?'}`;
  }
  private copySampling(texture: Texture, mask: boolean) {
    const original = this.original.map!;
    texture.colorSpace = mask ? NoColorSpace : original.colorSpace;
    texture.flipY = original.flipY; texture.wrapS = original.wrapS; texture.wrapT = original.wrapT;
    texture.magFilter = original.magFilter; texture.minFilter = original.minFilter;
    texture.generateMipmaps = original.generateMipmaps; texture.anisotropy = original.anisotropy;
    texture.channel = original.channel; texture.matrixAutoUpdate = original.matrixAutoUpdate;
    texture.offset.copy(original.offset); texture.repeat.copy(original.repeat); texture.center.copy(original.center);
    texture.rotation = original.rotation; texture.matrix.copy(original.matrix); texture.needsUpdate = true;
  }
  private loadOne(key: FacialExpression | 'mask', path: string) {
    if (this.disposed || (key === 'mask' ? this.mask : this.textures.has(key))) return Promise.resolve();
    const existing = this.pending.get(key); if (existing) return existing;
    this.emit({ errors: this.state.errors.filter(error => !error.startsWith(key + ':')) });
    const pending = Promise.resolve().then(async () => {
      try {
        if (this.disposed) return;
        const url = this.resolvePath(path);
        const lease = this.options.pool?.acquire(`${this.original.map!.uuid}:${url}`, () => this.load(url));
        if (lease) { this.releases.get(key)?.(); this.releases.set(key, lease.release); }
        const texture = await (lease ? lease.promise : this.load(url));
        if (this.disposed) { if (!lease) texture.dispose(); return; }
        this.copySampling(texture, key === 'mask'); texture.name = `${this.characterId}-facial-${key}`;
        if (key === 'mask') this.mask = texture; else this.textures.set(key, texture);
        this.trimCache();
        this.eyelids.setTextures(this.textures.get('closed'), this.mask);
        this.emit({ loaded: 1 + this.textures.size, available: ['neutral', ...this.textures.keys()],
          blinkSupported: !!this.mask && this.textures.has('closed') });
      } catch (error) {
        this.emit({ errors: [...this.state.errors, `${key}: ${error instanceof Error ? error.message : String(error)}`] });
        console.warn(`${this.characterId}: falha ao carregar recurso facial`, key, error);
      } finally {
        this.pending.delete(key); this.emit({ loading: this.pending.size > 0 });
      }
    });
    this.pending.set(key, pending); this.emit({ loading: true }); return pending;
  }
  /** Warm common expressions at entry; the debug may explicitly request all. */
  loadTextures(expressions: readonly FacialExpression[] = Object.keys(this.paths) as FacialExpression[]) {
    const requests = expressions.flatMap(expression => {
      const path = this.paths[expression]; return path ? [this.loadOne(expression, path)] : [];
    });
    if (expressions.includes('closed')) requests.push(this.loadOne('mask', this.maskPath));
    return Promise.all(requests).then(() => {});
  }
  select(expression: FacialExpression, preserveBlink = false) {
    if (this.disposed || (expression !== 'neutral' && !this.textures.has(expression))) return false;
    if (!preserveBlink) this.blinkClock.cancel();
    const texture = expression === 'neutral' ? this.original.map! : this.textures.get(expression)!;
    this.owned.map = this.options.patchRect ? this.original.map : texture;
    if (this.options.patchRect) this.eyelids.setEmotion(expression === 'neutral' ? null : texture);
    this.emit({ selected: expression, texture: expression === 'neutral' ? 'Original do GLB' : this.paths[expression],
      dimensions: this.dimensions(texture) }); this.syncBlink();
    if (expression !== 'neutral') { this.textures.delete(expression); this.textures.set(expression, texture); }
    this.trimCache();
    return true;
  }
  private syncBlink() {
    const blinking = this.blinkClock.active && this.state.blinkSupported && this.state.selected !== 'closed';
    this.eyelids.setActive(blinking);
    const active = blinking ? 'closed' : this.state.selected;
    if (this.state.blinking !== blinking || this.state.active !== active) this.emit({ active, blinking });
  }
  blink(now: number) {
    if (this.disposed || !this.state.blinkSupported || this.state.selected === 'closed') return;
    this.blinkClock.start(now); this.syncBlink();
  }
  setBlinkDuration(milliseconds: number, now: number) {
    if (this.disposed) return;
    this.blinkClock.setDuration(milliseconds, now); this.emit({ blinkDurationMs: this.blinkClock.durationMs }); this.syncBlink();
  }
  configure(automatic: boolean, interval: number, now: number) {
    if (this.disposed) return;
    this.blinkClock.configure(automatic, interval, now);
    this.emit({ automatic, interval: this.blinkClock.interval }); this.syncBlink();
  }
  tick(now: number) {
    if (this.disposed) return;
    this.blinkClock.tick(now, this.state.blinkSupported, this.state.selected === 'closed'); this.syncBlink();
  }
  restore() { this.configure(false, this.state.interval, 0); this.select('neutral'); }
  dispose() {
    if (this.disposed) return;
    if (this.mesh.material === this.owned) this.mesh.material = this.original;
    this.disposed = true; this.listeners.clear(); this.owned.dispose();
    if (this.options.pool) this.releases.forEach(release => release());
    else { this.textures.forEach(texture => texture.dispose()); this.mask?.dispose(); }
    this.releases.clear(); this.textures.clear(); this.mask = null;
  }
}
