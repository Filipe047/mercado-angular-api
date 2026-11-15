# Estado do projeto Mercado

- [x] Frontend standalone Angular 22 ligado ao OpenAPI FastAPI versionado em `openapi.json`.
- [x] Sem listas mock no browser nem persistência de entidades no `localStorage`; leitura e gravação passam pela API.
- [x] Login Bearer com token de sessão, carregamento protegido, logout e atualização após resposta 401.
- [x] Cadastro de clientes, produtos e fornecedores; caixa para compras identificadas/avulsas; movimentos auditáveis de stock.
- [x] Importação de histórico mensal real, separado por produto e segmento de clientes.
- [x] Chat com conversas persistentes no navegador, contexto recente e renderização Markdown/GFM segura.
- [x] Ações estratégicas seleccionadas e priorizadas pelo provider IA configurado, com vendas, comportamento agregado de clientes, segmentos, histórico/sazonalidade, previsões e risco/reposição de stock reais.
- [x] Cada ação apresenta fontes verificadas; não são enviados dados pessoais de clientes, nem se permite SQL livre ou escrita pelo modelo.
- [x] Previsões numéricas e quantidades de reposição continuam calculadas no backend; sem histórico real não é inventada uma baseline.
- [x] Sem provider ou perante falha, o painel mostra um aviso e não apresenta regras determinísticas como conteúdo gerado por IA.
- [x] A análise é solicitada ao abrir a aba, pode ser actualizada pelo gestor e é invalidada quando vendas, catálogo, clientes, fornecedores ou stock são alterados.

## Antes de operação pública

- Configurar credenciais de administrador, `SECRET_KEY`, HTTPS, backups e permissões de produção.
- Importar e validar compras/stock reais; avaliar erro de previsão antes de usar sugestões de encomenda.
- Configurar e monitorizar o provider LLM externo; avaliar privacidade, custos e limites de utilização.
- Integrar autenticação de produção com gestão de utilizadores/roles e rever consentimento e retenção de dados.
