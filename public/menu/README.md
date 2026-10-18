# Fundo do menu

O menu funciona sem imagem, com uma biblioteca leve desenhada em CSS.

Para usar a arte final:

1. Coloque `library-menu.webp` (ou AVIF) nesta pasta. Sugestão: 1920×1080, otimizada para até aproximadamente 250 KB.
2. Configure em `.env.local`: `VITE_MENU_BACKGROUND=menu/library-menu.webp`.
3. Reinicie o Vite; para publicar, gere uma nova build.

O caminho usa a base do projeto automaticamente. A imagem só aparece no menu; nenhum recurso 3D é necessário para esse fundo.
