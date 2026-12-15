# Instalação e configuração do Fatia MCP

[Voltar ao README](../README.md#set-up-with-your-agent) · [Guia técnico de fatiamento](./SLICING.md)

O Fatia prepara arquivos no seu computador. Não há IP, número de série ou código de acesso de impressora para configurar. Preserve os outros servidores MCP que você já usa.

## Escolha a instalação pelo seu aplicativo

| Aplicativo | Instalação |
|---|---|
| Claude Desktop | Pacote `fatia-mcp.mcpb` ou código-fonte |
| Claude Code, Codex, Cursor e outros clientes stdio | Código-fonte e configuração do comando Node |
| Google Antigravity e Gemini CLI | Servidor local stdio |

O pacote MCPB é uma extensão para aplicativos compatíveis, como Claude Desktop. Ele não é um instalador para o Claude Code CLI ou para o Codex.

### Pré-requisitos

- Instale [Node.js 24 LTS](https://nodejs.org/en/download), que inclui o npm. Use Git para a instalação por código-fonte. Confira com `node --version`, `npm --version` e `git --version`.
- Instale o [Bambu Studio](https://bambulab.com/en/download/studio), abra o assistente inicial e habilite o modelo e o bico da sua impressora para fatiar e revisar os resultados. Use a árvore de perfis dessa mesma instalação, incluindo o perfil exato da sua impressora e do bico.
- Confirme o modelo real, o diâmetro/material/vazão do bico e o tipo de mesa. Não adivinhe esses dados.

### Código-fonte

```bash
git clone https://github.com/anthonydaros/fatia-mcp.git
cd fatia-mcp
npm ci
npm run build
```

Configure o cliente para executar:

```bash
node /caminho/completo/fatia-mcp/dist/index.js --stdio
```

Substitua o caminho pelo local real da instalação. Se o aplicativo não encontrar o Node, informe também o caminho completo do executável. Não instale o pacote público `bambu-printer-mcp`: ele pertence a outra implementação.

### Claude Desktop: pacote MCPB

Baixe `fatia-mcp.mcpb` das [versões publicadas](https://github.com/anthonydaros/fatia-mcp/releases), abra o arquivo no Claude Desktop e siga o assistente. Ele solicita o modelo da impressora e as opções de fatiamento. Para desenvolvimento, instalações que permitam podem usar **Settings → Extensions → Advanced Settings → Extension Developer → Install Unpacked**, selecionando a pasta com `manifest.json` após compilar.

Para gerar um pacote local:

```bash
npm ci
npm run package:mcpb
```

O pacote é preparado em uma pasta temporária isolada, com dependências de produção, fontes e licenças. Credenciais/modelos privados ficam de fora; as dependências de desenvolvimento não são apagadas.

## Configuração do cliente MCP

Este exemplo JSON funciona em clientes que usam `mcpServers`, como Claude Desktop e Claude Code. O modelo `p1s` é apenas um exemplo: substitua pelo seu modelo real.

```json
{
  "mcpServers": {
    "fatia": {
      "command": "node",
      "args": ["/caminho/completo/fatia-mcp/dist/index.js", "--stdio"],
      "env": {
        "BAMBU_MODEL": "p1s",
        "SLICER_TYPE": "bambustudio",
        "SLICER_PATH": "/Applications/BambuStudio.app/Contents/MacOS/BambuStudio"
      }
    }
  }
}
```

| Cliente | Onde configurar |
|---|---|
| Claude Desktop no macOS | `~/Library/Application Support/Claude/claude_desktop_config.json` |
| Claude Desktop no Windows | `%APPDATA%\Claude\claude_desktop_config.json` |
| Claude Code por projeto | `.mcp.json` na pasta do projeto |
| Claude Code por usuário | `~/.claude.json`; [referência oficial](https://code.claude.com/docs/en/mcp) |
| Cursor | Configurações MCP nas preferências do aplicativo |
| Codex CLI/aplicativo | `~/.codex/config.toml`, em TOML; [referência oficial](https://developers.openai.com/codex/mcp/) |

**Reinicie o cliente depois de registrar ou editar a configuração.** Um servidor conectado em um teste separado não comprova que as ferramentas já estão disponíveis no chat que estava aberto.

### Codex

Adicione esta entrada a `~/.codex/config.toml` usando os caminhos reais. Para descobrir o executável do Node, rode `command -v node`. O exemplo usa X2D com bico de 0,4 mm e PEI texturizada.

```toml
[mcp_servers.fatia]
command = "/caminho/do/node"
args = ["/caminho/do/fatia-mcp/dist/index.js", "--stdio"]

[mcp_servers.fatia.env]
BAMBU_MODEL = "x2d"
NOZZLE_DIAMETER = "0.4"
BED_TYPE = "textured_plate"
```

Abra uma nova sessão e confira o servidor com `codex mcp list`.

### Google Antigravity e Gemini CLI

Use o Fatia no mesmo computador onde estão os modelos, o Bambu Studio e, no macOS, o FORMA Desktop. Depois de compilar, registre o MCP local. Os comandos abaixo usam a X2D como exemplo. Nos dois, substitua os caminhos e confirme o perfil da sua impressora.

```bash
agy mcp add --env BAMBU_MODEL=x2d --env NOZZLE_DIAMETER=0.4 \
  --env BED_TYPE=textured_plate fatia /caminho/do/node \
  /caminho/do/fatia-mcp/dist/index.js --stdio
```

Para uma instalação do Gemini CLI com suporte a servidores locais, use:

```bash
gemini mcp add --scope user -e BAMBU_MODEL=x2d -e NOZZLE_DIAMETER=0.4 \
  -e BED_TYPE=textured_plate fatia /caminho/do/node \
  /caminho/do/fatia-mcp/dist/index.js
```

Verifique com `agy mcp list` ou `gemini mcp list` e abra uma nova sessão. Peça ao assistente “Use o Fatia MCP para consultar o perfil da estrela de Natal em PLA Velvet marrom na X2D”. Se quiser preservar resultados futuros de impressões, adicione `FATIA_HISTORY_DB` com um caminho absoluto para um SQLite privado. No macOS, o pedido de modelagem usa `forma_model` e o FORMA local. Esses comandos registram o Fatia no cliente local. [Antigravity MCP](https://antigravity.google/docs/mcp/) · [Gemini CLI MCP](https://geminicli.com/docs/tools/mcp-server/)

## Verificar sem fatiar

Após compilar ou instalar, execute:

```bash
node /caminho/completo/fatia-mcp/dist/index.js --check
```

Se o comando local `fatia-mcp` estiver no PATH, também pode usar `fatia-mcp --check`. O diagnóstico verifica Node, inicialização MCP, lista de ferramentas e informações locais do Studio. Não fatia, abre GUI, imprime nem reconhece uma versão do Studio por você.

Compare as ferramentas anunciadas com a [referência do README](../README.md). O resultado do servidor é a fonte para saber quais ferramentas sua versão realmente oferece. Se acabou de registrar o MCP, reinicie o cliente antes de tentar usá-las nativamente.

## Variáveis de ambiente

Você pode informar estas variáveis na configuração do cliente ou em um `.env` na pasta de execução do servidor. Em geral, basta configurar modelo, bico, mesa e caminho do Studio. Caminhos com espaços devem ser passados como argumentos separados na configuração MCP, não como comandos de shell.

### Exemplo mínimo para macOS

```env
BAMBU_MODEL=p1s
NOZZLE_DIAMETER=0.4
BED_TYPE=textured_plate
SLICER_TYPE=bambustudio
SLICER_PATH=/Applications/BambuStudio.app/Contents/MacOS/BambuStudio
MCP_TRANSPORT=stdio
```

### Referência completa

| Variável | Padrão | Para que serve |
|---|---|---|
| `BAMBU_MODEL` |  | **Obrigatório para fatiar.** Modelo exato: `p1s`, `p1p`, `p2s`, `x1c`, `x1e`, `a1`, `a1mini`, `h2d`, `h2dpro`, `h2s`, `h2c`, `x2d`. Alias: `BAMBU_PRINTER_MODEL`. Se faltar, o cliente pode perguntar. Não substitua H2D Pro/H2C/X2D por H2D. Um arquivo preparado para outra máquina pode causar danos ao imprimir. |
| `BED_TYPE` | `textured_plate` | Tipo de mesa: `textured_plate`, `cool_plate`, `engineering_plate`, `hot_plate`, `supertack_plate` (veja a ressalva abaixo). |
| `NOZZLE_DIAMETER` | `0.4` | Diâmetro do bico em milímetros; seleciona o perfil exato de modelo/bico. |
| `BAMBU_NOZZLE_TYPE` | bico original do perfil | Material do bico instalado: `stainless_steel`, `hardened_steel`, `tungsten_carbide` ou `brass`. Informe se trocou o bico original. |
| `BAMBU_NOZZLE_VOLUME_TYPE` | `standard` | Vazão do bico instalado: `standard` ou `high_flow`. Use High Flow somente se instalado e suportado pelo perfil. |
| `BAMBU_CONFIRMATION_TIMEOUT_MS` | `600000` | Espera pelas respostas sobre impressora e configurações, de 1000 a 3600000 ms. Ao expirar, nada é fatiado. |
| `SLICER_TYPE` | `bambustudio` | Slicer escolhido: `bambustudio`, `prusaslicer`, `cura` ou `slic3r`. O fluxo principal usa Bambu Studio. |
| `SLICER_PATH` | padrão do sistema | Caminho completo do executável. `BAMBU_STUDIO_PATH` define o padrão apenas do Bambu Studio. |
| `SLICER_PROFILE` |  | Arquivo de configurações do processo; `BAMBU_SLICER_PROFILE` tem prioridade. Não substitui o perfil obrigatório da máquina. |
| `MCP_ALLOW_EXECUTABLE_ARG` | desativado | Permite substituição de executáveis por chamada. Prefira os caminhos fixos da configuração do servidor. |
| `BAMBU_TEMPLATE_DIR` | `~/Sync/bambu/templates` | Pasta dos modelos de configuração salvos. |
| `BAMBU_TEMPLATE_3MF_PATH` |  | Arquivo 3MF usado como modelo padrão de fatiamento. |
| `TEMP_DIR` | pasta temporária privada | Arquivos de trabalho. A pasta criada automaticamente é removida no encerramento; caminhos relativos partem da pasta de execução do servidor. |
| `FATIA_OUTPUT_DIR` | `~/.fatia-mcp/outputs` | Resultados persistentes. Não são removidos no encerramento; `prepare_print_project.output_dir` substitui o destino para uma chamada. |
| `MCP_TRANSPORT` | `stdio` | Transporte: `stdio` ou `streamable-http`. |
| `FATIA_HISTORY_DB` | desativado | Caminho absoluto do banco SQLite privado de histórico de impressão. Disponível via `stdio`. |
| `MCP_HTTP_HOST` | `127.0.0.1` | Endereço local de escuta HTTP. |
| `MCP_HTTP_PORT` | `3000` | Porta HTTP. |
| `MCP_HTTP_PATH` | `/mcp` | Caminho do endpoint HTTP. |
| `MCP_HTTP_STATEFUL` | `true` | Ativa sessões HTTP independentes por cliente. |
| `MCP_HTTP_JSON_RESPONSE` | `true` | Habilita respostas HTTP em JSON. |
| `MCP_HTTP_ALLOWED_ORIGINS` |  | Origens de navegador permitidas, separadas por vírgula. |
| `BAMBU_CLI_FLATTEN` | automático | Opção legada. Dependências `inherits` e `include` dos perfis BBL são sempre resolvidas quando existem; esta opção não desativa a validação obrigatória. Arquivos independentes sem dependências são aceitos. |
| `BAMBU_PROFILES_ROOT` | derivado de `SLICER_PATH` | Caminho para `Resources/profiles` da instalação selecionada, contendo `BBL`. Essa árvore é a fonte exclusiva dos perfis incluídos no aplicativo. |
| `SLICER_STATE_FILE` | `~/.bambu-printer-mcp/slicers.json` | Arquivo JSON com versões do Studio/perfis aprovadas por você através de `slicer_info` com `acknowledge: true`. A pasta é criada na primeira gravação. O diagnóstico não reconhece versões por você. |

O identificador CLI de `supertack_plate` ainda não está validado. Use a GUI do Bambu Studio para fatiar projetos SuperTack até haver suporte confirmado.

Os resultados ficam em `~/.fatia-mcp/outputs`; arquivos temporários são separados. Consulte o [guia de fatiamento](./SLICING.md) para perfis, mapeamento de filamentos e limitações.

### Histórico de impressão local

No MCP Fatia do workspace, use um caminho como `/Users/seu-usuario/.fatia-mcp/history/history.sqlite` em `FATIA_HISTORY_DB`. O Fatia cria o banco ao gravar ou consultar pela primeira vez. Em macOS e Linux, o diretório deve pertencer ao usuário e o arquivo deve ser privado (`0600`). Após editar a configuração, abra uma sessão nova do cliente para carregar o MCP atualizado.

Com o histórico ativo, `prepare_print_project` consulta o banco antes de fatiar. Informe o produto exato do filamento, a região da peça e a meta de tempo em `history_context` quando esses dados forem conhecidos. O limite considera o projeto inteiro por padrão. Use `time_limit_scope: "plate"` para limitar só a mesa solicitada. Para uma entrega medida com material declarado, o relatório devolve o ID da tentativa. Se preparar pela interface do Studio, `record_print_attempt` registra a estimativa conferida. `record_print_feedback` acrescenta o resultado físico e `approve_print_profile` registra a autorização expressa para reutilizar os ajustes comprovados no escopo aprovado. Se o valor veio apenas das configurações salvas do 3MF, inclua os valores confirmados na fatia ou no teste físico em `verified_settings` do feedback.

O retorno de `find_print_history` inclui o registro de origem e revisões compatíveis para revisão e novo fatiamento no Bambu Studio. Para reaproveitar ajustes, o material do bico precisa ser conhecido. Em impressoras com dois bicos, confirme também o papel principal ou auxiliar. Experiências de outros produtos ou com evidência parcial continuam disponíveis como referência. Os arquivos dos modelos e as fotos originais ficam no Mac. É possível registrar o nome de uma foto e a observação visual na tentativa ou no feedback.

Para copiar o banco com segurança, use a função `backup` do módulo `node:sqlite` do Node 24 para criar um snapshot em diretório privado. A instalação local usa um único arquivo SQLite portátil e faz a abertura e o fatiamento no Bambu Studio deste Mac.

## HTTP opcional

O padrão recomendado para aplicativos locais é `stdio`. Para HTTP, configure `MCP_TRANSPORT=streamable-http`; os padrões são host `127.0.0.1`, porta `3000`, endpoint `/mcp` e sessões independentes por cliente.

Host e Origin são validados. O navegador precisa usar a origem do endpoint ou uma origem explicitamente incluída em `MCP_HTTP_ALLOWED_ORIGINS`; clientes nativos sem Origin são aceitos. O modo sem estado cria um transporte por requisição. Esse transporte local não oferece autenticação para hospedagem pública.

## FORMA Desktop no macOS

### Instalação

1. Veja em **Sobre Este Mac** se o computador usa Apple Silicon ou Intel. Baixe o DMG correspondente nas [versões oficiais do FORMA](https://github.com/3d3dcanada/forma-desktop/releases/tag/v2.9.1). Na versão 2.9.1, `aarch64.dmg` é para Apple Silicon e `x64.dmg` é para Intel.
2. Abra o DMG, arraste `FORMA.app` para **Aplicativos** e abra-o pelo Finder uma vez. O Fatia procura exatamente `/Applications/FORMA.app`. O aplicativo inclui o ambiente Python e o Manifold usados pelo Fatia.
3. Instale o Fatia e registre o servidor no cliente conforme as seções anteriores. Use o mesmo Mac para o servidor, os modelos e o FORMA. No Gemini CLI, use o registro local acima. Os caminhos dos arquivos pertencem ao Mac em que o servidor roda.
4. Com o FORMA aberto, verifique o serviço local. A resposta esperada inclui `ok: true`, `service: "forma-cad"` e `contractVersion: "0.9.0"`. Em chamadas normais o Fatia abre o aplicativo se necessário.

```bash
curl --fail --silent --show-error http://127.0.0.1:4193/forma/health
```

Se a conexão falhar, confira se o aplicativo terminou de abrir e se está em `/Applications`. Se o contrato divergir, confira a versão do FORMA. Para verificar o lado do MCP, use também `--check` e execute o primeiro exemplo no cliente.

### Primeiro modelo paramétrico

No cliente, peça “Use `forma_model` para criar um bloco de 30 × 20 × 5 mm e salve em um novo STL na minha pasta Downloads”. Uma chamada equivalente usa estes argumentos. Substitua o caminho por um caminho absoluto cujo diretório já exista.

```json
{
  "features": [
    { "type": "box", "params": { "size": [30, 20, 5] }, "mode": "add" }
  ],
  "output_path": "/Users/seu-usuario/Downloads/bloco-30x20x5.stl"
}
```

O retorno informa o arquivo, os limites geométricos em milímetros e a contagem de triângulos. Confira as dimensões no app. Para compor uma peça, encadeie primitivas em `features` na ordem do modelo. Use `add` para acrescentar, `cut` para subtrair, `intersect` para manter a interseção e `transform.pos` para o deslocamento em milímetros.

### Editar um STL existente

- Passe `stl_sources` com os caminhos absolutos de até oito STLs fechados e indique um novo `output_path`. O Fatia mantém as coordenadas de entrada ao unir as peças.
- O caminho CAD aceita malhas de até 600 triângulos. Para unir vários STLs, editar malhas maiores ou usar `mesh_edit`, o Fatia usa o Manifold incluído no FORMA. `target_edge_mm` subdivide arestas longas e `simplify_tolerance_mm` limita a simplificação. O resultado é um STL para abrir como malha.
- Abra o STL no Bambu Studio, confira a orientação, a escala e o encaixe e faça o fatiamento com a impressora e o bico reais. Se a chamada CAD expirar durante uma edição, confira no FORMA o projeto indicado no erro antes de repetir. Para outro resultado, use um novo nome de saída.

<a id="optional-code-mode"></a>

## Execução de código opcional

Se o seu assistente já oferece execução de código ou mecanismo equivalente, use esse recurso para compor chamadas quando útil. Uma integração adicional é opcional, nunca um pré-requisito para usar o Fatia. Consulte a documentação atual do cliente escolhido antes de instalar outra integração. [Referência da abordagem](https://www.anthropic.com/engineering/code-execution-with-mcp).
