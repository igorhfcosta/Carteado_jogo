# Fontes das variações do Igor

Para **Feliz v2, Pensativo, Surpreso e Frustrado**, consulte
[`reactions/README.md`](reactions/README.md). Os dados abaixo documentam a
primeira etapa e a origem da piscada aprovada, que foi preservada.

As duas edições foram produzidas com a ferramenta integrada `image_gen`, usando
como referência o JPEG extraído do GLB, sem modificar o GLB nem a imagem embutida.
Somente os recortes usados na composição foram conservados neste diretório.
As imagens geradas completas não são carregadas pelo jogo.

`eyelid.png`: recorte (960, 416, 1078, 472) da edição de olhos fechados,
normalizada para 2048 × 2048. A linha é usada como sombreamento relativo;
a cor da pele vem do atlas original. O compositor orienta a pálpebra no espaço
do modelo antes de gravá-la nas diferentes ilhas UV.

`happy-mouth.png`: recorte (780, 475, 990, 590) da edição de sorriso,
normalizada para 2048 × 2048. Somente pequenos cantos da boca são compostos,
intersectados com a região facial e os pixels de pele da referência.

Prompts enviados, em sua forma original:

## Olhos fechados

```text
Use case: precise-object-edit. Edit target: the supplied 2048x2048 UV texture atlas of an existing stylized game character. This is NOT a portrait: preserve the exact UV layout and all islands in place. Change ONLY the TWO black oval eyeball markings to closed eyelids matching surrounding orange skin and a fine dark curved eyelid line. One eye is centered near pixel (1003,424) and the other near (1692,923), in the ORIGINAL 2048 image. The eye near (1003,424) is rotated, use the local facial orientation. Keep the brows, moustache, smile, teeth, curls, ears, skin shading and all clothing exactly unchanged. Remove every part of each black oval with locally matched skin, replace by a single natural closed-eye crease. Do not reposition anything, do not change facial identity, no labels, no extra features, no new UV islands. Output same square composition and ideally 2048x2048. All areas outside the two small eye regions must match the reference.
```

## Feliz

```text
Use case: precise-object-edit. Edit target is the supplied 2048x2048 UV texture atlas for Igor, an existing stylized 3D game character. Keep EXACT layout of UV islands unchanged. Change ONLY mouth smile very subtly to a slightly happier smile with slightly lifted corners. Mouth is around original pixel (880,540) in this 2048x2048 atlas. Keep original moustache above mouth, goatee below mouth, teeth shape and existing smile recognizable; no open mouth, no extra teeth, no lipstick. Small happy creases near mouth corners allowed inside a few pixels. Do NOT change the eyes (two black ovals), brows, skin outside mouth, clothes, curls, shoes, island borders, or lighting. This is a surgical retouch of an atlas, NOT a portrait. Output same square composition ideally 2048x2048.
```

## Reprodução e verificação

O script `../compose_igor.py` usa Pillow e numpy somente no desenvolvimento.
Não são dependências JavaScript nem fazem parte do jogo. Instale essas duas
ferramentas em um ambiente Python separado, se precisar reproduzir os arquivos.

```sh
python scripts/facial/compose_igor.py
python scripts/facial/compose_igor.py --verify
```

A verificação recalcula a composição, compara os PNGs, confirma o JPEG original
byte a byte e garante que nenhum pixel fora das máscaras tenha sido alterado.
As máscaras incluem dois texels de margem em costuras UV das pálpebras para
evitar resíduos dos olhos originais na filtragem da textura.
