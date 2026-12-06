import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { lerAviso } from "@/mcp/biblioteca-local";
import { Palco } from "@/mcp/Palco";
import { sanitizeJogo, type Jogo } from "@/mcp/document";
import { jogoPronto } from "@/mcp/prontos";
import { fetchAutenticado } from "@/mcp/cliente";
import { abrirGuardado } from "@/mcp/navegador";
import { enderecoLocal } from "@/mcp/publico";

export const Route = createFileRoute("/jogar/$id")({ component: Jogar });

function Jogar() {
  const { id } = Route.useParams();
  const incluso = jogoPronto(id);
  const [jogo, setJogo] = useState<Jogo | null>(incluso);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  useEffect(() => {
    const lido = lerAviso();
    setAviso(lido && lido.id === id ? lido.texto : "");
  }, [id]);
  useEffect(() => {
    if (incluso) return;
    if (!enderecoLocal()) {
      const guardado = abrirGuardado(id);
      if (guardado) setJogo(guardado.jogo);
      else setErro("Projeto não encontrado.");
      return;
    }
    let vivo = true;
    fetchAutenticado(`/api/projetos/${id}`)
      .then(async (resposta) => {
        if (!resposta.ok) throw new Error("nao");
        const data = (await resposta.json()) as { jogo?: unknown; nome?: string };
        const documento = sanitizeJogo(data.jogo);
        if (!vivo) return;
        if (!documento) setErro("Documento inválido.");
        else setJogo(documento);
      })
      .catch(() => {
        if (vivo) setErro("Projeto não encontrado.");
      });
    return () => {
      vivo = false;
    };
  }, [id, incluso]);
  return (
    <main className="mcp-jogar">
      <div className="mcp-jogar-barra">
        <p className="mcp-jogar-nota">
          <a href="/biblioteca">Biblioteca</a>
          <strong>{jogo?.titulo || id}</strong>
          <span>{jogo?.dimensao === "3d" ? "3D" : "2D"}</span>
        </p>
        {aviso ? (
          <p className="mcp-guardado" role="status">
            {aviso}
          </p>
        ) : null}
        {erro ? <p className="mcp-jogar-nota">{erro}</p> : null}
      </div>
      {jogo ? <Palco jogo={jogo} /> : null}
    </main>
  );
}
