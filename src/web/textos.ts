import type { CopiaConferencia } from "../mcp/conferencia.ts";
import type { CopiaOrigem } from "../mcp/origem.ts";
import type { CopiaMarcas } from "../mcp/marcas.ts";
import type { CopiaPlay } from "../mcp/playtest.ts";
import { ESTUDIO, PAGINAS, type Estudio, type Paginas } from "./textos-estudio.ts";

export type Lingua = "pt" | "en";
export type Pagina = "inicio" | "jogos" | "conectar" | "lista";

export type Passo = { titulo: string; texto: string };

export type Textos = {
  selo: string;
  h1: string;
  sub: string;
  como: string;
  passos: Passo[];
  controle: string;
  itens: string[];
  cta: string;
  nota: string;
  baixar: string;
  rodape: string;
  nav: { inicio: string; jogos: string; conectar: string; lista: string; pular: string };
  neurals: string;
  disponivel: string;
  emBreve: string;
  verBiblioteca: string;
  jogosTitulo: string;
  jogosApoio: string;
  biblioteca: string;
  jogar: string;
  pausar: string;
  jogarNavegador: string;
  exemplo: string;
  previa: string;
  conectarIas: string;
  conectarLinha: string;
  email: string;
  emailErro: string;
  emailOk: string;
  emailFechada: string;
  emailLimite: string;
  emailFalha: string;
  sair: string;
  lgpd: string;
  temaClaro: string;
  temaEscuro: string;
  conectarIntro: string;
  endereco: string;
  preReq: string;
  escolha: string;
  notaHonesta: string;
  passosIa: string[];
  sons: {
    aba: string;
    titulo: string;
    intro: string;
    ouvir: string;
    escolher: string;
    fechar: string;
    confirmar: string;
    generico: string;
    sem: string;
    escolhido: string;
    atual: string;
    atualGenerico: string;
    vazio: string;
    erro: string;
    ausente: string;
    publico: string;
    padrao: string;
    teclas: string;
    idioma: string;
    credito: string;
    creditoFalha: string;
    verde: string;
    amarela: string;
    eventos: Record<"pulo" | "passo" | "moeda" | "vitoria" | "derrota", string>;
  };
  ajuste: {
    titulo: string;
    intro: string;
    grupos: Record<"personagem" | "inimigos" | "fase", string>;
    campos: Record<"alturaPulo" | "gravidade" | "velocidade" | "velocidadeInimigo" | "danoToque" | "vidas" | "tempoFase", string>;
    frases: Record<"alturaPulo" | "gravidade" | "velocidade" | "velocidadeInimigo" | "danoToque" | "vidas" | "tempoFase", string>;
    menos: string;
    mais: string;
    salvar: string;
    voltar: string;
    desfazer: string;
    atalho: string;
    nenhum: string;
    contagemUm: string;
    contagem: string;
    desdeUm: string;
    desde: string;
    voltouUm: string;
    voltou: string;
    e: string;
    teclas: string;
    idioma: string;
    semLimite: string;
    normal: string;
    normalMais: string;
    normalMenos: string;
    lenta: string;
    media: string;
    rapida: string;
    coracao: string;
    coracoes: string;
    semDano: string;
    blocos: string;
    porSegundo: string;
    segundos: string;
    inimigoValor: string;
    arco: string;
    danoNota: string;
    notaLado: string;
  };
  origem: CopiaOrigem;
  conferencia: CopiaConferencia;
  play: CopiaPlay;
  marcas: CopiaMarcas;
  estudio: Estudio;
  paginas: Paginas;
};

export const TEXTOS: Record<Lingua, Textos> = {
  pt: {
    selo: "Em construção · lista de espera",
    h1: "Um estúdio onde as IAs trabalham juntas.",
    sub: "No NeuralEngine, várias IAs dividem o mesmo projeto e usam ferramentas prontas. Você acompanha e aprova cada passo.",
    como: "Como vai funcionar",
    passos: [
      {
        titulo: "Escolha as IAs.",
        texto: "Use os modelos locais do LocalNeuron ou conecte as IAs que você já usa, com a sua própria conta.",
      },
      {
        titulo: "Ligue pacotes de ferramentas.",
        texto: "O primeiro é o NeuralGames, para criar jogos 2D e 3D. Depois vêm pacotes de assets, som e site.",
      },
      {
        titulo: "Deixe os chats conversarem.",
        texto: "Um chat coordena e divide o trabalho, e os outros executam.",
      },
      {
        titulo: "Crie bots.",
        texto: "Cada bot tem uma IA, as ferramentas que você der a ele, instruções e horários.",
      },
    ],
    controle: "Você no controle",
    itens: [
      "Ação que grava, apaga, publica ou gasta pede a sua confirmação.",
      "Cada bot só usa as ferramentas que recebeu.",
      "Cada chamada de ferramenta fica registrada.",
      "No modo local, roda no seu computador, sem conta e sem mandar isso para a nuvem.",
    ],
    cta: "Entre na lista de espera",
    nota: "o NeuralGames é a primeira parte do NeuralEngine",
    baixar: "Baixar · em breve",
    rodape: "NeuralEngine é um projeto do LocalNeuron. Todos os direitos reservados.",
    nav: {
      inicio: "Início",
      jogos: "NeuralGames",
      conectar: "Conectar",
      lista: "Lista de espera",
      pular: "Pular para o conteúdo",
    },
    neurals: "Neurals",
    disponivel: "Disponível",
    emBreve: "em breve",
    verBiblioteca: "Ver biblioteca",
    jogosTitulo: "NeuralGames",
    jogosApoio: "O primeiro é o NeuralGames, para criar jogos 2D e 3D.",
    biblioteca: "Biblioteca de jogos",
    jogar: "Jogar",
    pausar: "Pausar",
    jogarNavegador: "Jogar no navegador",
    exemplo: "Exemplo",
    previa: "prévia no navegador",
    conectarIas: "Conectar as IAs",
    conectarLinha: "Conectar as IAs: ChatGPT, Claude ou Grok no motor que roda no seu PC.",
    email: "E-mail",
    emailErro: "Informe um e-mail válido.",
    emailOk: "E-mail anotado.",
    emailFechada: "A lista ainda não está aberta.",
    emailLimite: "Muitos pedidos agora. Tente de novo mais tarde.",
    emailFalha: "Não foi possível anotar o e-mail.",
    sair: "Sair da lista",
    lgpd: "O e-mail fica na tabela neuralgames_waitlist, no Supabase, sem leitura pública. Para sair, marque sair da lista e envie o mesmo e-mail. O pedido fica em neuralgames_waitlist_saida, e quem administra o projeto apaga a linha.",
    temaClaro: "Claro",
    temaEscuro: "Escuro",
    conectarIntro:
      "O motor roda no seu computador. No mesmo computador, o endereço MCP local é http://127.0.0.1:8080/api/mcp.",
    endereco: "http://127.0.0.1:8080/api/mcp",
    preReq: "O motor precisa estar rodando no seu computador.",
    escolha: "Escolha a IA",
    notaHonesta:
      "No mesmo computador, o endereço local serve clientes como Claude Desktop, Cursor, Claude Code, Codex e Grok CLI. O ChatGPT no modo desenvolvedor, o Claude.ai e o Grok na web não enxergam o localhost. O endereço remoto com OAuth ainda não está no ar.",
    passosIa: ["Rode o motor no seu PC.", "Copie o endereço MCP local.", "No app da IA, adicione esse servidor MCP."],
    sons: {
      aba: "Sons",
      titulo: "Sons",
      intro: "Escolha o som de cada evento. Nada toca sozinho.",
      ouvir: "Ouvir",
      escolher: "Escolher",
      fechar: "Fechar",
      confirmar: "Usar este som",
      generico: "Som genérico",
      sem: "Sem som",
      escolhido: "Escolhido",
      atual: "Som atual",
      atualGenerico: "genérico",
      vazio: "Nenhum som instalado com licença verde ou amarela.",
      erro: "Não foi possível ler os sons instalados.",
      ausente: "Este arquivo de som não está no disco.",
      publico: "Neste endereço a instalação fica desligada. Os eventos seguem com o som genérico.",
      padrao: "Usar o som genérico",
      teclas: "Setas escolhem, espaço ouve, Enter confirma, Esc fecha.",
      idioma: "Idioma",
      credito: "O crédito foi anotado.",
      creditoFalha: "Não foi possível anotar o crédito. A escolha não mudou.",
      verde: "CC0",
      amarela: "Crédito obrigatório",
      eventos: {
        pulo: "Pulo",
        passo: "Passo",
        moeda: "Moeda",
        vitoria: "Vitória",
        derrota: "Derrota",
      },
    },
    ajuste: {
      titulo: "Ajuste fino",
      intro: "Mexa e sinta na hora. Sem pedido à IA, sem espera.",
      grupos: { personagem: "Personagem", inimigos: "Inimigos", fase: "Fase" },
      campos: {
        alturaPulo: "Altura do pulo",
        gravidade: "Gravidade",
        velocidade: "Velocidade",
        velocidadeInimigo: "Velocidade",
        danoToque: "Dano por toque",
        vidas: "Vidas",
        tempoFase: "Tempo da fase",
      },
      frases: {
        alturaPulo: "Altura do pulo",
        gravidade: "Gravidade",
        velocidade: "Velocidade",
        velocidadeInimigo: "Velocidade dos inimigos",
        danoToque: "Dano por toque",
        vidas: "Vidas",
        tempoFase: "Tempo da fase",
      },
      menos: "Diminuir",
      mais: "Aumentar",
      salvar: "Salvar como padrão",
      voltar: "Voltar ao que a IA fez",
      desfazer: "Desfazer",
      atalho: "Ctrl+Z",
      nenhum: "Nenhum ajuste a salvar",
      contagemUm: "1 ajuste não salvo",
      contagem: "{n} ajustes não salvos",
      desdeUm: "{lista} mudou desde o que a IA fez.",
      desde: "{lista} mudaram desde o que a IA fez.",
      voltouUm: "{lista} voltou ao que a IA fez e ainda não foi salvo.",
      voltou: "{lista} voltaram ao que a IA fez e ainda não foram salvos.",
      e: "e",
      teclas: "Tab muda de controle. Setas ajustam. Shift aumenta o passo. R volta ao valor da IA.",
      idioma: "Idioma",
      semLimite: "sem limite",
      normal: "normal",
      normalMais: "normal +{n}%",
      normalMenos: "normal −{n}%",
      lenta: "lenta",
      media: "média",
      rapida: "rápida",
      coracao: "{n} coração",
      coracoes: "{n} corações",
      semDano: "sem dano",
      blocos: "{n} blocos",
      porSegundo: "{n} blocos/s",
      segundos: "{n} s",
      inimigoValor: "{qual} → {n}/s",
      arco: "altura do pulo: {n} blocos",
      danoNota: "No jogo visto de lado, encostar no inimigo ainda encerra a fase.",
      notaLado: "Altura e gravidade valem no jogo de lado.",
    },
    origem: {
      aba: "Origem",
      titulo: "Origem de cada arquivo do jogo",
      intro:
        "O NeuralGames anota de onde veio cada arte, som, música e texto. Só organiza o que aconteceu no projeto: não diz se o jogo cumpre a regra de nenhuma loja.",
      filtros: {
        todos: "Todos",
        voce: "Feito por você",
        pack: "Pack",
        ia: "Gerado por IA",
        desconhecida: "Origem desconhecida",
      },
      etiquetas: {
        voce: "Feito por você",
        pack: "Pack",
        ia: "Gerado por IA",
        desconhecida: "Origem desconhecida",
      },
      colunas: { arquivo: "Arquivo", tipo: "Tipo", origem: "Origem", detalhe: "Detalhe" },
      tipos: { arte: "Arte", som: "Som", musica: "Música", texto: "Texto", fonte: "Fonte", codigo: "Código" },
      tipo: "Tipo",
      tipoTodos: "Todos",
      ias: {
        imagem: "IA de imagem conectada",
        chat: "Chat · IA conectada",
        conectada: "IA conectada",
      },
      detalhePack: "Pack «{pack}» · {licenca}",
      detalheIa: "{ia} · {modelo} · {data}",
      detalheIaSemModelo: "{ia} · {data}",
      detalheVoce: "Importado por você · {data}",
      detalheDesconhecida: "Sem registro de origem",
      mostrando: "Mostrando {n} de {total}",
      vazio: "Nenhum arquivo com esse filtro.",
      nota: "Arquivo sem registro aparece como origem desconhecida e não vira «feito por você» sozinho.",
      teclas: "Setas percorrem a tabela.",
      importar: "Importar arquivo",
      importarNota: "Só o nome entra no documento. O arquivo não é enviado.",
      fichaTitulo: "Ficha de uso de IA",
      fichaIntro: "Texto curto para colar quando uma loja ou portal pedir.",
      fichaCabeca: "{titulo} — uso de IA (gerado em {data})",
      fichaSemTitulo: "Jogo sem título",
      fichaParteIa: "{n} de {total} gerados por IA",
      fichaPartePack: "{n} vieram de packs",
      fichaPartePackUm: "{n} veio de pack",
      fichaParteVoce: "{n} feitos pela pessoa",
      fichaParteVoceUm: "{n} feito pela pessoa",
      soVoce: {
        arte: "feita pela pessoa",
        som: "feito pela pessoa",
        musica: "feita pela pessoa",
        texto: "feito pela pessoa",
        fonte: "feita pela pessoa",
        codigo: "feito pela pessoa",
      },
      soIa: {
        arte: "gerada por IA",
        som: "gerado por IA",
        musica: "gerada por IA",
        texto: "gerado por IA",
        fonte: "gerada por IA",
        codigo: "gerado por IA",
      },
      soPack: {
        arte: "veio de pack",
        som: "veio de pack",
        musica: "veio de pack",
        texto: "veio de pack",
        fonte: "veio de pack",
        codigo: "veio de pack",
      },
      fichaTipo: "{tipo}: {texto}.",
      fichaDesconhecidaUm: "1 arquivo sem registro de origem.",
      fichaDesconhecida: "{n} arquivos sem registro de origem.",
      fichaPacksOmitidosUm: "1 arquivo de pack passou do teto e não entrou na ficha.",
      fichaPacksOmitidos: "{n} arquivos de pack passaram do teto e não entraram na ficha.",
      fichaCreditos: "Licenças dos packs: ver CREDITOS.md.",
      fichaVazia: "Nenhum arquivo anotado neste projeto.",
      copiar: "Copiar a ficha",
      copiado: "Ficha copiada.",
      copiarFalha: "Não foi possível copiar a ficha.",
      salvar: "Salvar como USO-DE-IA.md",
      salvo: "USO-DE-IA.md baixado neste computador. Nada foi enviado.",
      avisoTitulo: "Ajuda a responder, não garante aprovação.",
      avisoEnvio: "O app não envia nada para loja ou portal. Revise o texto antes de usar.",
      avisoDesconhecidaUm: "O arquivo «desconhecido» entra na ficha como desconhecido — nunca como «feito por você».",
      avisoDesconhecida: "Os {n} «desconhecidos» entram na ficha como desconhecidos — nunca como «feito por você».",
      avisoDesconhecidaZero: "Arquivo sem registro entra na ficha como desconhecido — nunca como «feito por você».",
      idioma: "Idioma",
    },
    conferencia: {
      aba: "Publicar",
      titulo: "Antes de publicar",
      intro:
        "O app lê só o código deste jogo, no documento que já está aberto. Nada é enviado. Não estimamos valores em dinheiro: o preço depende de cada IA.",
      idioma: "Idioma",
      teclas: "Setas percorrem as conferências. Enter abre a selecionada.",
      pista: "Ícone e texto em cada estado. Não depende só da cor.",
      lista: "Conferências",
      estados: { bloqueia: "bloqueia", aviso: "aviso", limpo: "limpo" },
      chave: "Chave de IA no código",
      chamada: "IA paga chamada durante o jogo",
      chaveUm: "1 encontrada",
      chaveVarios: "{n} encontradas",
      chamadaUm: "1 lugar",
      chamadaVarios: "{n} lugares",
      chaveTitulo: "Uma chave de IA ficou no código",
      chaveTexto:
        "Quem receber o jogo pode copiar essa chave e usar a sua conta. Publicar na web fica bloqueado até a chave sair. Guardar neste computador continua liberado.",
      chamadaTitulo: "Este jogo chama uma IA paga enquanto as pessoas jogam",
      chamadaTexto:
        "Isso pode gerar conta de IA enquanto as pessoas jogam. O app não estima valores em dinheiro.",
      limpoTitulo: "Nada encontrado",
      limpoTexto: "Nenhuma chave de IA no código e nenhuma chamada de IA paga durante o jogo.",
      chaveLimpo: "Nenhuma chave de IA no código.",
      chamadaLimpo: "Nenhuma chamada de IA paga durante o jogo.",
      linha: "linha {n}",
      mascaraNota: "O começo é o tipo da chave. No resto, só os 2 últimos caracteres.",
      mostrar: "Mostrar no código",
      statusBloqueiaUm: "Publicação bloqueada: 1 chave de IA no código.",
      statusBloqueia: "Publicação bloqueada: {n} chaves de IA no código.",
      statusAvisoUm: "1 chamada de IA paga durante o jogo. Isso pode gerar conta de IA enquanto as pessoas jogam.",
      statusAviso: "{n} chamadas de IA paga durante o jogo. Isso pode gerar conta de IA enquanto as pessoas jogam.",
      statusLimpo: "Conferência limpa. Nenhuma chave de IA no código e nenhuma chamada de IA paga.",
    },
    play: {
      idioma: "Idioma",
      estadoRodando: "Rodando o teste…",
      estadoPassou: "Passou · vitória",
      estadoFalhou: "Falhou · {resultado}",
      estadoProposta: "Falhou · conserto proposto",
      estadoErro: "Não deu para testar",
      nomes: {
        vitoria: "vitória",
        derrota: "derrota",
        sem_fim: "sem fim",
        sem_jogador: "sem jogador",
        travado: "travado",
      },
      vazioTitulo: "Nenhum teste ainda",
      vazioTexto:
        "Peça à IA para «provar o jogo», ou toque em Provar o jogo. O teste joga sozinho por 6 s, sem desenhar, e mostra aqui se deu para chegar à meta.",
      rodandoTexto: "O motor joga sozinho até a meta, uma derrota ou o fim dos {s} s.",
      rodandoTextoIa: "A IA chamou play_test. O motor joga sozinho até a meta, uma derrota ou o fim dos {s} s.",
      resVitoria: "O personagem chegou à meta",
      resCai: "O personagem caiu antes de chegar à meta",
      resInimigo: "O personagem foi pego antes da meta",
      resDerrota: "O jogo terminou em derrota (regra {regra})",
      resSemFim: "O tempo do teste acabou sem vitória nem derrota",
      resTravado: "O personagem ficou parado e quase não andou",
      resSemJogador: "O jogo não tem personagem para testar",
      corpo: "Em {t} s de teste, ele andou, {pulo} e {fim}. Tocou: {tocou}.",
      corpoTravado: "Em {t} s de teste, ele {pulo} e {fim}.",
      puloZero: "não pulou",
      puloUm: "pulou 1 vez",
      pulo: "pulou {n} vezes",
      fimCaiu: "caiu",
      fimMeta: "chegou à meta",
      fimPego: "foi pego",
      fimParado: "quase não saiu do lugar",
      fimTempo: "o tempo acabou",
      fimDerrota: "a partida acabou",
      fatosResultado: "Resultado",
      fatosQuando: "Quando",
      fatosQuem: "Quem",
      fatosTocou: "Tocou",
      tocouNada: "nada",
      detalhe: "Detalhe técnico",
      copiarLinha: "Copiar linha",
      copiado: "Linha copiada.",
      consertar: "Copiar pedido de conserto",
      consertarAviso: "Este botão só copia um pedido. Nada muda no jogo. Cole o texto na sua IA para ela propor um conserto.",
      verDeNovo: "Ver de novo",
      copiarIA: "Copiar para a IA",
      provarDeNovo: "Provar de novo",
      provar: "Provar o jogo",
      propostaRotulo: "Proposta da IA · espera o seu ok",
      propostaResumo: "São {n} mudanças em {p} peças.",
      propostaResumo11: "É 1 mudança em 1 peça.",
      propostaResumo1p: "É 1 mudança em {p} peças.",
      propostaResumoN1: "São {n} mudanças em 1 peça.",
      propostaResumoFim: " No palco, o tracejado mostra como fica até você confirmar.",
      passoTeste: "Testa o conserto numa cópia",
      passoDecide: "Se der certo, você decide se entra no jogo",
      nadaMuda: "Nada muda no jogo sem você.",
      tracejado: "O chão ou a peça nova fica tracejada até você confirmar.",
      tabelaPeca: "Peça · campo",
      tabelaAntes: "Antes",
      tabelaDepois: "Depois",
      novo: "novo",
      testar: "Testar o conserto",
      recusar: "Recusar",
      outraIdeia: "Copiar pedido de conserto",
      porNoJogo: "Pôr no jogo",
      atalhosProposta: "Esc recusa · nada foi mudado ainda",
      marcador: "Falhou aqui · {t} s",
      marcadorCaiu: "Caiu aqui · {t} s",
      pedidoCopiado: "Pedido copiado. Cole na sua IA para ela propor um conserto.",
      verConserto: "Ver o conserto",
      salvar: "Salvar projeto",
      desfazerConserto: "Desfazer conserto",
      liveFalhou: "Teste falhou: {titulo}, em {t} segundos.",
      livePassou: "Teste passou: o personagem chegou à meta em {t} segundos.",
      liveProposta: "A IA propôs {n} mudanças. Revise e teste o conserto, ou recuse. Nada foi gravado.",
      livePropostaUm: "A IA propôs 1 mudança. Revise e teste o conserto, ou recuse. Nada foi gravado.",
      liveRodando: "Rodando o teste.",
      liveErro: "Não deu para testar. {mensagem}",
      liveCopiaPassou: "O conserto passou na cópia, em {t} segundos. O jogo ainda não mudou.",
      liveCopiaFalhou: "O conserto ainda falhou na cópia, em {t} segundos. O jogo não mudou.",
      liveVazio: "Nenhum teste ainda.",
      copiaNota: "Isso foi numa cópia. O jogo ainda não mudou.",
      causaRotulo: "Provável causa",
      caminho: "Caminho do teste",
      onde: "Onde falhou",
      colisoes: "Colisões",
      linha: "Teste do jogo · play_test · {s} s",
      quadroAnterior: "Quadro anterior",
      quadroProximo: "Quadro seguinte",
      tocar: "Tocar",
      pausar: "Pausar",
      parou: "{t} s · de {total} s · parou",
      segue: "{t} s · de {total} s",
      atalhosTrilho: "Espaço toca ou pausa. Setas andam um quadro. Shift e setas andam 1 s. Home e End vão às pontas. F vai até a falha.",
      historicoUm: "Histórico desta prova: 1 teste · {resultado} em {t} s",
      historico: "Histórico desta prova: {n} testes · último {resultado} em {t} s",
      semProposta: "{linha}\nProponha um conserto com play_test, no campo proposta, sem aplicar.",
      pedidoOutra: "Recusado. Proponha outro conserto com play_test, no campo proposta, sem aplicar.",
      so3d: "No 3D, o caminho fica de fora neste passe. O resultado está neste cartão.",
      camadas: "Camadas",
    },
    marcas: {
      marcar: "Marcar",
      marcarAria: "Marcar na prévia e pausar",
      pausado: "❚❚ Pausado · quadro {quadro} · {tempo}",
      alfinete: "Alfinete (A)",
      apagar: "Apagar (Del)",
      semArrastar: "Marcar sem arrastar",
      atalhos: "Atalhos de uma letra",
      lista: "Marcas ({n})",
      mandar: "Mandar {n} marcas à IA",
      mandarUm: "Mandar 1 marca à IA",
      aprovar: "Aprovar",
      refazer: "Refazer a prova",
      anuncio: "Alfinete {n} de {total}, {peca}: {frase}",
      quadro: "quadro {n}",
      frase: "Frase",
      escolher: "Peça sob a marca",
      nenhumaPeca: "Nenhuma peça",
      soltar: "Soltar o alfinete na peça",
      vazio: "Nenhuma marca ainda.",
      enviando: "Enviando as marcas…",
      passou: "A prova passou. O jogo não mudou.",
      falhouProva: "A prova falhou. O jogo não mudou.",
      pedidoCabeca: "Marcas na prévia. Um pedido só. Não grave.",
      pedidoLinha: "{n}. {id} · {peca} · {x}, {y}: {frase}",
      pedidoFim:
        'Responda só com JSON: {"causa":"","proposta":[{"marca":"id","name":"entidade.atualizar","arguments":{}}]}. Uma chamada por alfinete, na mesma ordem. Nada é gravado.',
    },
    estudio: ESTUDIO.pt,
    paginas: PAGINAS.pt,
  },
  en: {
    selo: "In progress · waitlist",
    h1: "A studio where AIs work together.",
    sub: "In NeuralEngine, several AIs share one project and use ready-made tools. You follow along and approve each step.",
    como: "How it will work",
    passos: [
      {
        titulo: "Pick your AIs.",
        texto: "Use LocalNeuron's local models or connect the AIs you already use, with your own account.",
      },
      {
        titulo: "Turn on tool packs.",
        texto: "The first is NeuralGames, for building 2D and 3D games. Packs for assets, sound and sites come next.",
      },
      {
        titulo: "Let the chats talk.",
        texto: "One chat coordinates and splits the work, the others carry it out.",
      },
      {
        titulo: "Build bots.",
        texto: "Each bot gets an AI, the tools you give it, instructions and a schedule.",
      },
    ],
    controle: "You stay in control",
    itens: [
      "Anything that saves, deletes, publishes or spends asks for your confirmation.",
      "Each bot only uses the tools it was given.",
      "Every tool call is logged.",
      "In local mode it runs on your computer, with no account and without sending this to the cloud.",
    ],
    cta: "Join the waitlist",
    nota: "NeuralGames is the first part of NeuralEngine",
    baixar: "Download · coming soon",
    rodape: "NeuralEngine is a LocalNeuron project. All rights reserved.",
    nav: {
      inicio: "Home",
      jogos: "NeuralGames",
      conectar: "Connect",
      lista: "Waitlist",
      pular: "Skip to content",
    },
    neurals: "Neurals",
    disponivel: "Available",
    emBreve: "coming soon",
    verBiblioteca: "See library",
    jogosTitulo: "NeuralGames",
    jogosApoio: "The first is NeuralGames, for building 2D and 3D games.",
    biblioteca: "Game library",
    jogar: "Play",
    pausar: "Pause",
    jogarNavegador: "Play in the browser",
    exemplo: "Example",
    previa: "in-browser preview",
    conectarIas: "Connect your AIs",
    conectarLinha: "Connect your AIs: ChatGPT, Claude or Grok to the engine running on your PC.",
    email: "Email",
    emailErro: "Enter a valid email.",
    emailOk: "Email noted.",
    emailFechada: "The waitlist is not open yet.",
    emailLimite: "Too many requests right now. Try again later.",
    emailFalha: "The email could not be saved.",
    sair: "Leave the list",
    lgpd: "The email stays in the neuralgames_waitlist table on Supabase, with no public read. To leave, check leave the list and send the same email. The request stays in neuralgames_waitlist_saida, and the person who runs the project deletes the row.",
    temaClaro: "Light",
    temaEscuro: "Dark",
    conectarIntro: "The engine runs on your computer. On that same computer, the local MCP address is http://127.0.0.1:8080/api/mcp.",
    endereco: "http://127.0.0.1:8080/api/mcp",
    preReq: "The engine has to be running on your computer.",
    escolha: "Pick an AI",
    notaHonesta:
      "On the same computer, the local address serves clients such as Claude Desktop, Cursor, Claude Code, Codex and Grok CLI. ChatGPT in developer mode, Claude.ai and Grok on the web cannot see localhost. The remote address with OAuth is not live yet.",
    passosIa: ["Run the engine on your PC.", "Copy the local MCP address.", "In the AI app, add that MCP server."],
    sons: {
      aba: "Sounds",
      titulo: "Sounds",
      intro: "Pick a sound for each event. Nothing plays on its own.",
      ouvir: "Listen",
      escolher: "Choose",
      fechar: "Close",
      confirmar: "Use this sound",
      generico: "Generic sound",
      sem: "No sound",
      escolhido: "Chosen",
      atual: "Current sound",
      atualGenerico: "generic",
      vazio: "No installed sound with a green or yellow license.",
      erro: "The installed sounds could not be read.",
      ausente: "This sound file is not on disk.",
      publico: "Installation is off at this address. Events keep the generic sound.",
      padrao: "Use the generic sound",
      teclas: "Arrows choose, space listens, Enter confirms, Esc closes.",
      idioma: "Language",
      credito: "The credit was recorded.",
      creditoFalha: "The credit could not be recorded. The choice did not change.",
      verde: "CC0",
      amarela: "Credit required",
      eventos: {
        pulo: "Jump",
        passo: "Footstep",
        moeda: "Coin",
        vitoria: "Victory",
        derrota: "Defeat",
      },
    },
    ajuste: {
      titulo: "Fine tuning",
      intro: "Move a control and feel it at once. No request to the AI, no waiting.",
      grupos: { personagem: "Character", inimigos: "Enemies", fase: "Stage" },
      campos: {
        alturaPulo: "Jump height",
        gravidade: "Gravity",
        velocidade: "Speed",
        velocidadeInimigo: "Speed",
        danoToque: "Touch damage",
        vidas: "Lives",
        tempoFase: "Stage time",
      },
      frases: {
        alturaPulo: "Jump height",
        gravidade: "Gravity",
        velocidade: "Speed",
        velocidadeInimigo: "Enemy speed",
        danoToque: "Touch damage",
        vidas: "Lives",
        tempoFase: "Stage time",
      },
      menos: "Decrease",
      mais: "Increase",
      salvar: "Save as default",
      voltar: "Back to what the AI did",
      desfazer: "Undo",
      atalho: "Ctrl+Z",
      nenhum: "No adjustments to save",
      contagemUm: "1 unsaved adjustment",
      contagem: "{n} unsaved adjustments",
      desdeUm: "{lista} changed from what the AI did.",
      desde: "{lista} changed from what the AI did.",
      voltouUm: "{lista} is back to what the AI did and is not saved yet.",
      voltou: "{lista} are back to what the AI did and are not saved yet.",
      e: "and",
      teclas: "Tab moves between controls. Arrows adjust. Shift takes a larger step. R restores the AI value.",
      idioma: "Language",
      semLimite: "no limit",
      normal: "normal",
      normalMais: "normal +{n}%",
      normalMenos: "normal −{n}%",
      lenta: "slow",
      media: "medium",
      rapida: "fast",
      coracao: "{n} heart",
      coracoes: "{n} hearts",
      semDano: "no damage",
      blocos: "{n} blocks",
      porSegundo: "{n} blocks/s",
      segundos: "{n} s",
      inimigoValor: "{qual} → {n}/s",
      arco: "jump height: {n} blocks",
      danoNota: "In a side view, touching an enemy still ends the stage.",
      notaLado: "Height and gravity apply in the side view.",
    },
    origem: {
      aba: "Origin",
      titulo: "Where each game file came from",
      intro:
        "NeuralGames notes where each piece of art, sound, music and text came from. It only organizes what happened in the project: it does not say whether the game meets any store's rule.",
      filtros: {
        todos: "All",
        voce: "Made by you",
        pack: "Pack",
        ia: "Generated by AI",
        desconhecida: "Unknown origin",
      },
      etiquetas: {
        voce: "Made by you",
        pack: "Pack",
        ia: "Generated by AI",
        desconhecida: "Unknown origin",
      },
      colunas: { arquivo: "File", tipo: "Type", origem: "Origin", detalhe: "Detail" },
      tipos: { arte: "Art", som: "Sound", musica: "Music", texto: "Text", fonte: "Font", codigo: "Code" },
      tipo: "Type",
      tipoTodos: "All",
      ias: {
        imagem: "Connected image AI",
        chat: "Chat · connected AI",
        conectada: "Connected AI",
      },
      detalhePack: "Pack “{pack}” · {licenca}",
      detalheIa: "{ia} · {modelo} · {data}",
      detalheIaSemModelo: "{ia} · {data}",
      detalheVoce: "Imported by you · {data}",
      detalheDesconhecida: "No origin record",
      mostrando: "Showing {n} of {total}",
      vazio: "No files match this filter.",
      nota: "A file with no record shows as unknown origin and never becomes “made by you” on its own.",
      teclas: "Arrow keys move through the table.",
      importar: "Import a file",
      importarNota: "Only the name is stored in the document. The file is not uploaded.",
      fichaTitulo: "AI use sheet",
      fichaIntro: "A short text to paste when a store or portal asks.",
      fichaCabeca: "{titulo} — AI use (generated on {data})",
      fichaSemTitulo: "Untitled game",
      fichaParteIa: "{n} of {total} generated by AI",
      fichaPartePack: "{n} from packs",
      fichaPartePackUm: "{n} from a pack",
      fichaParteVoce: "{n} made by you",
      fichaParteVoceUm: "{n} made by you",
      soVoce: {
        arte: "made by you",
        som: "made by you",
        musica: "made by you",
        texto: "made by you",
        fonte: "made by you",
        codigo: "made by you",
      },
      soIa: {
        arte: "generated by AI",
        som: "generated by AI",
        musica: "generated by AI",
        texto: "generated by AI",
        fonte: "generated by AI",
        codigo: "generated by AI",
      },
      soPack: {
        arte: "came from a pack",
        som: "came from a pack",
        musica: "came from a pack",
        texto: "came from a pack",
        fonte: "came from a pack",
        codigo: "came from a pack",
      },
      fichaTipo: "{tipo}: {texto}.",
      fichaDesconhecidaUm: "1 file with no origin record.",
      fichaDesconhecida: "{n} files with no origin record.",
      fichaPacksOmitidosUm: "1 pack file was over the limit and is not on this sheet.",
      fichaPacksOmitidos: "{n} pack files were over the limit and are not on this sheet.",
      fichaCreditos: "Pack licenses: see CREDITOS.md.",
      fichaVazia: "No files recorded in this project.",
      copiar: "Copy the sheet",
      copiado: "Sheet copied.",
      copiarFalha: "The sheet could not be copied.",
      salvar: "Save as USO-DE-IA.md",
      salvo: "USO-DE-IA.md downloaded on this computer. Nothing was sent.",
      avisoTitulo: "This helps you answer. It does not guarantee approval.",
      avisoEnvio: "The app sends nothing to a store or portal. Review the text before you use it.",
      avisoDesconhecidaUm: "The “unknown” file stays unknown on the sheet — never “made by you”.",
      avisoDesconhecida: "The {n} “unknown” files stay unknown on the sheet — never “made by you”.",
      avisoDesconhecidaZero: "A file with no record stays unknown on the sheet — never “made by you”.",
      idioma: "Language",
    },
    conferencia: {
      aba: "Publish",
      titulo: "Before you publish",
      intro:
        "The app reads only this game's code, in the document that is already open. Nothing is sent. We do not estimate amounts of money: the price depends on each AI.",
      idioma: "Language",
      teclas: "Arrow keys move through the checks. Enter opens the selected one.",
      pista: "Each state has an icon and text. It does not depend on color alone.",
      lista: "Checks",
      estados: { bloqueia: "blocks", aviso: "warning", limpo: "clear" },
      chave: "AI key in the code",
      chamada: "Paid AI called during play",
      chaveUm: "1 found",
      chaveVarios: "{n} found",
      chamadaUm: "1 place",
      chamadaVarios: "{n} places",
      chaveTitulo: "An AI key was left in the code",
      chaveTexto:
        "Whoever receives the game can copy that key and use your account. Publishing to the web stays blocked until the key is gone. Saving on this computer still works.",
      chamadaTitulo: "This game calls a paid AI while people play",
      chamadaTexto: "This can run up AI charges while people play. The app does not estimate amounts of money.",
      limpoTitulo: "Nothing found",
      limpoTexto: "No AI key in the code and no paid AI call during play.",
      chaveLimpo: "No AI key in the code.",
      chamadaLimpo: "No paid AI call during play.",
      linha: "line {n}",
      mascaraNota: "The start is the key type. The rest shows only the last 2 characters.",
      mostrar: "Show in code",
      statusBloqueiaUm: "Publishing blocked: 1 AI key in the code.",
      statusBloqueia: "Publishing blocked: {n} AI keys in the code.",
      statusAvisoUm: "1 paid AI call during play. This can run up AI charges while people play.",
      statusAviso: "{n} paid AI calls during play. This can run up AI charges while people play.",
      statusLimpo: "All clear. No AI key in the code and no paid AI call.",
    },
    play: {
      idioma: "Language",
      estadoRodando: "Running the test…",
      estadoPassou: "Passed · win",
      estadoFalhou: "Failed · {resultado}",
      estadoProposta: "Failed · fix proposed",
      estadoErro: "Couldn't run the test",
      nomes: {
        vitoria: "win",
        derrota: "loss",
        sem_fim: "no ending",
        sem_jogador: "no player",
        travado: "stuck",
      },
      vazioTitulo: "No test yet",
      vazioTexto:
        "Ask the AI to “test the game”, or tap Test the game. The test plays by itself for 6 s, without drawing, and shows here whether it reached the goal.",
      rodandoTexto: "The engine plays by itself until the goal, a loss, or the end of {s} s.",
      rodandoTextoIa: "The AI called play_test. The engine plays by itself until the goal, a loss, or the end of {s} s.",
      resVitoria: "The character reached the goal",
      resCai: "The character fell before reaching the goal",
      resInimigo: "The character got caught before the goal",
      resDerrota: "The game ended in a loss (rule {regra})",
      resSemFim: "The test ran out of time with no win or loss",
      resTravado: "The character got stuck and barely moved",
      resSemJogador: "The game has no player character to test",
      corpo: "After {t} s of testing, it moved, {pulo} and {fim}. Touched: {tocou}.",
      corpoTravado: "In {t} s of testing, it {pulo} and {fim}.",
      puloZero: "did not jump",
      puloUm: "jumped once",
      pulo: "jumped {n} times",
      fimCaiu: "fell",
      fimMeta: "reached the goal",
      fimPego: "got caught",
      fimParado: "barely moved",
      fimTempo: "time ran out",
      fimDerrota: "the run ended",
      fatosResultado: "Result",
      fatosQuando: "When",
      fatosQuem: "Who",
      fatosTocou: "Touched",
      tocouNada: "nothing",
      detalhe: "Technical details",
      copiarLinha: "Copy line",
      copiado: "Line copied.",
      consertar: "Copy fix request",
      consertarAviso: "This button only copies a request. Nothing changes in the game. Paste the text into your AI so it can propose a fix.",
      verDeNovo: "Watch again",
      copiarIA: "Copy for the AI",
      provarDeNovo: "Test again",
      provar: "Test the game",
      propostaRotulo: "AI proposal · waiting for your OK",
      propostaResumo: "{n} changes to {p} pieces.",
      propostaResumo11: "1 change to 1 piece.",
      propostaResumo1p: "1 change to {p} pieces.",
      propostaResumoN1: "{n} changes to 1 piece.",
      propostaResumoFim: " On the stage, the dashed outline shows the result until you confirm.",
      passoTeste: "Tests the fix on a copy",
      passoDecide: "If it works, you decide whether it enters the game",
      nadaMuda: "Nothing changes in the game without you.",
      tracejado: "The new floor or piece stays dashed until you confirm.",
      tabelaPeca: "Piece · field",
      tabelaAntes: "Before",
      tabelaDepois: "After",
      novo: "new",
      testar: "Test the fix",
      recusar: "Decline",
      outraIdeia: "Copy fix request",
      porNoJogo: "Put it in the game",
      atalhosProposta: "Esc declines · nothing has changed yet",
      marcador: "Failed here · {t} s",
      marcadorCaiu: "Fell here · {t} s",
      pedidoCopiado: "Request copied. Paste it into your AI so it can propose a fix.",
      verConserto: "Review the fix",
      salvar: "Save project",
      desfazerConserto: "Undo fix",
      liveFalhou: "Test failed: {titulo}, at {t} seconds.",
      livePassou: "Test passed: the character reached the goal in {t} seconds.",
      liveProposta: "The AI proposed {n} changes. Review and test the fix, or decline. Nothing was saved.",
      livePropostaUm: "The AI proposed 1 change. Review and test the fix, or decline. Nothing was saved.",
      liveRodando: "Running the test.",
      liveErro: "Couldn't run the test. {mensagem}",
      liveCopiaPassou: "The fix passed on a copy, in {t} seconds. The game has not changed.",
      liveCopiaFalhou: "The fix still failed on a copy, at {t} seconds. The game did not change.",
      liveVazio: "No test yet.",
      copiaNota: "That was on a copy. The game has not changed.",
      causaRotulo: "Likely cause",
      caminho: "Test path",
      onde: "Where it failed",
      colisoes: "Collisions",
      linha: "Game test · play_test · {s} s",
      quadroAnterior: "Previous frame",
      quadroProximo: "Next frame",
      tocar: "Play",
      pausar: "Pause",
      parou: "{t} s · of {total} s · stopped",
      segue: "{t} s · of {total} s",
      atalhosTrilho: "Space plays or pauses. Arrows move one frame. Shift and arrows move 1 s. Home and End go to the ends. F jumps to the failure.",
      historicoUm: "History of this test: 1 run · {resultado} at {t} s",
      historico: "History of this test: {n} runs · last {resultado} at {t} s",
      semProposta: "{linha}\nPropose a fix with play_test, in the proposta field, without applying it.",
      pedidoOutra: "Declined. Propose another fix with play_test, in the proposta field, without applying it.",
      so3d: "In 3D, the path is left out of this pass. The result is in this card.",
      camadas: "Layers",
    },
    marcas: {
      marcar: "Mark",
      marcarAria: "Mark on the preview and pause",
      pausado: "❚❚ Paused · frame {quadro} · {tempo}",
      alfinete: "Pin (A)",
      apagar: "Erase (Del)",
      semArrastar: "Mark without dragging",
      atalhos: "Single-letter shortcuts",
      lista: "Marks ({n})",
      mandar: "Send {n} marks to the AI",
      mandarUm: "Send 1 mark to the AI",
      aprovar: "Approve",
      refazer: "Run the test again",
      anuncio: "Pin {n} of {total}, {peca}: {frase}",
      quadro: "frame {n}",
      frase: "Sentence",
      escolher: "Piece under the mark",
      nenhumaPeca: "No piece",
      soltar: "Drop the pin on the piece",
      vazio: "No marks yet.",
      enviando: "Sending the marks…",
      passou: "The test passed. The game did not change.",
      falhouProva: "The test failed. The game did not change.",
      pedidoCabeca: "Marks on the preview. One request only. Do not save.",
      pedidoLinha: "{n}. {id} · {peca} · {x}, {y}: {frase}",
      pedidoFim:
        'Reply with JSON only: {"causa":"","proposta":[{"marca":"id","name":"entidade.atualizar","arguments":{}}]}. One call per pin, in the same order. Nothing is saved.',
    },
    estudio: ESTUDIO.en,
    paginas: PAGINAS.en,
  },
};

export function caminho(lingua: Lingua, pagina: Pagina): string {
  if (lingua === "pt") {
    if (pagina === "inicio") return "/";
    if (pagina === "jogos") return "/neuralgames";
    if (pagina === "conectar") return "/conectar";
    return "/lista";
  }
  if (pagina === "inicio") return "/en";
  if (pagina === "jogos") return "/en/neuralgames";
  if (pagina === "conectar") return "/en/connect";
  return "/en/waitlist";
}
