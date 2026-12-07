# Limitações conhecidas

O celular já processa a imagem (HDR, redução de ruído, nitidez, tom local) antes de o app recebê-la. Além disso, ele não tem a óptica, o filme, o sensor nem a revelação de nenhuma das dez câmeras. **Nenhum perfil é "idêntico" à câmera original.** A meta é uma emulação tecnicamente rastreável, e este arquivo separa o que é comprovado do que é aproximação.

## Comprovado (vem de fonte, ver fichas)

| Câmera | O que o app reproduz a partir de fatos |
|---|---|
| Todas | Proporção do formato (1:1, 3:2, 4:3) |
| Brownie, Instamatic, FunSaver | Exposição fixa: tempo e abertura da câmera contra o EV real da cena |
| SX-70 | Filme ISO 160 numa câmera calibrada para ISO 100, e a compensação de 1/3 para "darken" recomendada pela Polaroid |
| Instamatic | Obturador 1/90 s, que vira 1/40 s com flashcube; 4 disparos por cubo |
| LC-A | Zonas de foco 0,8 / 1,5 / 3 m / ∞ |
| Contax T2 | Alcance do flash, recalculado para o ISO escolhido |
| SD1000 | Resolução 3072×2304, faixa de ISO, ordem do ruído por ISO, cor levemente quente, nitidez macia de fábrica |
| F30 | Resolução 2848×2136, ISO até 3200, efeito aquarela da redução de ruído em ISO alto, realce de borda, vermelhos e azuis fortes |
| CCD-TR55 | 4:3, entrelaçado, resolução horizontal baixa de luma (240–280 linhas) e croma bem mais baixo que a luma |

## Aproximações (`basis: approximation` ou `tuned` nos JSONs)

- **Curvas de tom, saturação e dominantes de cor de todos os filmes.** Não existe medição própria. Os valores foram escolhidos a olho a partir das descrições publicadas e ficam pendentes de A/B.
- **Vinheta, bordas macias, aberração cromática e distorção.** Nenhuma lente foi medida. A vinheta da LC-A tem forma retangular e borda dura, porque as fontes falam em "heavy vignetting", mas o perfil exato não foi medido.
- **Grão.** É sintético, gerado com semente e dependente da luminância. Não vem de scans digitalizados. O tamanho é relativo ao negativo (6×6 da Brownie bem mais fino que 35 mm e 126) e quase todo de luminância; a parte colorida é 18% dele. A v1 do motor espalhava o grão por ~3 px e ele parecia aquarela; corrigido e coberto por teste.
- **Ruído de CCD.** É uma curva por ISO na ordem que as reviews descrevem, sem medição em carta.
- **Flash.** O app dispara o flash (ou a lanterna) **real** do celular, sem flash falso aplicado depois. Por cima, o motor aplica só a cobertura do flash de época (centro mais iluminado que os cantos; mais estreita no flashcube e na lâmpada). A queda de luz com a distância não é simulada, porque a foto não traz a distância de cada pixel. A SX-70 aceitava o Flashbar como acessório; o perfil ainda não o inclui.
- **Subexposição de negativo.** Além da latitude, a cópia fica turva (sombras levantadas, contraste baixo, véu esverdeado), como uma copiadora de laboratório tentando salvar um negativo fino. A intensidade é tuned.
- **Tempos longos.** LC-A, Contax e μ-II chegam a 1/4–1/8 s em pouca luz, e a SX-70 a vários segundos. O tremido de mão é simulado pela regra prática de 1/(distância focal equivalente): nesse tempo, o rastro tem o tamanho do círculo de confusão de 0,03 mm do quadro de 35 mm, e ele cresce linearmente com o tempo até 5% do lado maior. O crescimento linear e o teto são `tuned`. O rastro é reto (um tremido real costuma ser curvo), a foto do celular é tomada como nítida, e o flash congela o assunto, por isso não há tremido com flash. O movimento do assunto não é simulado.
- **Fotos sem EXIF.** As amostras de teste (fotos em domínio público, fora do repositório) não têm EXIF de celular: o EV de cada cena é informado à mão em `tool/render_samples.dart`.
- **SX-70.** A revelação real leva minutos; o app comprime em 12 s e avisa isso. A química não é simulada, só a aparência dela ao longo do tempo.
- **Video8.** O padrão regional do CCD-TR55 (NTSC ou PAL) não foi confirmado, e o app usa NTSC. O áudio é o do celular, sem o processamento AFM mono. O vídeo gravado fica sem o processamento aplicado ao arquivo (ver ADR 001); os quadros extraídos recebem o pipeline completo.
- **JPEG.** É reencodado com a qualidade indicada, mas as tabelas de quantização do DIGIC III e da F30 não são conhecidas.

## O que o hardware ou o plugin não permite

- **RAW/DNG:** o plugin `camera` não expõe RAW, então a captura parte do JPEG do aparelho.
- **Captura simultânea frontal + traseira:** não existe no plugin, e o app oferece só a captura sequencial.
- **Lentes 0,5× e 2×:** o app usa zoom digital quando o aparelho não tem a lente física, e a tela indica isso ("digital").
- **Night mode, Live e Styles do painel de referência:**
  - **Styles** escolhe a câmera histórica.
  - **Night mode** troca o modo de exposição por um tempo maior, só onde o aparelho permite.
  - **Live** fica desativado e identificado como indisponível; ele não é simulado.

## Validação

**Ainda não feito:**

- Fotografar as cenas de teste e comparar A/B com amostras legítimas de cada câmera, com histograma e ΔE2000 na carta de cor.
  - Cenas: carta de cor, cinza neutro, tons de pele, tecido, vegetação, céu, luzes pontuais e detalhe fino.
  - Luz: dia, sombra aberta, golden hour, interno, pouca luz, contraluz e flash direto.
- Esse passo precisa de aparelho físico e das câmeras ou scans originais. Até lá, todo valor `tuned` continua `tuned`.

**O que existe hoje:**

- Testes unitários dos parâmetros (`test/profiles_test.dart`).
- Testes do motor sobre uma cena sintética de teste (`test/engine_test.dart`). Eles conferem que cada perfil produz um resultado diferente dos outros e que as regras de exposição respondem ao EV da cena.
