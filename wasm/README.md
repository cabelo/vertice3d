# Vértice 3D

Autor: Alessandro de Oliveira Faria (A.K.A. CABELO) - cabelo@opensuse.org

Jogo de blocos em um poço de 5 × 5 × 10 células. A base começa vazia.
Complete as 25 posições de uma camada para removê-la. A cada cinco camadas,
a velocidade de descida aumenta.

## Jogar

Abra **build/Vertice-3D.html** diretamente no navegador. O HTML inclui o módulo WebAssembly,
o carregador, as fontes e o efeito sonoro. Não requer internet, instalação ou servidor.

Para a edição com arquivos separados, execute a partir da raiz do projeto e acesse
[http://127.0.0.1:8080/](http://127.0.0.1:8080/).

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory build/site
```

Na hospedagem, publique todos os arquivos de **build/site** no mesmo diretório.
Configure o tipo MIME de **engine.wasm** como `application/wasm`. Se o servidor definir uma
política CSP, permita WebAssembly e os scripts e estilos usados pela página.

## Compilar no Linux

A compilação usa C++17, Emscripten, GNU Make e Python 3. Com o SDK do Emscripten
já instalado, ative o ambiente na sua sessão de terminal. Ajuste o caminho do SDK se necessário.

```sh
source "$HOME/emsdk/emsdk_env.sh"
em++ --version
make clean
make
make test
```

Usei Emscripten 4.0.20, Node.js 24 e GCC para validar o projeto. O alvo **test**
requer também um compilador C++17 nativo e Node.js. Os recursos necessários
para construir o jogo estão em **assets**. Não é necessário instalar pacotes npm para jogar,
compilar ou rodar a bateria básica de testes.

## Controles

| Entrada | Ação |
| --- | --- |
| ← ↓ → ↑ | Deslocar a peça |
| A / Q | Eixo X, sentido horário / anti-horário |
| S / W | Eixo Y, sentido horário / anti-horário |
| D / E | Eixo Z, sentido horário / anti-horário |
| Espaço / Shift | Soltar a peça / acelerar a descida |
| Home / End | Girar a câmera 45° para cima / baixo |
| Delete / Page Down | Girar a câmera 45° para a esquerda / direita |
| Arrastar um dedo na tela ou usar o botão esquerdo do mouse | Girar a câmera livremente |
| Botão Centralizar | Restaurar a câmera, inclusive por toque |
| O / P ou arrastar com o botão direito | Inclinar a câmera |
| Roda do mouse | Zoom |
| Clique na roda / clique duplo esquerdo | Vista de cima / restaurar câmera |
| G / Esc | Alternar raio X / pausar e continuar |
| H / F / M | Ajuda / tela cheia / som |

No celular, arraste um dedo sobre o tabuleiro ou o fundo. Os botões continuam
disponíveis para mover e girar as peças. Um segundo dedo pode acionar um botão
sem alterar o movimento da câmera. A ajuda continua aceitando rolagem vertical.
Abra a edição atualizada no navegador do aparelho. Na tela inicial em modo
retrato aparece “Arraste um dedo no tabuleiro para girar a câmera”.

O navegador entrega os gestos à interface por eventos nativos de toque ou de
ponteiro. Ao receber os dois tipos para o mesmo gesto, o jogo acompanha apenas
o identificador do toque até que ele termine ou seja cancelado. A perda da
captura do ponteiro não interrompe esse toque. O deslocamento em pixels CSS
chega à mesma função de câmera em C++ que o arrasto do mouse.

O teste `node tests/touch.cjs` usa o WASM das edições empacotadas, compara os
ângulos e a posição interpolada da câmera e verifica se a peça permaneceu no
lugar. Ele inclui gestos com as duas famílias de eventos e com uma só delas.

## Implementação

- **game.hpp** contém a simulação em C++, os 13 formatos de peça, colisões, pontuação, interpolação e câmera.
- **renderer.hpp** gera as malhas, calcula a projeção em perspectiva e usa desenho instanciado e teste de profundidade.
- **shaders.hpp** contém os shaders GLSL ES 3.00 para blocos, grade, moldura, iluminação, transparências e efeitos.
- **main.cpp** cria os contextos WebGL 2.0 e exporta as funções de C++ para o navegador.
- **web/ui.js** liga os eventos do navegador ao módulo, atualiza a interface, toca o efeito sonoro e mantém o recorde local.
- **web/sky.js** desenha o céu estrelado em um canvas separado quando a resolução muda.
- **web/compat.js** desenha a cena em Canvas 2D quando o navegador não consegue iniciar WebGL 2.0. A simulação permanece no mesmo binário WASM.
- **bundle.py** gera o HTML autônomo e a edição para hospedagem. **assets/OFL.txt** contém a licença da fonte Space Grotesk.

No fim de **Como jogar** (H), confira o renderizador ativo. Em modo de compatibilidade,
verifique a disponibilidade de WebGL 2.0 e da aceleração gráfica no navegador.
O jogo atualiza o desenho quando a câmera, a animação ou a partida mudam.
Para avaliar desempenho, compare os tempos de quadro durante a rotação da câmera com
o mesmo tamanho de janela, nível de zoom e quantidade de peças.

## Testes opcionais de renderização

**tests/render.cpp** testa os shaders em dez cenas com EGL e GLES 3. Em Linux
com bibliotecas e cabeçalhos de desenvolvimento do Mesa instalados, use

```sh
g++ -std=c++17 -O2 -DEGL_NO_X11 tests/render.cpp -lGLESv2 -lEGL -o build/render
EGL_PLATFORM=surfaceless ./build/render
```

**tests/angle.cjs** executa o binário compilado em Node.js com uma interface WebGL 2
baseada em ANGLE. Durante o arrasto, o teste compara pixel a pixel o quadro
gerado pelo toque e pelo mouse e verifica se houve mudança em relação à posição
inicial. Esse teste opcional usa o pacote node-gles-webgl2. Pode requerer
as ferramentas nativas do node-gyp. O adaptador no teste normaliza os identificadores
de objetos e as sobrecargas de buffers do binding.

```sh
npm install --no-save --prefix build/angle node-gles-webgl2@0.5.2
NODE_PATH="$PWD/build/angle/node_modules" node tests/angle.cjs
```
