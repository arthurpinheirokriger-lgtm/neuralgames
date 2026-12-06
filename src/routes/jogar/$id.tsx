import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { lerAviso } from "@/mcp/biblioteca-local";
import { useLinguaUi } from "@/mcp/lingua-ui";
import { Palco } from "@/mcp/Palco";
import { sanitizeJogo, type Jogo } from "@/mcp/document";
import { jogoPronto } from "@/mcp/prontos";
import { fetchAutenticado } from "@/mcp/cliente";
import { abrirGuardado } from "@/mcp/navegador";
import { enderecoLocal } from "@/mcp/publico";
import { TEXTOS } from "@/web/textos";

export const Route = createFileRoute("/jogar/$id")({ component: Jogar });

function Jogar() {
  const { id } = Route.useParams();
  const [lingua] = useLinguaUi();
  const t = TEXTOS[lingua].paginas;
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
      if (guardado) {
        setJogo(guardado.jogo);
        setErro("");
      } else setErro(t.jogoAusente);
      return;
    }
    let vivo = true;
    fetchAutenticado(`/api/projetos/${id}`)
      .then(async (resposta) => {
        if (!resposta.ok) throw new Error("nao");
        const data = (await resposta.json()) as { jogo?: unknown; nome?: string };
        const documento = sanitizeJogo(data.jogo);
        if (!vivo) return;
        if (!documento) setErro(t.jogoInvalido);
        else {
          setJogo(documento);
          setErro("");
        }
      })
      .catch(() => {
        if (vivo) setErro(t.jogoAusente);
      });
    return () => {
      vivo = false;
    };
  }, [id, incluso, t.jogoAusente, t.jogoInvalido]);
  return (
    <main className="mcp-jogar">
      <div className="mcp-jogar-barra">
        <p className="mcp-jogar-nota">
          <a href="/biblioteca">{t.bibliotecaTitulo}</a>
          {jogo ? <strong>{jogo.titulo || id}</strong> : null}
          {jogo ? <span>{jogo.dimensao === "3d" ? "3D" : "2D"}</span> : null}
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
