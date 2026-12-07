# Direção de arte específica: Vintage Camera

Complementa [`SHARED_ART_DIRECTION.md`](SHARED_ART_DIRECTION.md).

## Duas camadas

1. **Editorial** (`site/index.html`).
   - Atmosfera Belinatti (`#151718`), grid de 12 colunas, Alegreya em dois tons.
   - Coleção com as fichas técnicas, galeria comparativa, o motor e o estado do projeto.
   - A ação principal, "Abrir a câmera", fica na navegação, no herói e no fim da página.
2. **Funcional** (`site/camera/`).
   - A câmera, seguindo as capturas de `references/camera-ui/`.

## A câmera

- **Visor:**
  - fundo preto absoluto;
  - grade 3×3 em linhas brancas finas;
  - cruz de foco amarela no centro e alvo amarelo onde se toca.
- **Topo:**
  - cápsula do formato à esquerda (por exemplo `36×24 mm`, `SX-70 integral`, `Video8`);
  - cápsula com cena, flash, timer e mais ajustes à direita.
- **Base** (no celular):
  - zoom em discos (1×, 2, 3, com o rótulo "digital" quando não for óptico);
  - carrossel de câmeras em cápsulas;
  - disparador branco com anel (vermelho em vídeo);
  - miniatura da galeria, seletor Vídeo/Foto em cápsula e troca de câmera.
- **Painel de ajustes:** discos redondos de 66 px com legenda, e o detalhe de cada ajuste abaixo.
- **Cores:**
  - cápsulas `#1c1c1e`;
  - ativo `#ffd60a`;
  - gravação `#ff3b30`.
- **Desktop:** a lista de câmeras à esquerda (nome completo e década), o visor no centro e um trilho vertical de controles à direita.
- **Galeria, visualizador e editor:** voltam à atmosfera editorial (`#151718`, painéis de vidro), porque mostram resultados e não fotografam.

## Regras

- Nenhum botão decorativo. Um controle que o aparelho não oferece aparece desativado ou explica, numa mensagem, por que não está disponível.
- A SX-70 mostra a revelação animada. A Handycam é Video8, com banda estreita de luma e croma, e nunca VHS.
