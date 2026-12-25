---
name: verificar
description: Use ao terminar uma feature/refatoração (ou antes de entregar) para conferir se o trabalho "está de pé" — verificação determinística em fases (build, tipos, lint, testes+cobertura, segurança/segredos+dependências, a11y/SEO quando aplicável, diff) com relatório PASS/FAIL. Trigger keywords: verificar, verificação, rodar testes, lint, type-check, está pronto, quality gate.
---

# Verificar — verificação determinística

Confere se o trabalho está **de pé** antes de considerar "pronto". É o passo
*determinístico* (máquina verifica); o `revisor` é o *semântico* (juízo). Rode
**este primeiro**.

## Fases

1. **Build** — o projeto compila/roda? Se falhar, **PARE** e corrija.
2. **Type-check** — ferramenta do stack (ex.: Python `mypy`; TS `tsc --noEmit`).
3. **Lint** — ferramenta do stack (ex.: Python `ruff`; JS `eslint`).
4. **Testes + cobertura** — rodar (ex.: `pytest --cov`); reportar **X/Y** e **%**.
5. **Segurança** — varredura de segredos no código (`sk-`, `api_key`, `.env`
   versionado) + audit de dependências (`npm audit` / `pip-audit`) e SAST se
   configurado (ex.: `bandit`, `semgrep`).
6. **A11y / SEO** *(se houver front-end e ferramenta configurada)* — rodar
   checagem automatizada (ex.: axe / Lighthouse) quando aplicável.
7. **Diff** — `git diff --stat`; revisar o que mudou (mudança indevida? edge
   case faltando?).

## Relatório

```
VERIFICAÇÃO
Build:      PASS/FAIL
Tipos:      PASS/FAIL (N erros)
Lint:       PASS/FAIL (N avisos)
Testes:     PASS/FAIL (X/Y, Z%)
Segurança:  PASS/FAIL (segredos: N, vuln: M, SAST: K/N/A)
A11y/SEO:   PASS/FAIL/N/A
Diff:       N arquivos
Veredito:   PRONTO / NÃO PRONTO
A corrigir: ...
```

## Regras

- **Adapte as ferramentas ao stack** do projeto (descubra no `pyproject.toml` /
  `package.json`). Se não houver ferramenta definida, é hora de definir (Fase 6).
- **Critério de segurança:** `FAIL` se houver segredo exposto (> 0),
  vulnerabilidade alta/crítica em dependência ou alerta crítico de SAST.
  Vulnerabilidades baixas/moderadas são reportadas como aviso; se audit/SAST ou
  A11y/SEO não estiverem configurados (ou offline/não aplicável), reporte `N/A`
  explicitando o motivo.
- **Não invente**: reporte o que **rodou** de verdade.
- É o "definition of done" técnico do *Fluxo por Feature*.
