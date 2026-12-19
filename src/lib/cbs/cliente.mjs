// Cliente das APIs assíncronas da Apuração Assistida da CBS.
// Fluxo oficial: POST /{api}/{cnpj} → GET /situacao/{tíquete} → GET /download/{tíquete} → GET urlAssinada.
// `base` e `fetch` são injetados: hoje apontam para o simulador; com credencial real, para
// https://api.receitafederal.gov.br/apuracao-cbs/v2 (ou /prr-apuracao-cbs/v2, produção restrita).
export class ErroCbs extends Error {
	constructor(etapa, status, corpo) {
		super(`CBS ${etapa}: ${corpo?.codigoErro ?? status}${corpo?.mensagemErro ? ` (${corpo.mensagemErro})` : ""}`);
		this.etapa = etapa;
		this.status = status;
		this.codigo = corpo?.codigoErro;
	}
}

async function chamar(fetchFn, etapa, url, init) {
	const resp = await fetchFn(url, init);
	const corpo = await resp.json().catch(() => null);
	if (!resp.ok || !corpo) throw new ErroCbs(etapa, resp.status, corpo);
	return corpo;
}

export async function consultar({ base, token, api, cnpj, fetch: fetchFn = fetch, tentativas = 10, esperar = () => {} }) {
	if (!/^\d{8}$/.test(cnpj)) throw new ErroCbs("pedido", 400, { codigoErro: "CNPJ_INVALIDO" });
	const auth = { Authorization: `Bearer ${token}`, Accept: "application/json" };
	const { tiqueteSolicitacao } = await chamar(fetchFn, "pedido", `${base}/${api}/${cnpj}`, {
		method: "POST",
		headers: { ...auth, "Content-Type": "application/json" },
		body: JSON.stringify({ urlRetorno: "" }),
	});
	for (let i = 0; ; i++) {
		const s = await chamar(fetchFn, "situacao", `${base}/situacao/${tiqueteSolicitacao}`, { headers: auth });
		if (s.situacao === "CONCLUIDA") break;
		if (s.situacao === "ERRO" || s.situacao === "EXPIRADA") throw new ErroCbs("situacao", 200, s);
		if (i + 1 >= tentativas) throw new ErroCbs("situacao", 200, { codigoErro: "SEM_CONCLUSAO", mensagemErro: `ainda ${s.situacao} após ${tentativas} consultas` });
		await esperar(i);
	}
	const { urlAssinada } = await chamar(fetchFn, "download", `${base}/download/${tiqueteSolicitacao}`, { headers: auth });
	// a urlAssinada é segredo temporário: vai sem Bearer e nunca entra em log nem em mensagem de erro
	return chamar(fetchFn, "arquivo", urlAssinada);
}
