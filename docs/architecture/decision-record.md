# ADR 001: stack do Vintage Camera

Status: aceito, 07/12/2026.

## Contexto

O repositório começou vazio. O app precisa de:

- preview da câmera em tempo real com processamento na GPU;
- foto e vídeo de verdade;
- zoom, foco e exposição por toque;
- flash, câmera frontal e traseira;
- um motor de imagem com dez perfis diferentes;
- uma galeria local.

O briefing veta usar uma página web ou um PWA no lugar de um app nativo de câmera.

O desenvolvimento acontece num PC com Windows. Daqui dá para compilar e testar Android, com emulador e aparelho físico. iOS só compila num Mac com Xcode.

## Decisão

**Flutter (Dart), com o plugin oficial `camera`.**

| Necessidade | Como fica |
|---|---|
| Captura nativa | `camera`: CameraX no Android, AVFoundation no iOS. Cobre preview, foto, vídeo, zoom, ponto de foco, ponto de exposição, compensação de exposição, flash e troca de lente. |
| Preview com o perfil ao vivo | shader de fragmento próprio (`shaders/profile.frag`) aplicado ao preview com `ImageFilter.shader`, que roda na GPU no Impeller. |
| Processamento final da foto | pipeline em Dart puro (`lib/engine/`), num isolate, na resolução cheia. É a mesma matemática do shader, mas completa: grão com semente, ruído por ISO, redução de ruído, JPEG e moldura. Por ser Dart puro, dá para testar sem aparelho. |
| Exposição que reage à cena | o EV da cena vem do EXIF da captura do celular (ISO, tempo e abertura). As câmeras de exposição fixa (Brownie, Instamatic, FunSaver) erram para mais ou para menos conforme a luz real, como a câmera original erraria. |
| Galeria | o original e o processado ficam na pasta do app, com um JSON de metadados ao lado. Nada é apagado durante o desenvolvimento. |
| Interface | widgets Flutter feitos do zero sobre as cinco referências. Os ícones são SVG próprios, desenhados com `CustomPainter`. |

## Alternativas consideradas

- **Nativo puro** (Kotlin com CameraX e Swift com AVFoundation): o melhor acesso a RAW e multicâmera, mas são duas bases de código e não dá para validar o iOS neste PC.
- **React Native com VisionCamera:** tem frame processors bons, mas o pipeline de imagem em JS/worklets é mais difícil de testar sem aparelho.
- **PWA:** vetado pelo briefing.

## Consequências e limites

- O plugin `camera` não entrega RAW/DNG nem captura simultânea frontal + traseira. Fica registrado em `docs/camera-research/known-limitations.md`, junto com o caminho futuro (canal nativo com Camera2 `RAW_SENSOR` / `AVCapturePhotoOutput` RAW e `AVCaptureMultiCamSession`).
- O processamento de vídeo do modo Handycam (Video8) aplica o pipeline aos quadros extraídos e ao preview. Gravar o arquivo de vídeo já processado exige codificação nativa (MediaCodec / AVAssetWriter) e está pendente.
- O motor em Dart é mais lento que a GPU. A foto final leva alguns segundos num aparelho médio. A interface mostra um estado de "revelando", e o original já está salvo antes do processamento começar.
