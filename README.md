# Mercado — frontend Angular 22

Frontend standalone em Angular 22 integrado à API REST FastAPI do Mercado. Os dados de clientes, produtos, vendas, fornecedores, stock e análises vêm da API; não existe fallback de dados fictícios. Valores monetários são apresentados em kwanzas (Kz/AOA).

## Executar localmente

Requisitos: Node.js 22+ e pnpm 11.25.0.

```bash
pnpm install --frozen-lockfile
pnpm start
```

Abra `http://localhost:3000`. Para a compilação de produção:

```bash
pnpm build
```

## Ligar ao backend

O endereço está centralizado em `src/app/core/api.config.ts` e, por omissão, aponta para `http://localhost:8000/api/v1`. Configure a origem do frontend em `CORS_ORIGINS` no backend.

1. Inicie o FastAPI e confirme `http://localhost:8000/api/v1/health`.
2. Configure o email, a palavra-passe e a chave de sessão do administrador no `.env` do backend.
3. Inicie o Angular na porta 3000, entre com essas credenciais e utilize as páginas integradas.

O backend começa sem clientes/produtos/vendas fictícios. A migração/seed da tabela-mestre de categorias não cria transacções. Não aponte para uma base que contém dados de produção sem backup.

## Funcionalidades integradas

- Sessão com token Bearer mantido em `sessionStorage`.
- Cadastro e gestão de clientes, produtos e fornecedores; registo de vendas e movimentações de stock.
- Categorias de produto carregadas pela API. A fotografia usa uma URL HTTP/HTTPS no campo `imageUrl`; não é necessário Cloudinary.
- Previsões e recomendações analíticas baseadas nos dados do backend.
- Assistente com histórico de conversa no navegador e respostas renderizadas como Markdown/GFM, incluindo tabelas; a lista de mensagens é o único elemento com scroll.
- Aba **Mensagens Inteligentes**: escolher clientes elegíveis, gerar rascunhos por IA, editar, regenerar, aprovar e enfileirar individualmente ou em massa; configurar intervalo e acompanhar o progresso.

## Mensagens Inteligentes

A lista mostra apenas clientes com consentimento comercial activo e email válido. A geração requer um provider LLM configurado no backend. A IA analisa hábitos agregados obtidos por `JOIN` controlado e não recebe nome, email, telefone ou número de cartão. O conteúdo é revisto e aprovado pelo gestor antes de qualquer envio.

O POST da fila retorna `deliveryBatchId`, `queuedCount` e `intervalSeconds`; a interface consulta o endpoint de progresso para obter `MarketingBatchProgress`. A fila só é consumida quando o worker backend está activado com SMTP completo. O frontend não cria campanhas por data: a aba antiga de Notificações, o calendário e o scheduler foram removidos. O histórico legado é preservado no banco, sem apagar dados.

## Contrato OpenAPI

`openapi.json` é o snapshot versionado da API. Os métodos HTTP estão em `src/app/services/mercado-api.service.ts` e os modelos camelCase em `src/app/models.ts`. O Swagger executável está em `http://localhost:8000/docs`; o snapshot pode ser regenerado com `python -m scripts.export_openapi` no backend e copiado para este ficheiro.

## Interface e segurança

O tema verde/creme mantém modo claro e escuro. A chave de IA e as credenciais SMTP ficam apenas no ambiente privado do backend; nunca as coloque no Angular. O token de acesso é temporário. Antes de expor a aplicação publicamente, utilize HTTPS, credenciais próprias e políticas de acesso adequadas.
