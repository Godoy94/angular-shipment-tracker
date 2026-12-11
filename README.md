# RotaLog — Rastreamento e Gestão de Entregas

[![CI](https://github.com/Godoy94/angular-shipment-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/Godoy94/angular-shipment-tracker/actions/workflows/ci.yml)

Aplicação de **logística** para rastrear e gerenciar remessas/encomendas, feita com **Angular 22**, **standalone components** e **Signals**. Permite acompanhar o status de cada remessa (postado, em trânsito, saiu para entrega, entregue, ocorrência), calcular prazos e atrasos em dias úteis, cadastrar novas remessas e consultar o rastreio publicamente pelo código.

Não há backend real: uma API simulada roda no navegador por meio de um **interceptor funcional do `HttpClient`**, com latência artificial, e os dados são persistidos no **localStorage**.

![Dashboard do RotaLog](docs/screenshot.png)

| Remessas | Detalhes e linha do tempo |
| --- | --- |
| ![Lista de remessas](docs/remessas.png) | ![Detalhes da remessa](docs/detalhes.png) |

| Rastreio público | Mobile |
| --- | --- |
| ![Rastreio público](docs/rastreio.png) | ![Lista no celular](docs/mobile.png) |

## Funcionalidades

- **Dashboard**: indicadores de total, em trânsito, entregues no prazo, atrasadas e ocorrências; gráfico de barras por status, gráfico de rosca com a taxa de pontualidade, remessas por modalidade, lista "Precisam de atenção" e últimas atualizações.
- **Lista de remessas**: código de rastreio, destinatário, destino, modalidade, status, previsão e situação do prazo, com paginação.
- **Filtros na URL**: busca (código, destinatário ou cidade, sem diferenciar acentos), status, modalidade e prazo (*dentro do prazo* / *atrasadas*). O estado fica na query string, então o link pode ser compartilhado e recarregado.
- **Detalhes da remessa**: progresso em etapas, linha do tempo de eventos (mais recente primeiro), dados de origem/destino, previsão e situação do prazo.
- **Atualização simulada de status**: botão "Simular próxima atualização" que avança o fluxo, ou registro manual (incluindo ocorrência com observação), respeitando as transições permitidas.
- **Cálculo de prazo e atraso**: prazo em **dias úteis** conforme a modalidade (expresso, padrão, econômico) e a distância entre regiões de CEP; classificação *no prazo*, *vence em breve*, *atrasada*, *entregue no prazo* e *entregue com atraso*.
- **Cadastro de nova remessa** com formulários reativos e validadores:
  - código de rastreio no padrão Correios (`NX123456789BR`), opcional — se vazio, é gerado;
  - CEP de origem e destino (8 dígitos, com máscara `00000-000`);
  - peso entre 0,1 e 30 kg e UF válida;
  - prévia do prazo estimado em tempo real;
  - código duplicado retorna erro da API simulada.
- **Rastreio público por código**: página para o cliente consultar a encomenda, com validação do formato, códigos de exemplo, URL compartilhável (`/rastreio/:codigo`) e mensagem quando não encontrado.
- **API simulada**: interceptor do `HttpClient` responde a `/api/*` a partir de um backend em memória (classe TypeScript pura, testável sem Angular) com latência de 300–800 ms, exercitando estados de carregamento e erro.
- **Persistência localStorage**: remessas, atualizações de status e tema; botão para restaurar os dados de exemplo.
- **Tema claro/escuro** com preferência salva e detecção da preferência do sistema.
- **Acessível e responsivo**: link "pular para o conteúdo", labels associados, `aria-live` nas notificações, `aria-current` nas etapas, foco visível, tabelas que viram cartões no celular e menu recolhível.

## Stack

- Angular 22 (standalone components, Signals, `computed`, `@if`/`@for`, `inject()`, `input()`)
- TypeScript em modo `strict`
- Angular Router com rotas *lazy* (`loadComponent`) e *component input binding* para parâmetros e query params
- Reactive Forms e `HttpClient` com interceptor funcional
- SCSS com variáveis CSS para os temas; gráficos em SVG/CSS sem dependências
- Vitest (via `@angular/build:unit-test`) com jsdom e ESLint (`angular-eslint`)
- GitHub Actions (lint, testes e build no Node 22)

## Arquitetura

- `core/deadline.ts`: funções puras de dias úteis, estimativa de prazo e situação de atraso.
- `core/mock-backend.ts`: regras de negócio (validação, geração de código, transições de status, filtros) sem dependência do Angular.
- `core/mock-api.interceptor.ts`: traduz requisições `HttpClient` para `/api/*` em chamadas ao backend simulado e aplica a latência (`API_LATENCY`).
- `core/storage.ts`: persistência em `localStorage` (com fallback em memória para testes).
- `core/shipment.store.ts`: estado global em `signal()` com estatísticas derivadas em `computed()`.

## Estrutura de pastas

```
src/app/
├── core/               # modelos, prazos, validadores, backend simulado, interceptor, store, tema, toasts
│   ├── deadline.ts
│   ├── mock-backend.ts
│   ├── mock-api.interceptor.ts
│   ├── shipment.store.ts
│   └── validators.ts
├── layout/             # cabeçalho, menu, tema e notificações
├── shared/             # badges de status/prazo, linha do tempo, gráficos, cabeçalho de página, loading
├── features/
│   ├── dashboard/
│   ├── shipments/      # lista, detalhes e cadastro
│   ├── tracking/       # rastreio público
│   └── not-found/
└── testing/            # providers e helpers de teste
```

## Como rodar

Pré-requisito: Node.js 22.22 ou superior.

```bash
npm install
npm start        # http://localhost:4200
```

Outros comandos:

```bash
npm test         # testes unitários (Vitest, execução única)
npm run lint     # ESLint
npm run build    # build de produção em dist/
```

## Autor

Desenvolvido por [Gustavo Godoy](https://github.com/Godoy94).
