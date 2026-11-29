# Packs remotos

O catálogo versionado fica em `data/packs/manifesto.json`. Os arquivos não entram no git: o mantenedor aponta um link público de download (no Google Drive, o link direto do arquivo) e preenche o tamanho e o sha256. Este repositório não inventa links nem tamanhos.

O único pack commitado é `exemplo-sprites`, com `exemplo: true` e os campos de download vazios. Ele aparece na lista e não pode ser instalado.

## Esquema (versão 1)

```json
{
  "versao": 1,
  "packs": [
    {
      "id": "sprites-heroi",
      "nome": "Herói",
      "tipo": "sprites",
      "exemplo": false,
      "licenca": "cc0",
      "credito": "",
      "url": "",
      "tamanho": null,
      "sha256": "",
      "nota": ""
    }
  ]
}
```

| Campo     | Regra                                                          |
| --------- | -------------------------------------------------------------- |
| `id`      | minúsculas, números e hífen, até 64 caracteres                 |
| `nome`    | texto curto                                                    |
| `tipo`    | `sprites`, `sons`, `musica`, `3d`, `efeitos` ou `ceus`         |
| `exemplo` | `true` documenta o esquema e bloqueia a instalação             |
| `licenca` | `cc0`, `cc-by` ou `indefinida`                                 |
| `credito` | obrigatório quando a licença é `cc-by`; entra em `CREDITOS.md` |
| `url`     | `https` público de download. Vazio até o mantenedor publicar   |
| `tamanho` | bytes do zip, ou `null` se ainda não foi medido                |
| `sha256`  | hash hex do zip, 64 caracteres, ou vazio                       |
| `nota`    | observação livre                                               |

## Cor da licença

- Verde, `cc0`: pode instalar. O crédito não é obrigatório e mesmo assim fica registrado em `CREDITOS.md`.
- Amarela, `cc-by`: pode instalar só se `credito` estiver preenchido. O texto entra em `CREDITOS.md` na raiz do projeto.
- Vermelha, `indefinida` ou qualquer outro valor: não instala.

## Ferramentas

`packs_list` lista e filtra por `tipo` e `busca`. Não baixa.

`install_pack` só abre um pedido pendente. A resposta mostra a pasta de destino, o tamanho do manifesto, a licença e o caminho de `CREDITOS.md`. A IA não aprova e não baixa.

A pessoa aprova ou recusa na aba Packs do estúdio (`/estudio`). Aprovar baixa o zip, confere o tamanho e o sha256, extrai e grava `CREDITOS.md`. Recusar não baixa.

A extração aceita store e deflate, recusa caminho absoluto, `..`, link simbólico, zip criptografado e zip64. O zip fica em até 64 MB, o conteúdo extraído em até 256 MB, a razão descompactado/compactado em até 100 e o arquivo em até 2000 entradas.

No deploy público a instalação fica desligada, no mesmo passo em que a execução de código fica desligada.
