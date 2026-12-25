---
name: eng-studio
description: Use para abrir, popular ou sincronizar o EngStudio (bancada visual HTML interativa com canvas C4/fluxos/ERD, APIs/DTOs, protótipos de telas HTML, notas e chat ao vivo com a CLI) para qualquer projeto do workspace. Trigger keywords: eng-studio, studio, telas html, protótipo html, wireframe visual, canvas arquitetura, abrir eng-studio.
---

# EngStudio — bancada visual interativa (multi-projeto)

Ferramenta visual única do workspace em `eng-studio/` (raiz do workspace,
sem duplicar o servidor em cada projeto). Complementa os documentos Markdown
do vault (`doc/vault/`) com diagramas interativos, revisão de APIs/DTOs e
protótipos HTML navegáveis das telas.

> **Fonte da verdade:** as decisões validadas e o rigor (`Status`/`Origem`)
> continuam vivendo em `doc/vault/`. O `eng-studio` é a **camada visual e
> interativa** para explorar, prototipar telas HTML e revisar em tempo real.

## Onde ficam os dados por projeto

Cada projeto guarda apenas seus dados em `<projeto>/doc/eng-studio/`:

```
<projeto>/doc/eng-studio/
├── stages.json            # manifesto das etapas ativas, presets e status
├── data/
│   ├── requirements.json  # RF, RNF (incl. Segurança, A11y, SEO), RN e fora de escopo
│   ├── flows.json         # canvas de fluxos principais e de exceção
│   ├── architecture.json  # canvas C4 + ADRs + painéis uxSeo (D-14) e security (D-15)
│   ├── data-model.json    # canvas ERD / tabelas / buckets
│   ├── api-contracts.json # rotas HTTP/SSR/SSE, DTOs e códigos de erro
│   ├── wireframes.json    # mapa de telas (com `htmlFile` opcional -> /screens/*.html)
│   ├── execution.json     # kanban de tarefas e cobertura de testes
│   └── chat.json          # histórico do chat ao vivo navegador ↔ CLI
└── screens/               # protótipos HTML estilizados (ex.: home.html, admin.html)
    └── *.html
```

## Como rodar

1. **Subir o servidor para um projeto específico (a partir da raiz do workspace):**
   ```powershell
   node .\eng-studio\server.js --project <NomeDoProjeto> --port 3737
   ```
   *(Também aceita `--data-dir <caminho>` ou sem flags para abrir o exemplo padrão.)*
2. **Ouvir mensagens do Chat CLI / Notas (opcional):**
   ```powershell
   node .\eng-studio\wait-inbox.js --project <NomeDoProjeto>
   ```
3. **Abrir no navegador:** `http://localhost:3737`.

## Protótipos HTML de telas (`/screens/*.html`)

- Em `data/wireframes.json`, cada nó de tela pode declarar `"htmlFile": "/screens/<tela>.html"`.
- Quando `htmlFile` está presente, a aba **Protótipo Gerado** carrega o HTML real
  (usando os tokens do `DESIGN.md` do projeto, com suporte a Dark/Light e botões
  que navegam entre telas via `window.parent.postMessage({ type: 'wf-nav', screenId }, '*')`).
- Sem `htmlFile`, o EngStudio gera automaticamente o wireframe a partir de `blocks`.

## Regras

- Nunca duplicar `server.js`, `assets/` ou `pages/` dentro dos projetos — apenas
  `doc/eng-studio/` vai para o git de cada projeto (exceto `.inbox-signal.json` e `.cli-state.json`).
- Sempre refletir no `doc/vault/` qualquer decisão fechada no navegador antes de validar a fase.
