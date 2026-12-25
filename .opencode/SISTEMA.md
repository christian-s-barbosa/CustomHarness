# O sistema — manifesto e decisões

> O "porquê" do sistema. Os `00-visao-geral` documentam o *o quê/como*; este
> arquivo guarda as **razões** das escolhas — pro futuro-você evoluir sem perder
> o contexto original.

## Por que ele existe

Guiar o desenvolvimento e o estudo **assistidos por IA** com **rigor**, e
consolidar tudo numa **base de conhecimento** que vire um RAG pessoal (o
`personalrag` indexaria esse corpo).

O problema-raiz: **IA alucina** e interpreta requisitos de formas diferentes.
O sistema reduz esse espaço com **spec**, **rigor** e **rastreabilidade**.

## Princípios

1. **Fontes da verdade únicas** — molde canônico em `.opencode/templates/`, não
   duplicado nos agentes.
2. **Derivar, não manter à mão** — o que dá pra calcular, se calcula.
3. **Rastreabilidade mecânica** — links, não texto de confiança.
4. **Estrutura dirigida pelas consultas** — organiza pelo que se vai perguntar.
5. **RAG-friendly** — frontmatter, headings, sem duplicação.

## Decisões (ADR)

### D-01 — Rigor em 4 camadas (antes da automação)
- **Contexto:** instrução "soft" ("não invente") falha na prática.
- **Decisão:** contrato de escrita (`Status`/`Origem`), confirmação de paráfrase,
  auditoria de rastreabilidade, gate humano.
- **Descartou:** confiar só no prompt.
- **Motivo:** instrução não é mecânica; precisa de estrutura + verificação.

### D-02 — Event-sourcing (estado é derivado)
- **Contexto:** manter a matriz/estado à mão duplicava e divergia.
- **Decisão:** o log (observações/avaliações) é a fonte; o estado é **calculado**
  (`recalcular-estado.py`).
- **Descartou:** editar o `estado-atual` manualmente.
- **Motivo:** menos cerimônia; o estado nunca fica desatualizado.

### D-03 — Centrar no conceito (script + backlinks)
- **Contexto:** a info de um conceito ficava espalhada (dicionário, matriz, destilado).
- **Decisão:** uma **nota por conceito** — definição/sinônimos/pré-requisitos
  (manual) + nível/evidências (derivados pelo script); sessões usam `[[conceito]]`.
- **Motivo:** "o que sei sobre X?" vira uma nota só; chunk autocontido pro RAG.

### D-04 — Proveniência por links, não coluna de texto
- **Decisão:** a coluna `Origem` é um `[[link]]`, não texto livre.
- **Motivo:** a rastreabilidade vira **mecânica** (grafo do Obsidian), não confiança.

### D-05 — Dois tipos: `estudo` e `desenvolvimento`
- **Decisão:** mentor (ensina) vs engenheiro (entrega); `base.md` + `modo-*.md`.
- **Motivo:** papéis diferentes; e a base única acaba com a dupla manutenção.

### D-06 — Vault do projeto + vault do orquestrador
- **Decisão:** cada projeto **autocontido** (`doc/vault/`); o orquestrador tem um
  vault global que consolida via `sync`.
- **Motivo:** documentação junto do projeto + visão global (habilidade é do aluno).

### D-07 — Escalas Bloom (conceito) + Dreyfus (global)
- **Decisão:** Bloom mede profundidade por conceito; Dreyfus, o estágio geral.
- **Descartou:** autonomia 1–5 sozinha (não mede profundidade).
- **Motivo:** "saber fazer" ≠ "saber que sabe"; queríamos profundidade.

### D-08 — Progressão em 3 partes
- **Decisão:** Observabilidade (fatos) → Avaliação (medida) → Progressão (ação).
- **Motivo:** **separar fatos de juízo de ação**; misturar contamina a medida.

### D-09 — SDD: spec viva por feature
- **Decisão:** cada feature tem `specs/<feature>.md` (Spec + Plano + Tarefas).
- **Descartou:** só fases macro.
- **Motivo:** spec é contrato antes do código (corta alucinação); o **histórico da
  spec** vira a trajetória.

### D-10 — `historico/` invertida (datas primeiro)
- **Decisão:** `historico/YYYY/mm/<tipo>/`.
- **Motivo:** a **linha do tempo vem de graça** (abre o mês, vê tudo).

### D-11 — Estudo e dev juntos na pasta `progresso/`, separados por sufixo
- **Decisão:** `progresso/YYYY_mm_dd_prog.md` (estudo) e `_dev.md` (dev).
- **Motivo:** mesmo papel (registro da sessão); evitar dois nomes parecidos
  (`progresso`/`andamento`).

### D-12 — Bugs mistos; patterns para reuso
- **Decisão:** bug grande/médio = nota; menor = lote mensal. Solução reutilizável
  = `patterns/`.
- **Motivo:** separar **conserto pontual** de **solução repetível**.

### D-13 — Glossário (vocabulário controlado)
- **Decisão:** nome canônico + sinônimos; `conceitos/<nome>.md` + `_glossario.md`.
- **Motivo:** sem ele o mesmo conceito vira 3 na matriz (`mutável`/`mutability`).

### D-14 — UI/UX, Acessibilidade e SEO explícitos na Arquitetura (mantendo 8 fases)
- **Contexto:** UX estava na Fase 2 e UI/Acessibilidade na Fase 4, deixando decisões
  arquiteturais (renderização SSR/SSG/CSR, rotas canônicas, metadados, estrutura
  WCAG, fundação de design system e Core Web Vitals) sem dono na Fase 3, e SEO
  fora do processo.
- **Decisão:** incluir seção obrigatória de **Arquitetura de UI/UX, Acessibilidade
  e SEO** na Fase 3 (com `Não aplicável` justificado por subdimensão quando não
  aplicável) e adicionar `SEO` como categoria de RNF fluindo pelas Fases 1, 2, 3,
  4 e 6.
- **Descartou:** criar uma 9ª fase separada (aumentaria cerimônia e fragmentaria
  decisões acopladas à stack).
- **Motivo:** manter as 8 fases coesas e decidir cedo o que impacta stack e layout.

### D-15 — Segurança na Arquitetura + trilha transversal e gates
- **Contexto:** segurança aparecia apenas como categoria de RNF, secrets no deploy
  e varredura simples no `verificar`, sem modelagem de ameaças nem verificação
  contínua.
- **Decisão:** adicionar seção obrigatória de **Arquitetura de Segurança** na
  Fase 3 (threat modeling leve, AuthN/AuthZ, dados/LGPD, fronteiras e secrets),
  propagar controles pelas Fases 1–8 e incluir segurança nos gates de `verificar`
  (segredos + audit de dependências/SAST) e `revisor` (critério no rubric).
- **Descartou:** fase isolada só no fim (segurança tardia gera retrabalho).
- **Motivo:** security by design desde a arquitetura com verificação mecânica e
  semântica por feature.

### D-16 — EngStudio como bancada visual multi-projeto (telas HTML + diagramas)
- **Contexto:** ler apenas Markdown denso dificulta validar visualmente fluxos,
  arquitetura, contratos e principalmente a aparência/navegação das telas antes
  da Fase 5.
- **Decisão:** promover `eng-studio/` para ferramenta canônica única do workspace
  (skill `eng-studio`), parametrizada por `--project <Nome>` lendo dados isolados
  em `<projeto>/doc/eng-studio/` (`stages.json`, `data/*.json` e protótipos
  reais em `screens/*.html`), mantendo `doc/vault/` como fonte da verdade do
  protocolo de rigor.
- **Descartou:** duplicar `server.js`/UI em cada projeto ou substituir o vault
  Markdown por JSONs.
- **Motivo:** visualização interativa e validação precoce de telas HTML com
  fonte única de código do estúdio e rastreabilidade preservada no vault.

## O que ainda é dúvida

- **Cerimônia:** o custo por sessão ainda pode ser alto.
- **Rigor documental ainda é "soft":** `verificar` e `revisor` cobrem entregas
  por feature, mas a auditoria de `Origem`/`Status` nas fases ainda depende de
  disciplina do agente.
- **Ainda não testado** de ponta a ponta; e falta migrar os projetos antigos.
