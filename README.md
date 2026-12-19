# Painel CBS · G-TECH

Site de divulgação e painel de demonstração sobre a **API da Apuração Assistida da CBS** da Receita
Federal ([documentação oficial](https://docs.receitafederal.gov.br/apuracao-cbs/)). Astro estático, sem
dependência além do Astro.

- `/` — landing: o que a Receita entrega, para quais ramos serve, contato pelo WhatsApp.
- `/painel/` — o sistema, com empresas **fictícias**: visão geral, empresas (tabela com filtro, ordenação e CSV), alertas, vencimentos e integração.
- `/painel/<cnpj>/` — detalhe: como a CBS foi quitada, débitos, créditos, fornecedores que travam crédito, pagamentos e recolhimentos; botão de imprimir ou salvar em PDF.

O simulador gera 12 períodos por empresa; atraso e crédito travado só existem nos três últimos.

## Segurança

`public/_headers` define o CSP e os demais cabeçalhos no Cloudflare Pages. Nenhum script pode sair embutido no
HTML (`assetsInlineLimit: 0` no `astro.config.mjs`); o `publicar.sh` aborta se encontrar um. O formulário de
contato não envia nada ao site: só monta a mensagem e abre o WhatsApp.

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
```

## Segredos

Nenhum segredo fica nesta pasta. O token e o ID da conta do Cloudflare estão em
`~/.config/painel-cbs.env` (permissão 600, fora de qualquer repositório), lidos só pelo `publicar.sh`.
