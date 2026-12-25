# Fase 3 — Arquitetura

**Objetivo:** decisões técnicas de alto nível — stack, camadas, topologia,
contratos, **arquitetura de UI/UX, acessibilidade e SEO** e **arquitetura de
segurança** — cada decisão com o porquê. **Aqui a tecnologia entra.**

**Formato:** escolhido no início da fase, por contexto. Opções:
- `just-enough` — projeto pequeno/protótipo, poucas decisões.
- `adr` — muitas decisões técnicas, foco no porquê (favorito p/ estudo).
- `c4` — vários componentes/integrações, precisa do mapa.

> Os formatos não são mutuamente exclusivos (ex.: `adr` + um diagrama C4).

## Seções comuns (os 3 formatos)

**Restrições (inputs das fases 1–2)**
| Restrição | Tipo | Origem (fase/PQ) | Impacto |

**Topologia / onde roda** (obrigatório, 1 nível)
- onde roda (VPS/cloud/serverless/on-prem), containers/processos, como se comunicam.

**Estratégia de ambientes**
- dev / hml / prod, e para que cada um serve.

**Arquitetura de UI/UX, Acessibilidade e SEO** *(obrigatório; cada subdimensão pode ser marcada como `Não aplicável` com justificativa — ex.: app autenticado/desktop tem UI/UX e Acessibilidade, mas SEO é `Não aplicável`; CLI/lib/API interna marca as três)*
| Dimensão | Decisão arquitetural | Impacto técnico / Restrição | Rastreia (RNF/PQ) | Status | Origem |
|----------|----------------------|-----------------------------|-------------------|--------|--------|

- **UI/UX:** estratégia de responsividade/layout, fundação do design system (tokens/`DESIGN.md`), navegação/estado e performance percebida (Core Web Vitals).
- **Acessibilidade:** alvo WCAG (ex.: AA), estrutura semântica/landmarks, gestão de foco/teclado, suporte a leitores de tela e contraste/i18n.
- **SEO:** estratégia de renderização (SSR/SSG/ISR vs CSR), arquitetura de URLs/rotas canônicas, metadados dinâmicos (title/meta/OpenGraph), dados estruturados (JSON-LD/Schema.org), `sitemap.xml`/`robots.txt` e orçamento de performance (LCP/CLS/INP).

**Arquitetura de Segurança** *(obrigatório — ajustar o rigor ao risco e à exposição do projeto; em projetos `just-enough`/locais ou de estudo sem exposição externa, basta um resumo mínimo cobrindo validação de entrada, segredos e dependências)*

*Superfície de ataque e ameaças (threat modeling leve — ex.: STRIDE):*
| Ameaça / Vetor | Ativo / Fronteira | Mitigação arquitetural | Rastreia (RNF/PQ) | Status | Origem |
|----------------|-------------------|------------------------|-------------------|--------|--------|

*Controles estruturais:*
| Área | Decisão / Controle | Rastreia (RNF/PQ) | Status | Origem |
|------|--------------------|-------------------|--------|--------|

- **AuthN / AuthZ:** mecanismo de autenticação, gestão de sessão/tokens, modelo de permissões e menor privilégio.
- **Proteção de dados e privacidade:** criptografia em trânsito (TLS) e em repouso, tratamento de dados sensíveis/PII (ex.: LGPD) e política de logs (sem vazar segredos/PII).
- **Fronteiras de entrada e rede:** validação/sanitização nas bordas, CORS, CSP/headers de segurança, rate limiting e defesas contra OWASP Top 10 aplicáveis.
- **Secrets e cadeia de suprimentos:** estratégia de gestão de segredos (fora do código/repo) e política de auditoria/atualização de dependências.

## Formatos

### `just-enough`
```
## Stack
| Item | Escolha | Justificativa (1 linha) | Rastreia (PQ) | Status | Origem |

## Estrutura do projeto
<árvore de pastas/módulos>

## Decisões-chave (2–3)
- <decisão> — <1 linha do porquê>

## Riscos e pendências
```

### `adr`
```
## Visão geral
<1 parágrafo do sistema>

## Decisões de Arquitetura (ADRs)
### ADR-01 — <título>
- Contexto: <problema/restrição que motiva>
- Decisão: <o que foi escolhido>
- Descartou: <alternativas>
- Motivo: <por quê, com trade-offs>
- Rastreia: <← PQ-xx / restrição que resolve>

## Stack (resumo)
| Item | Escolha | Rastreia (ADR/PQ) | Status | Origem |

## Componentes (breve)
- <camadas/módulos principais>

## Riscos e pendências
```

### `c4`
```
## Nível 1 — Contexto do sistema
<quem usa + com o que conversa> + diagrama Mermaid

## Nível 2 — Containers
<peças maiores: web, api, banco, worker> + diagrama Mermaid

## Nível 3 — Componentes (opcional)

## Decisões-chave (ADR resumido)
- <decisão> — <porquê em 1–2 linhas>

## Stack
| Item | Escolha | Justificativa | Rastreia (PQ) | Status | Origem |

## Riscos e pendências
```

## Definição de pronto

- [ ] restrições das fases 1–2 listadas com origem
- [ ] topologia definida (onde roda)
- [ ] estratégia de ambientes (dev/hml/prod) definida
- [ ] arquitetura de UI/UX, acessibilidade e SEO definida (cada dimensão aplicável coberta; as demais marcadas como `Não aplicável` com justificativa)
- [ ] arquitetura de segurança definida (ameaças/mitigações, AuthN/AuthZ, proteção de dados, fronteiras e estratégia de secrets)
- [ ] PQs de tecnologia vindas das fases 1–2 resolvidas (ou explicitamente reabertas)
- [ ] formato escolhido preenchido (stack/ADR/diagramas conforme o caso)
- [ ] todo item com Origem rastreável (rigor)
- [ ] nenhum item sem suporte na auditoria (rigor)
- [ ] usuário validou item a item (rigor)
