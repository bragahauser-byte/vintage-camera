# Direção de arte: Vintage Camera

O Vintage Camera e o Album Poster são projetos diferentes, com referências diferentes. Este documento vale só para o Vintage Camera.

> **Substituído em 08/12/2026 pelo design system claro:** ver `docs/design-system.md`. Cores, tipo e Liquid Glass abaixo descrevem a versão escura anterior e ficam como histórico.

## O site é a câmera

Decisão de 08/12/2026: não há página de apresentação. O endereço abre direto na entrada da câmera ("Dez câmeras no seu visor"), com três ações: **Abrir a câmera**, **Revelar uma foto existente** e **Galeria**. Tudo em modo escuro.

## Cor e tipo

- Preto absoluto, e um amarelo (`#ffd60a`) para o que está ligado e para a ação principal.
- Texto com as cores de rótulo do modo escuro da Apple:
  - primário `#fff`;
  - secundário `rgba(235,235,245,.6)`;
  - terciário `rgba(235,235,245,.3)`;
  - separador `rgba(84,84,88,.65)`.
- **PP Pangram Sans** (Pangram Pangram Foundry), projeto pessoal e sem fins lucrativos:
  - Semibold nos títulos;
  - Medium no resto.

## Liquid Glass

Os valores vêm do kit iOS 26 no arquivo do Mindflow: Button - Liquid Glass e Tab Bar, modo escuro.

| Camada do kit | Valor | Na web |
|---|---|---|
| Fill + Shadow | opacidade 67%, sombra `0 8 40 rgba(0,0,0,.12)` | a mesma sombra |
| ↳ | `rgba(204,204,204,.5)` color-burn | `backdrop-filter`: blur, saturação e contraste maiores, um pouco mais escuro |
| ↳ | branco 6% sobre preto 60% | os mesmos gradientes, × 0,67 |
| Glass Effect | `rgba(0,0,0,.2)` screen e a luz na borda | duas bordas internas de 0,5 px, mais claras no alto à esquerda |
| Rótulos | `#f5f5f5` | `#f5f5f5` |

- Vidro em todo botão que flutua: entrada, cabeçalhos (Voltar, Outra foto, Importar), ações do visualizador, cápsulas do visor, Vídeo/Foto, miniatura e troca de câmera.
- A ação principal (Abrir a câmera, Revelar) é vidro tingido de amarelo.
- O cartão do editor é um vidro maior, com a lista das câmeras (nome e década).

## Visor

Segue as capturas de `references/camera-ui/`:
- preto, grade 3×3 e cruz de foco amarela;
- disparador branco e painel de discos.

As cápsulas agora são de vidro.

## Regras

- Nenhum botão decorativo. Um recurso que o aparelho não tem aparece desativado ou é explicado.
- Movimento só onde tem função.
