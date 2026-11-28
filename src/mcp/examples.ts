export type Example = {
  id: string;
  label: string;
  tool: string;
  arguments: Record<string, unknown>;
};

export const EXAMPLES: Example[] = [
  {
    id: "plataforma",
    label: "Plataforma",
    tool: "lote",
    arguments: {
      calls: [
        {
          name: "jogo.definir",
          arguments: {
            titulo: "Degraus",
            genero: "plataforma",
            dimensao: "2d",
            resumo: "Atravessar plataformas até a meta.",
            vitoria: "Tocar a meta.",
            derrota: "Cair da tela.",
            largura: 480,
            altura: 270,
            fundo: "#14181d",
          },
        },
        { name: "entidade.criar", arguments: { id: "chao", nome: "Chão", papel: "cenario", forma: "retangulo", x: 0, y: 230, largura: 200, altura: 40, cor: "pedra", solido: true } },
        { name: "entidade.criar", arguments: { id: "degrau", nome: "Degrau", papel: "cenario", forma: "retangulo", x: 220, y: 180, largura: 110, altura: 18, cor: "pedra", solido: true } },
        { name: "entidade.criar", arguments: { id: "jogador", nome: "Jogador", papel: "jogador", forma: "capsula", x: 36, y: 176, largura: 28, altura: 48, cor: "osso", solido: true } },
        { name: "entidade.criar", arguments: { id: "meta", nome: "Meta", papel: "meta", forma: "circulo", x: 400, y: 150, largura: 36, altura: 36, cor: "ambar", solido: false } },
        { name: "regra.criar", arguments: { id: "vencer", nome: "Vitória", quando: "o jogador toca a meta", entao: "a fase termina" } },
        { name: "fase.criar", arguments: { id: "fase-1", nome: "Fase 1", objetivo: "Chegar à meta.", entidades: ["chao", "degrau", "jogador", "meta"] } },
      ],
    },
  },
  {
    id: "topdown",
    label: "Top-down",
    tool: "lote",
    arguments: {
      calls: [
        {
          name: "jogo.definir",
          arguments: {
            titulo: "Pátio",
            genero: "topdown",
            dimensao: "2d",
            resumo: "Pegar a chave e chegar à porta.",
            vitoria: "Ter a chave e tocar a porta.",
            derrota: "Nenhuma.",
            largura: 420,
            altura: 300,
            fundo: "#1c2420",
          },
        },
        { name: "entidade.criar", arguments: { id: "muro", nome: "Muro", papel: "obstaculo", forma: "retangulo", x: 40, y: 40, largura: 340, altura: 16, cor: "pedra", solido: true } },
        { name: "entidade.criar", arguments: { id: "jogador", nome: "Jogador", papel: "jogador", forma: "circulo", x: 70, y: 200, largura: 28, altura: 28, cor: "osso", solido: true } },
        { name: "entidade.criar", arguments: { id: "chave", nome: "Chave", papel: "item", forma: "circulo", x: 280, y: 90, largura: 18, altura: 18, cor: "ambar", solido: false } },
        { name: "entidade.criar", arguments: { id: "porta", nome: "Porta", papel: "meta", forma: "retangulo", x: 188, y: 250, largura: 40, altura: 28, cor: "musgo", solido: true } },
        { name: "regra.criar", arguments: { id: "abrir", nome: "Porta", quando: "o jogador tem a chave e toca a porta", entao: "a fase termina" } },
      ],
    },
  },
  {
    id: "puzzle",
    label: "Puzzle",
    tool: "lote",
    arguments: {
      calls: [
        {
          name: "jogo.definir",
          arguments: {
            titulo: "Três peças",
            genero: "puzzle",
            dimensao: "2d",
            resumo: "Encaixar três peças nos alvos.",
            vitoria: "Cada peça cobre o próprio alvo.",
            derrota: "Nenhuma.",
            largura: 360,
            altura: 220,
            fundo: "#171c21",
          },
        },
        { name: "entidade.criar", arguments: { id: "a", nome: "Peça A", papel: "item", forma: "retangulo", x: 24, y: 30, largura: 64, altura: 40, cor: "ambar", solido: false } },
        { name: "entidade.criar", arguments: { id: "b", nome: "Peça B", papel: "item", forma: "retangulo", x: 24, y: 90, largura: 64, altura: 40, cor: "ceu", solido: false } },
        { name: "entidade.criar", arguments: { id: "c", nome: "Peça C", papel: "item", forma: "retangulo", x: 24, y: 150, largura: 64, altura: 40, cor: "vinho", solido: false } },
        { name: "entidade.criar", arguments: { id: "alvo-a", nome: "Alvo A", papel: "meta", forma: "retangulo", x: 220, y: 36, largura: 70, altura: 44, cor: "tinta", solido: false, notas: "encaixe da peça A" } },
        { name: "regra.criar", arguments: { id: "encaixe", nome: "Encaixe", quando: "cada peça cobre o alvo do mesmo nome", entao: "o puzzle fecha" } },
      ],
    },
  },
];
