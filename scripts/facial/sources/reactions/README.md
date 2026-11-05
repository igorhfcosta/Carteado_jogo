# Reações do Igor — fontes das etapas 2 e 3

As quatro imagens de referência editadas foram criadas com a ferramenta
integrada `image_gen`. Os prompts exatos e os caminhos originais das gerações
estão em `prompts.json`. As versões locais PNG 1024² são as fontes efetivamente
usadas pelo compositor; não dependem desses caminhos externos para reprodução.

`canonical-reference.png` mostra o GLB original com seu atlas original,
`MeshBasicMaterial`, câmera ortográfica em (0, 0.85, 1), olhando para
(0, 0.85, 0), frustum horizontal e vertical de -0.095 a 0.095. Não há iluminação
adicional gravada nessa referência. Ela permite mapear cada pixel ao espaço
do modelo de forma conhecida.

O script `scripts/facial/compose_reactions.py` projeta somente as diferenças
nas regiões de olhos, sobrancelhas e cantos da boca de volta ao atlas original.
Corrige o desvio global de cor das gerações, protege dentes e pelos faciais e
mantém margens de dois texels nas costuras UV. Não altera geometria ou UVs.
O compositor anterior conserva sua configuração padrão; o argumento opcional
`top` permite incluir a testa nas máscaras das novas sobrancelhas.

```sh
python scripts/facial/compose_reactions.py
python scripts/facial/compose_reactions.py --verify
python scripts/facial/compose_reactions.py --extended
python scripts/facial/compose_reactions.py --extended --verify
```

Requer Pillow e numpy apenas no ambiente Python de desenvolvimento. Não há
novas dependências do jogo. O cache de posições UV fica em `artifacts/facial-v2/`,
identificado pelo hash do GLB. O resultado são `happy-v2.png`, `thinking.png`,
`surprised.png`, `frustrated.png`, suas máscaras e `reactions-manifest.json` em
`public/textures/facial/igor/`. O `happy.png` anterior é mantido para comparação,
mas não é carregado pelo registro atual. A textura aprovada `closed.png` não é
regerada nem modificada por esse script.

Na etapa 3, `veryHappy.png`, `confused.png` e `sad.png` foram criados com a
mesma ferramenta integrada. Os prompts completos estão em
`extended-prompts.json`. Muito feliz usa Feliz como referência aprovada;
Confuso e Triste usam a referência canônica. O modo `--extended` gera somente
`very-happy.png`, `confused.png`, `sad.png`, suas máscaras, a máscara de
pálpebras `blink-layer-mask.png` e `extended-manifest.json`. Não sobrescreve
os quatro derivados aprovados nem `closed.png`. A nova máscara limita a
composição da piscada às pálpebras, preservando sobrancelhas emocionais.
