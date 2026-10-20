# Reformulação visual do menu

Paleta: roxo quase preto `#160824`, roxo profundo `#230c3c`, violeta `#6d28d9` / `#9333ea`, highlights magenta suaves e branco lilás.

- Biblioteca CSS mais perceptível, com tons quentes, blur de 1,2 px, overlay roxo e vinheta. Suporte à imagem existente preservado.
- Painel de 610×660 px no desktop, borda violeta, sombra e dois contornos discretos de cartas. Logo ampliado e centralizado; cabeçalho compacto nos submenus.
- Botões centrais sem números, texto em caixa alta via CSS, destaque para offline e ações secundárias roxas. Configurações incorpora a engrenagem existente. Voltar fica no canto superior esquerdo.
- Inputs, escolhas, regras e lobby seguem a mesma paleta; nenhuma validação, seleção, evento ou regra de navegação foi substituída.
- Entrada em até 500 ms; hover com elevação de 2 px e escala 1,012, clique com escala 0,985, foco visível. Preferência de movimento reduzido respeitada.

Arquivos existentes alterados: `src/components/menu/MainMenu.tsx` (texto e marcação visual) e `MenuShell.tsx` (cabeçalho e posição de Voltar). Criado `menuVisual.css`, com seletores restritos ao menu. O CSS anterior, os formulários, o loading/preload, multiplayer e a cena 3D permanecem intactos.

Validação: build de produção, ESLint, capturas em 1440×900 e larguras 390/768, hover/foco, todas as telas internas, validação e preservação de nome, ausência de overflow horizontal e ausência de Canvas/requests de Three/Rapier. Comparação SHA-256: dos 102 arquivos de código existentes, apenas os dois componentes visuais citados mudaram. Foram feitas duas passagens visuais; a segunda reduziu a sobra vertical e equilibrou logo/painel.

Captura final: `artifacts/menu-visual-desktop-final.png`. Teste reproduzível: `node artifacts/menu-visual-check.mjs` (Vite na porta 5175).
