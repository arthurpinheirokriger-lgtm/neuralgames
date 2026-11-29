import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PRONTOS } from "@/mcp/prontos";
import { fetchAutenticado } from "@/mcp/cliente";
import { listarGuardados } from "@/mcp/navegador";
import { enderecoLocal } from "@/mcp/publico";

type Item = { id: string; nome: string; dimensao: "2d" | "3d" };

export const Route = createFileRoute("/biblioteca")({ component: Biblioteca });

function Biblioteca() {
  const [jogos, setJogos] = useState<Item[]>(PRONTOS.map(({ id, nome, dimensao }) => ({ id, nome, dimensao })));
  const [erro, setErro] = useState("");
  useEffect(() => {
    if (!enderecoLocal()) {
      const extras = listarGuardados()
        .filter((item) => !PRONTOS.some((pronto) => pronto.id === item.id))
        .map(({ id, nome, dimensao }) => ({ id, nome, dimensao }));
      setJogos([...PRONTOS.map(({ id, nome, dimensao }) => ({ id, nome, dimensao })), ...extras]);
      return;
    }
    let vivo = true;
    fetchAutenticado("/api/projetos")
      .then(async (resposta) => {
        if (!resposta.ok) throw new Error("nao");
        const data = (await resposta.json()) as { projetos?: Item[] };
        if (!vivo) return;
        const extras = (data.projetos ?? []).filter((item) => !PRONTOS.some((pronto) => pronto.id === item.id));
        setJogos([...PRONTOS.map(({ id, nome, dimensao }) => ({ id, nome, dimensao })), ...extras]);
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
        <Link to="/estudio">Mesa</Link>
      </p>
      <h1>Biblioteca</h1>
      <p>O jogo abre aqui, em tela cheia. O mapa 2D pode ser uma cidade: o teto antigo saiu. Na mesa escolha de lado, 8 direções ou volante.</p>
      {erro ? <p>{erro}</p> : null}
      {jogos.length === 0 && !erro ? <p className="mcp-empty">Nenhum jogo ainda. Grave um na mesa.</p> : null}
      <ul className="mcp-prateleira">
        {jogos.map((jogo) => (
          <li key={jogo.id}>
            <strong>{jogo.nome}</strong>
            <span>{jogo.dimensao === "3d" ? "3D" : "2D"}</span>
            <Link to="/jogar/$id" params={{ id: jogo.id }}>
              Jogar
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
