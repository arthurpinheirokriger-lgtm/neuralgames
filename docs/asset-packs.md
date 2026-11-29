# Packs de assets locais

Os arquivos (o SSD de cerca de 146 GB) ficam em `/Volumes/NeuralGroup/Assets` no Mac e não entram no git. Este repositório só tem o indexador, as ferramentas e testes com fixtures minúsculas.

## Indexar

No Mac, com o SSD montado:

```bash
npm run assets:index -- --root /Volumes/NeuralGroup/Assets
```

Sem `--root`, a raiz é `NEURALGAMES_ASSETS_ROOT`. O catálogo sai em `~/.neuralgames/assets-catalog.json`, a menos que `--out` ou `NEURALGAMES_ASSETS_CATALOG` digam outro arquivo. Não aponte a saída para dentro do repositório.

A segunda execução reusa a pasta cujo horário não mudou e não relê o tamanho de cada arquivo. `--completo` ignora esse cache. Arquivos `.ok` e `.feito` (marcadores do downloader) e nomes que começam com ponto são ignorados.

Cada pasta que contém arquivos de asset vira um pack: `id`, nome, categoria (`2d`, `3d`, `audio`, `musica`, `textura`, `hdri`), tags, efeito, fonte, licença, `credito_obrigatorio`, `revisar_ip`, quantidade, tamanho, extensões e caminho relativo.

Licenças desta árvore:

- Kenney, Poly Haven, ambientCG (`2D/Texturas_PBR`), OpenGameArt, Smithsonian e Objaverse CC0: CC0.
- NASA e Musopen: domínio público. O logo da NASA não pode sugerir apoio ou endosso.
- Incompetech: CC-BY 4.0. Crédito: `"Nome" Kevin MacLeod (incompetech.com) — Licensed under Creative Commons: By Attribution 4.0`.
- Objaverse CC-BY: CC-BY 4.0, com `revisar_ip` (pode copiar marcas ou personagens). Crédito: `"Nome" por Autor (link) — CC-BY 4.0`, a partir de `_CREDITOS.csv`.

Pasta sem fonte conhecida fica com licença `desconhecida` e `revisar_ip`.

## Pedir e instalar

As ferramentas do MCP, no mesmo Bearer `NEURALGAMES_MCP_TOKEN` e nas mesmas checagens de Host e Origin, são `assets_list_packs`, `assets_search`, `assets_request_install` e `assets_install`.

`assets_request_install` só cria um pedido pendente e devolve a licença, o crédito e o pedido de autorização. `assets_install` copia (ou cria um link) em `assets/<pack>/` do projeto somente se você já aprovou. A IA não tem ferramenta para aprovar.

Você aprova ou nega de dois jeitos:

- a tela `http://127.0.0.1:8080/assets-pedidos` (o POST exige `Sec-Fetch-Site: same-origin`, como a credencial da mesa; o token MCP sozinho não decide)
- o comando `npm run assets:pedidos -- aprovar <id>` ou `negar <id>`, que grava o arquivo local de pedidos e não passa pelo HTTP

A instalação exige `NEURALGAMES_ASSETS_ROOT`. Sem essa variável o catálogo não é aceito.

O destino não pode conter `..`, não pode ser a raiz do disco e não pode cair dentro do SSD. Se `NEURALGAMES_PROJETO` estiver definida, a cópia só acontece dentro dela. Pack acima de `NEURALGAMES_ASSETS_MAX_BYTES` (padrão 256 MB) gera aviso e só instala se você aprovar mesmo assim. Em CC-BY, o projeto ganha `CREDITOS.md`. Se já existir `CREDITS.md` no mesmo lugar, o texto é copiado para `CREDITOS.md` sem repetir um id e sem seguir link simbólico. O `CREDITS.md` do projeto permanece. O SSD não é modificado.

Packs hospedados fora da máquina (link público no manifesto do repositório) estão em `docs/packs-remotos.md`. Esse fluxo não lê o SSD.
