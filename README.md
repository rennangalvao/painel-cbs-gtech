# Painel CBS · G-TECH

Site de divulgação e painel de demonstração sobre a **API da Apuração Assistida da CBS** da Receita
Federal ([documentação oficial](https://docs.receitafederal.gov.br/apuracao-cbs/)). Astro estático, sem
dependência além do Astro.

- `/` — landing: o que a Receita entrega, para quais ramos serve, contato pelo WhatsApp.
- `/painel/` — carteira de empresas **fictícias** com semáforo (em dia, atenção, urgente), totais e filtros.
- `/painel/<cnpj>/` — detalhe: débitos, créditos, pagamentos e recolhimentos por período e documento.

## Como os números são gerados

No build, `src/lib/carteira.mjs` consulta as quatro APIs de cada empresa pelo fluxo oficial
(`POST /{api}/{cnpj}` → `GET /situacao/{tíquete}` → `GET /download/{tíquete}` → `GET urlAssinada`).
Quem responde é `src/lib/cbs/simulador.mjs`, que copia os caminhos, os erros, a cota de 4 chamadas por
dia e o JSON da documentação de 11/12/2026. Os valores são inventados e a posição é o dia 15 do mês do build.

Regras do semáforo (`src/lib/cbs/situacao.mjs`): vermelho com CBS vencida; amarelo com CBS vencendo em
até 7 dias ou crédito ainda não apropriado; verde no resto. Vencimento = dia 20 do mês seguinte ao
período, como nos exemplos oficiais.

## Ligar na API real (ainda não feito)

Falta credencial da Plataforma CBS. Quando houver: em `montarCarteira`, passar o `fetch` nativo,
`base: "https://api.receitafederal.gov.br/prr-apuracao-cbs/v2"` (produção restrita) e o token OAuth2
da empresa. A obtenção do token (manual "Receita Integra") não está implementada, e o painel precisa
passar a renderizar no servidor, com a credencial fora do repositório.

## Comandos

```sh
npm run dev      # servidor local
npm test         # simulador, cliente, semáforo e carteira
npm run build    # gera dist/
./publicar.sh    # testa, monta e publica em https://painel-cbs-gtech.pages.dev
./previa.sh      # testa, monta e publica a prévia interna em http://cortex/api-ipr/
```

## Segredos

Nenhum segredo fica nesta pasta. O token e o ID da conta do Cloudflare estão em
`~/.config/painel-cbs.env` (permissão 600, fora de qualquer repositório), lidos só pelo `publicar.sh`.
