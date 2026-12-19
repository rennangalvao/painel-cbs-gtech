// Monta a carteira do painel: para cada empresa, consulta as quatro APIs pelo fluxo oficial e resume.
import { EMPRESAS } from "../data/empresas.mjs";
import { consultar } from "./cbs/cliente.mjs";
import { BASE_SIMULADA, criarSimulador } from "./cbs/simulador.mjs";
import { resumir } from "./cbs/situacao.mjs";

const APIS = ["debitos", "creditos", "pagamentos", "recolhimentos"];

// shortcut: a posição é fixa no dia 15 do mês do build (site estático); com credencial real,
// trocar `fetch`/`base`/`token` aqui e renderizar o painel no servidor com a data do dia.
export function posicaoDemo(agora = new Date()) {
	return new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), 15));
}

export async function montarCarteira({ empresas = EMPRESAS, hoje = posicaoDemo(), fetch = criarSimulador({ empresas, hoje }), base = BASE_SIMULADA } = {}) {
	return Promise.all(
		empresas.map(async (empresa) => {
			try {
				const arquivos = await Promise.all(APIS.map((api) => consultar({ base, token: `sim-${empresa.cnpj}`, api, cnpj: empresa.cnpj, fetch })));
				const dados = Object.fromEntries(APIS.map((api, i) => [api, arquivos[i].apuracao]));
				// registro do que foi consultado, para a tela de integração
				const consultas = arquivos.map((a, i) => ({ api: APIS[i], tiquete: a.tiqueteSolicitacao, geradoEm: a.geradoEm, registros: a.apuracao.reduce((t, g) => t + (g.debitos ?? g.creditos ?? g.pagamentos).length, 0) }));
				return { ...empresa, dados, consultas, ...resumir(dados, hoje) };
			} catch (e) {
				// uma empresa que falha não derruba a carteira (spec, edge cases)
				console.warn(`carteira: ${empresa.nome} sem dados: ${e.message}`);
				return { ...empresa, dados: null, consultas: [], alertas: [], cor: "semdados", motivo: "Não foi possível consultar a Receita agora.", totais: null };
			}
		}),
	);
}

let cache;
export const carteiraDemo = () => (cache ??= montarCarteira());
