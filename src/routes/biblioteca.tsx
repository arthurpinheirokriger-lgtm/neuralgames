import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { lerAviso, rotuloData } from "@/mcp/biblioteca-local";
import { PRONTOS } from "@/mcp/prontos";
import { fetchAutenticado } from "@/mcp/cliente";
import { listarGuardados } from "@/mcp/navegador";
import { enderecoLocal } from "@/mcp/publico";

type Item = { id: string; nome: string; dimensao: "2d" | "3d"; atualizado?: string };

function comoItem(origem: { id: string; nome: string; dimensao: "2d" | "3d"; atualizado?: string }): Item {
  return {
    id: origem.id,
    nome: origem.nome,
    dimensao: origem.dimensao,
    ...(origem.atualizado ? { atualizado: origem.atualizado } : {}),
  };
}

export const Route = createFileRoute("/biblioteca")({ component: Biblioteca });

function Biblioteca() {
  const [jogos, setJogos] = useState<Item[]>(PRONTOS.map(comoItem));
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  useEffect(() => {
    setAviso(lerAviso()?.texto ?? "");
  }, []);
  useEffect(() => {
    if (!enderecoLocal()) {
      const extras = listarGuardados()
        .filter((item) => !PRONTOS.some((pronto) => pronto.id === item.id))
        .map(comoItem);
      setJogos([...PRONTOS.map(comoItem), ...extras]);
      return;
    }
    let vivo = true;
    fetchAutenticado("/api/projetos")
      .then(async (resposta) => {
        if (!resposta.ok) throw new Error("nao");
        const data = (await resposta.json()) as { projetos?: Item[] };
        if (!vivo) return;
        const extras = (data.projetos ?? [])
          .filter((item) => !PRONTOS.some((pronto) => pronto.id === item.id))
          .map(comoItem);
        setJogos([...PRONTOS.map(comoItem), ...extras]);
      })
      .catch(() => {
        if (vivo) setErro("A biblioteca não respondeu.");
      });
    return () => {
      vivo = false;
    };
  }, []);
  return (
    <main className="mcp-doc mcp-biblioteca">
      <p>
        <Link to="/estudio" className="mcp-alvo-link">
          Mesa
        </Link>
      </p>
      <h1>Biblioteca</h1>
      <p>O jogo abre aqui, em tela cheia. O mapa 2D pode ser uma cidade: o teto antigo saiu. Na mesa escolha de lado, 8 direções ou volante.</p>
      {aviso ? (
        <p className="mcp-guardado" role="status">
          {aviso}
        </p>
      ) : null}
      {erro ? <p>{erro}</p> : null}
      {jogos.length === 0 && !erro ? <p className="mcp-empty">Nenhum jogo ainda. Grave um na mesa.</p> : null}
      <ul className="mcp-prateleira">
        {jogos.map((jogo) => {
          const quando = jogo.atualizado ? rotuloData(jogo.atualizado) : "";
          return (
            <li key={jogo.id}>
              <div className="mcp-jogo-nome">
                <strong>{jogo.nome}</strong>
                {quando ? <time dateTime={jogo.atualizado}>{quando}</time> : null}
              </div>
              <span>{jogo.dimensao === "3d" ? "3D" : "2D"}</span>
              <Link to="/jogar/$id" params={{ id: jogo.id }}>
                Jogar
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
