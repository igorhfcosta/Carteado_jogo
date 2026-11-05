import { Vector4, type MeshStandardMaterial, type Texture } from 'three';

/** Composites only approved eyelid texels over the currently selected atlas. */
export class BlinkLayer {
  readonly uniforms = {
    facialEmotionMap: { value: null as Texture | null },
    facialEmotionWeight: { value: 0 },
    facialPatchRect: { value: new Vector4(0, 0, 1, 1) },
    igorBlinkMap: { value: null as Texture | null },
    igorBlinkMask: { value: null as Texture | null },
    igorBlinkWeight: { value: 0 },
  };
  constructor(material: MeshStandardMaterial, patchRect?: readonly [number, number, number, number]) {
    if (patchRect) this.uniforms.facialPatchRect.value.fromArray(patchRect);
    const originalHook = material.onBeforeCompile;
    const originalKey = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      originalHook.call(material, shader, renderer);
      Object.assign(shader.uniforms, this.uniforms);
      shader.fragmentShader = 'uniform sampler2D facialEmotionMap;\nuniform float facialEmotionWeight;\nuniform vec4 facialPatchRect;\nuniform sampler2D igorBlinkMap;\nuniform sampler2D igorBlinkMask;\nuniform float igorBlinkWeight;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        #ifdef USE_MAP
          vec2 patchUv = (vMapUv - facialPatchRect.xy) / facialPatchRect.zw;
          float insidePatch = step(0.0, patchUv.x) * step(0.0, patchUv.y) * step(patchUv.x, 1.0) * step(patchUv.y, 1.0);
          if (insidePatch > 0.5) {
            if (facialEmotionWeight > 0.0) {
              vec4 emotion = texture2D(facialEmotionMap, patchUv);
              diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * emotion.rgb, emotion.a * facialEmotionWeight);
            }
            if (igorBlinkWeight > 0.0) {
              float eyelid = texture2D(igorBlinkMask, patchUv).r * igorBlinkWeight;
              vec3 closedColor = texture2D(igorBlinkMap, patchUv).rgb;
              // Preserve the base material tint and the original lighting.
              diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * closedColor, eyelid);
            }
          }
        #endif
      `);
    };
    material.customProgramCacheKey = () => `${originalKey}:facial-layers-v3`;
  }
  setTextures(closed: Texture | undefined, mask: Texture | null) {
    this.uniforms.igorBlinkMap.value = closed ?? null; this.uniforms.igorBlinkMask.value = mask;
  }
  setActive(active: boolean) { this.uniforms.igorBlinkWeight.value = active ? 1 : 0; }
  setEmotion(texture: Texture | null) { this.uniforms.facialEmotionMap.value = texture; this.uniforms.facialEmotionWeight.value = texture ? 1 : 0; }
}
