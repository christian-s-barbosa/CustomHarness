# Fase 6 — Testes de Qualidade

**Objetivo:** definir e executar a estratégia de testes + ferramentas de
qualidade até virar critério de "pronto". Aqui entram o **CD → HML**, os
**testes de acessibilidade**, **auditoria de SEO** e **testes de segurança**.

## Seções

**Estratégia de testes** — a pirâmide:
- unitários (base, muitos) → integração (meio) → e2e (topo, poucos).

**Matriz de testes**
| Teste | Tipo | RF/RNF coberto | Ferramenta | Status | Origem |

**Ferramentas de qualidade**
| Ferramenta | O que faz | Config | Status | Origem |
> lint, type-check, coverage, etc.

**Testes de acessibilidade** *(se aplicável)* — rastreados ao RNF de Acessibilidade da Fase 1:
- automatizado (axe / Lighthouse) + manual (teclado, leitor de tela).

**Testes de SEO e performance (Core Web Vitals)** *(se aplicável)* — rastreados ao RNF de SEO/Desempenho:
- Lighthouse (SEO + Performance), validação de metadados/OpenGraph, `robots.txt`/`sitemap.xml`, links canônicos e dados estruturados (Schema.org).

**Testes e auditoria de segurança** — rastreados ao RNF de Segurança e à Arquitetura de Segurança (Fase 3):
- automatizado: audit de dependências (`npm audit`, `pip-audit`, etc.), SAST/linters de segurança (ex.: `bandit`, `semgrep`) e varredura de segredos;
- funcional/manual: validação de autenticação/autorização (acesso negado), entradas maliciosas e revisão de headers/CORS/CSP (em HML).

**CD → HML (homologação)**
- ambiente de staging, testes de integração/e2e em hml, *secrets de hml*.

## Definição de pronto

- [ ] estratégia de testes definida (pirâmide)
- [ ] ferramentas de qualidade configuradas (lint + type-check + coverage)
- [ ] testes de acessibilidade definidos (auto + manual, se aplicável), rastreados ao RNF
- [ ] testes de SEO e Core Web Vitals definidos (se aplicável), rastreados ao RNF
- [ ] testes e auditoria de segurança definidos (audit de dependências, SAST/segredos e testes funcionais), rastreados à Fase 3
- [ ] CD → HML configurado (se aplicável)
- [ ] critérios de "pronto" atingidos (testes passando)
- [ ] todo item com Origem rastreável (rigor)
- [ ] nenhum item sem suporte na auditoria (rigor)
- [ ] usuário validou item a item (rigor)
