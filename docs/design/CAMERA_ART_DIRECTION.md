# Direção de arte: Vintage Camera

O Vintage Camera e o Album Poster são projetos diferentes, com referências diferentes. Este documento vale só para o Vintage Camera.

## Referências

| Referência | O que se tirou dela |
|---|---|
| [Porto Rocha](https://www.portorocha.com/) (modo claro) | Coluna fixa de cartões à esquerda (400 px, margem de 8, cartões `#f4f4f4` com raio 10, miniatura de 64 px, título e descrição a 50%). Mídia grande à direita em painéis de raio 8, separados por 8 px. Tudo em 14 px, com a hierarquia vinda do tom e não do tamanho. Data e hora ao vivo no topo da coluna. |
| [Tom of Finland](https://www.portorocha.com/tom-of-finland) | O modo escuro: preto, cartões `#1a1a1a`, texto `#e2e6e3` e a 50%. É a pele da câmera fora do visor (entrada, galeria, editor) e do painel "Na câmera". |
| [United Flags of Fashion](https://www.portorocha.com/united-flags-of-fashion), [uff.cfda.com](https://uff.cfda.com/) | Uma grade rigorosa de objetos pequenos sobre o branco, com muito espaço vazio e rótulos de 11 a 13 px em caixa alta, a 50%. Virou o **Índice**: as dez câmeras × as sete cenas. |

## Tipografia

**PP Pangram Sans** (Pangram Pangram Foundry). É um projeto pessoal e sem fins lucrativos.
- **Light (300):** textos grandes (o nome da câmera na ficha, "Escolha uma câmera.", as frases de abertura dos painéis).
- **Medium (500):** todo o resto, a 14 px, com a segunda linha a 50% de opacidade.
- **Caixa alta, 11 a 12 px:** as cenas e os rótulos do índice.

A família não tem um peso Regular. A alternância é entre Light grande e Medium pequeno.

## Duas camadas

1. **Site** (`site/index.html`).
   - Branco, com uma coluna de câmeras e painéis.
   - Escolher uma câmera preenche os painéis:
     - a cena sob uma divisória com o original;
     - as outras seis cenas, de duas em duas;
     - a ficha técnica.
   - Depois vêm o painel preto da câmera, o índice, o motor e o estado.
2. **Câmera** (`site/camera/`).
   - O visor segue as capturas de `references/camera-ui/`:
     - preto absoluto, grade 3×3 e cruz de foco amarela;
     - cápsulas `#1c1c1e`, disparador branco, seletor Vídeo/Foto e painel de discos.
   - Em volta dele, o modo escuro do Porto Rocha.
   - Os botões são pílulas planas: `rgba(225,229,226,.1)`, e o amarelo só na ação principal.

## Regras

- Nenhum botão decorativo. Um recurso que o aparelho não tem aparece desativado ou é explicado.
- Movimento só onde tem função: a divisória do antes/depois e o crescimento discreto da miniatura no índice.
