# Mercado — Angular 22 ligado à API

Frontend standalone em Angular 22, integrado à API REST FastAPI do Mercado. As telas não incluem fallback de mocks: listas, sessão, compras, clientes, produtos, fornecedores, stock e análises vêm do backend. Se a API responder sem registos, o frontend apresenta estados vazios; não cria dados por conta própria.

## Executar localmente

Requisitos: Node.js 22+ e pnpm 11.25.0.

```bash
pnpm install
pnpm start
```

Abra `http://localhost:3000`. Para compilar a versão de produção:

```bash
pnpm build
```

## Ligar ao backend

O endereço está centralizado em `src/app/core/api.config.ts`:

```ts
export const API_BASE_URL = 'http://localhost:8000/api/v1';
```

Altere-o se a API estiver noutro host. O backend deve permitir a origem do frontend em `CORS_ORIGINS` (por omissão, `http://localhost:3000` e `http://127.0.0.1:3000`). Para testar a integração:

1. Inicie a API FastAPI na porta 8000 e confirme `http://localhost:8000/api/v1/health`.
2. Configure o email e a senha do administrador no `.env` do backend; não há credenciais de login embutidas neste frontend.
3. Inicie o Angular na porta 3000, entre com essas credenciais e aguarde o carregamento dos endpoints protegidos.

O backend revisto começa com tabelas vazias (`SEED_ON_STARTUP=false`). Se a base da versão anterior já tiver registros demonstrativos, a alteração do default não os apaga. Em vez de apagar uma base que possa conter dados reais, faça backup e aponte `DATABASE_URL` para um ficheiro SQLite novo (por exemplo, `sqlite:///./mercado-real.db`) ou use uma base PostgreSQL nova. Consulte o README do backend para detalhes.

## Contrato OpenAPI

O snapshot `openapi.json` incluído é o contrato versionado da API. O código HTTP está em `src/app/services/mercado-api.service.ts`; os modelos camelCase estão em `src/app/models.ts`. A documentação navegável durante execução do backend fica em `http://localhost:8000/docs`.

## Integrações implementadas

- Login real por `POST /auth/login`; token Bearer guardado apenas em `sessionStorage` e aplicado pelo interceptor standalone.
- Carregamento inicial de clientes, produtos, stock, códigos de barras, compras, fornecedores, dashboard e previsões; as ações de IA são geradas quando a aba de recomendações é aberta.
- Cadastro de cliente, produto e fornecedor por POST da API.
- Caixa para cliente identificado ou avulso por `POST /purchases`; o total e o estoque são validados no servidor. A tela usa o ID e total devolvidos pela API.
- Registo de entrada, perda e devolução de inventário por `POST /stock/movements`, com atualização do stock e do painel.
- Importação de observações mensais reais por `POST /monthly-demand/import`, separando unidades de clientes registados e compras avulsas.
- Painel gestor por `/analytics/dashboard`, `/analytics/forecasts`, `/analytics/monthly-totals`, `/analytics/recommendations` e `/analytics/customer-recommendation`. A IA analisa os dados e selecciona/prioriza as ações elegíveis; valores, textos factuais e fontes são apresentados a partir de registos verificados. A previsão e as quantidades continuam calculadas deterministicamente no backend.
- Assistente por `POST /assistant/ask`, com o provider AI configurado no backend. O frontend mantém conversas separadas e inclui as últimas mensagens para preservar o contexto do diálogo.
- Respostas do assistente são renderizadas como Markdown/GFM, incluindo tabelas verdadeiras, listas, títulos, links e blocos de código; Angular sanitiza o HTML antes da apresentação.
- Histórico de conversas guardado no `localStorage` do navegador por conta/admin, limitado às 20 conversas mais recentes. Pode ser retomado após recarregar a página; o servidor não grava o transcript.

Sem histórico real, previsões não são preenchidas com baseline sintética: aparecem com confiança baixa, e o painel recomenda importar observações mensais. Compras identificadas são ligadas ao perfil; compras avulsas são `customerId: null` e analisadas de forma agregada. Se o provider estiver desligado ou indisponível, o painel informa que a IA não conseguiu gerar acções; não substitui a resposta por sugestões determinísticas.

## Limitações e segurança

O browser não contém dados de clientes/produtos/vendas como mocks nem guarda essas listas em `localStorage`; somente o histórico do chat é mantido no dispositivo. O pedido ao assistente envia até 12 mensagens anteriores (no máximo 2.000 caracteres por mensagem) para continuidade do diálogo. Se configurado um LLM externo no backend, perguntas e contexto podem ser processados pelo fornecedor escolhido. O token de acesso é temporário da sessão; nunca coloque chaves AI no frontend. A API deve usar credenciais e `SECRET_KEY` próprias, HTTPS e controles de acesso adequados antes de exposição pública. Os valores de Kz e a formatação seguem os dados enviados pelo servidor.


## Interface e notificações

O frontend recupera as cores verde-floresta, creme e lima e a composição visual anterior, com modo claro inicial e alternância para modo escuro; a escolha fica guardada no navegador. O tamanho actual das fontes foi mantido. O chat também volta à disposição antiga de uma área de conversa, com selector compacto para consultar o histórico local; Markdown/GFM continua a renderizar tabelas e só a lista de mensagens tem scroll.

A aba **Notificações** apresenta a fila e a agenda. Eventos dinâmicos são previsões de recompra calculadas a partir de datas de compras reais; não equivalem a um email preparado nem enviado. O rascunho IA de campanha é opcional, pode ser editado e não é guardado até o gestor submeter a campanha, que fica pendente de aprovação. O SMTP só envia quando o scheduler está activado no backend e a campanha/alerta cumpre as regras de consentimento.

No cadastro do produto, informe uma URL HTTP ou HTTPS no campo **URL da imagem**. A API valida e guarda o atributo `imageUrl`; não descarrega a imagem. A listagem utiliza uma caixa de dimensão uniforme e `object-fit: cover`, com fallback visual se a imagem não carregar.


O formulário de produtos carrega as categorias fixas da rota autenticada `GET /api/v1/products/categories`; a tabela-mestre é semeada no backend sem gerar produtos ou vendas fictícias. O campo opcional **URL da imagem** envia `imageUrl` ao backend e as imagens usam um enquadramento uniforme no catálogo e no caixa, com ícone de fallback quando a URL não carrega.
