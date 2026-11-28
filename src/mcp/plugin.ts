export type Plugin = {
  nome: string;
  versao: string;
  assets?: Record<string, string>;
  ferramentas?: string[];
};

const plugins = new Map<string, Plugin>();

export function registrarPlugin(plugin: Plugin) {
  if (!plugin.nome) return false;
  plugins.set(plugin.nome, plugin);
  return true;
}

export function listarPlugins(): Plugin[] {
  return [...plugins.values()];
}

export function pluginPorNome(nome: string): Plugin | null {
  return plugins.get(nome) ?? null;
}
