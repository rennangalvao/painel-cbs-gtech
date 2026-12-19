// Simulador da API da Apuração Assistida da CBS (D-api-ipr-002).
// Segue a documentação oficial (docs.receitafederal.gov.br/apuracao-cbs, versões de 11/12/2026):
// mesmos caminhos, mesmo fluxo assíncrono e mesmo JSON de retorno. Os valores são inventados.
export const BASE_SIMULADA = "https://simulador.invalid/apuracao-cbs/v2";
const APIS = ["debitos", "creditos", "pagamentos", "recolhimentos"];
const COTA_DIARIA = 4; // por credencial e por API

const json = (status, corpo) => new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });
const erro = (status, codigoErro, mensagemErro) => json(status, { codigoErro, mensagemErro });
const reais = (centavos) => Math.round(centavos) / 100;
const semZeros = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== 0));
const pad = (n, t = 2) => String(n).padStart(t, "0");
const iso = (d) => d.toISOString().slice(0, 10);

// mulberry32: mesmos números para o mesmo CNPJ, para o painel não mudar a cada build
function sorteio(semente) {
	let a = semente >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

// Gera os quatro arquivos de retorno de uma empresa (12 períodos). `perfil`: emDia | travado | aVencer | vencido | parado.
// Vencimento da CBS: dia 20 do mês seguinte ao período, como nos exemplos oficiais.
export function gerarDados(empresa, hoje) {
	const r = sorteio(Number(empresa.cnpj));
	const digitos = (n) => Array.from({ length: n }, () => Math.floor(r() * 10)).join("");
	const mes = (delta) => new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() + delta, 1));
	const pa = (d) => `${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
	const venc = (d) => iso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 20)));
	const dia = (d, n) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), n, 12)).toISOString();
	const chave = (emissor) => `17${digitos(4)}${emissor}${digitos(4)}55001${digitos(19)}`.slice(0, 44);
	const cnpjTerceiro = () => `${digitos(8)}0001${digitos(2)}`;
	const proprio = `${empresa.cnpj}0001${pad(Number(empresa.cnpj) % 97)}`;
	const { perfil } = empresa;
	// doze períodos; atraso e crédito travado só aparecem nos três últimos, os anteriores estão quitados
	const meses = perfil === "parado" ? [] : Array.from({ length: 12 }, (_, i) => mes(i - 11));
	// poucos fornecedores que se repetem, para dar para ver quem trava crédito
	const fornecedores = Array.from({ length: Math.min(empresa.compras, 4) }, cnpjTerceiro);
	const limiteDia = (m) => (m.getUTCMonth() === hoje.getUTCMonth() ? hoje.getUTCDate() : 28);

	const debitos = [], creditos = [], pagamentos = [], recolhimentos = [];
	for (const m of meses) {
		const anterior = m < mes(0);
		// "vencido" deixa saldo aberto desde dois meses atrás; "aVencer", no mês passado; os demais pagam em dia
		const emAberto = (perfil === "vencido" && m >= mes(-2)) || (perfil === "aVencer" && m >= mes(-1));
		const pago = !anterior ? 0 : emAberto ? 0.4 : 1;
		const ds = [], cs = [];
		for (let i = 0; i < empresa.notas; i++) {
			const apurado = Math.round(empresa.cbsPorNota * (0.6 + r() * 0.8) * 100);
			const extinto = Math.round(apurado * pago);
			const quando = dia(m, 1 + Math.floor(r() * limiteDia(m)));
			ds.push({
				origem: 0, documento: empresa.documento, chave: chave(proprio), emissao: quando, registro: quando, atualizacao: quando,
				cbs: { apurado: reais(apurado), ...semZeros({ extinto: reais(extinto) }), saldoDevedor: reais(apurado - extinto) },
			});
			if (extinto) {
				const rad = i % 2 === 0; // metade recolhida pelo adquirente (RAD), metade paga pelo próprio contribuinte (PCONT)
				pagamentos.push({
					dataArrecadacao: iso(new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 5 + (i % 14)))),
					pagamentos: [{
						numeroDARF: digitos(17), tipo: rad ? 1 : 2, ...(rad ? { niAdquirente: cnpjTerceiro() } : { niContribuinte: proprio }),
						composicao: [{ sequencial: 1, pa: pa(m), vencimento: venc(m), ...(rad ? { niContribuinte: proprio, chaveDFE: ds.at(-1).chave } : {}), principal: reais(extinto), multa: 0, juros: 0, total: reais(extinto) }],
					}],
				});
			}
		}
		for (let i = 0; i < empresa.compras; i++) {
			const apurado = Math.round(empresa.cbsPorNota * 0.5 * (0.6 + r() * 0.8) * 100);
			// crédito só é apropriado quando a CBS da compra é paga; "travado" tem fornecedor que ainda não pagou
			const aApropriar = perfil === "travado" && i % 2 === 0 && m >= mes(-2) ? apurado : 0;
			const apropriado = apurado - aApropriar;
			const utilizado = anterior ? apropriado : Math.round(apropriado * 0.3);
			const fornecedor = fornecedores[i % fornecedores.length];
			const quando = dia(m, 1 + Math.floor(r() * limiteDia(m)));
			cs.push({
				origem: 0, documento: 55, chave: chave(fornecedor), emissao: quando, registro: quando, atualizacao: quando,
				cbs: { apurado: reais(apurado), apropriacao: { ...semZeros({ aApropriar: reais(aApropriar), apropriado: reais(apropriado) }), utilizacao: { ...semZeros({ utilizado: reais(utilizado) }), naoUtilizado: { saldoCredor: reais(apropriado - utilizado) } } } },
			});
			if (i === 1) {
				recolhimentos.push({
					dataArrecadacao: quando.slice(0, 10),
					pagamentos: [{ numeroDARF: digitos(17), tipo: 1, composicao: [{ sequencial: 1, pa: pa(m), vencimento: venc(m), niFornecedor: fornecedor, chaveDFE: cs.at(-1).chave, principal: reais(apurado), multa: 0, juros: 0, total: reais(apurado) }] }],
				});
			}
		}
		debitos.push({ pa: pa(m), debitos: ds });
		creditos.push({ pa: pa(m), creditos: cs });
	}
	return { debitos, creditos, pagamentos, recolhimentos };
}

// Devolve uma função com a assinatura do fetch. Credencial simulada de cada empresa: "sim-<cnpj base>".
export function criarSimulador({ empresas, hoje = new Date() }) {
	const porCnpj = new Map(empresas.map((e) => [e.cnpj, e]));
	const tiquetes = new Map();
	const cota = new Map();
	let n = 0;

	return async function fetchSimulado(url, init = {}) {
		const u = new URL(url);
		if (!url.startsWith(BASE_SIMULADA)) return erro(404, "NAO_ENCONTRADO", "Recurso inexistente.");
		const [recurso, id] = u.pathname.split("/v2/")[1].split("/");
		const metodo = init.method ?? "GET";

		if (recurso === "arquivo" && metodo === "GET") {
			// a urlAssinada é baixada sem Bearer, como na Receita
			const t = tiquetes.get(id);
			if (!t || u.searchParams.get("assinatura") !== t.assinatura) return erro(403, "ACESSO_NEGADO", "URL assinada inválida.");
			return json(200, { tiqueteSolicitacao: id, ni: t.cnpj, niConsumidor: t.consumidor, geradoEm: hoje.toISOString(), apuracao: gerarDados(porCnpj.get(t.cnpj), hoje)[t.api] });
		}

		const token = /^Bearer (.+)$/.exec(new Headers(init.headers).get("Authorization") ?? "")?.[1];
		if (!token) return erro(401, "NAO_AUTORIZADO", "Token ausente ou inválido.");

		if (APIS.includes(recurso) && metodo === "POST") {
			if (!/^\d{8}$/.test(id ?? "")) return erro(400, "CNPJ_INVALIDO", "Informe o CNPJ base com 8 dígitos.");
			if (token !== `sim-${id}` || !porCnpj.has(id)) return erro(401, "NAO_AUTORIZADO", "Credencial não corresponde ao CNPJ informado.");
			let corpo;
			try { corpo = JSON.parse(init.body); } catch { corpo = null; }
			if (typeof corpo?.urlRetorno !== "string") return erro(400, "REQUISICAO_INVALIDA", 'Informe urlRetorno ("" quando não houver webhook).');
			if (corpo.urlRetorno) return erro(400, "WEBHOOK_INDISPONIVEL", "O simulador não envia notificações; use urlRetorno vazia.");
			const chaveCota = `${token}|${recurso}|${iso(hoje)}`;
			if ((cota.get(chaveCota) ?? 0) >= COTA_DIARIA) return erro(429, "LIMITE_EXCEDIDO", "Limite de 4 chamadas por dia para esta API.");
			cota.set(chaveCota, (cota.get(chaveCota) ?? 0) + 1);
			const tiqueteSolicitacao = `sim-${++n}-${id}-${recurso}`;
			tiquetes.set(tiqueteSolicitacao, { api: recurso, cnpj: id, consumidor: `${id}000100`, assinatura: `a${n}${id}`, consultas: 0 });
			return json(201, { tiqueteSolicitacao, tEASegundos: 1 });
		}

		const t = tiquetes.get(id);
		if (recurso === "situacao" && metodo === "GET") {
			if (!t) return erro(404, "SOLICITACAO_NAO_ENCONTRADA", "Tíquete inexistente.");
			// a primeira consulta ainda encontra o pedido em processamento, como acontece na API real
			return json(200, { situacao: t.consultas++ === 0 ? "EM_PROCESSAMENTO" : "CONCLUIDA" });
		}
		if (recurso === "download" && metodo === "GET") {
			if (!t || t.consultas < 2) return erro(404, "ARQUIVO_INDISPONIVEL", "Solicitação inexistente ou ainda não concluída.");
			return json(200, { urlAssinada: `${BASE_SIMULADA}/arquivo/${id}?assinatura=${t.assinatura}`, urlAssinadaExpiraEm: new Date(hoje.getTime() + 48 * 3600e3).toISOString() });
		}
		return erro(404, "NAO_ENCONTRADO", "Recurso inexistente.");
	};
}
