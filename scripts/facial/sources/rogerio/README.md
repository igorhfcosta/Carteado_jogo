# Fontes faciais de Ana e Rogério

As referências foram renderizadas dos GLBs originais, sem iluminação adicional, com câmera ortográfica. Cada edição usa somente a referência do próprio personagem. As 16 fontes foram produzidas com a ferramenta integrada `image_gen`; prompts completos em `../social-prompts.json`.

`compose_characters.py` mantém perfis individuais: centros de olhos, sobrancelhas, cantos da boca, profundidade frontal e enquadramento. Ana usa centro de câmera Y=0,87; Rogério Y=0,85, com frustum ±0,11. O compositor protege cabelo, dentes e detalhes centrais do rosto. Não aplica coordenadas de Igor a outros modelos.

Os atlas derivados preservam pixels fora das máscaras. Os recortes RGBA usados no runtime mantêm a resolução nativa: cada texel continua correspondendo ao atlas 2048² original. A transparência marca somente as áreas editadas; o atlas original permanece no material. O arquivo `facialPatchRects.ts` registra a transformação de amostragem das UVs.

```sh
python scripts/facial/compose_characters.py
python scripts/facial/compose_characters.py --verify
```

Requer Pillow e numpy apenas para desenvolvimento offline. O modo de verificação não regenera imagens. Os GLBs e os atlas aprovados de Igor não são escritos pelo compositor.
