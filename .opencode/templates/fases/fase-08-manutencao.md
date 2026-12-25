# Fase 8 — Manutenção (contínua)

**Objetivo:** corrigir e evoluir com base no uso e no feedback, voltando às
fases anteriores quando necessário. É contínua — a "Definição de pronto" aqui
significa *sistema saudável*, não *fase concluída*.

## Seções

**Correções (bugs)**
Os bugs usam o esquema **misto**: **grandes/médios** viram nota própria em
`doc/vault/bugs/<slug>.md`; **menores** vão no lote `doc/vault/bugs/menores-YYYY_MM.md`.
Aqui, apenas referencie:
| Bug | Rastreia ([[bugs/...]]) | Status |
|-----|-------------------------|--------|

**Evoluções (melhorias)**
| Evolução | Motivo (feedback) | Volta à fase? | Status | Origem |
> ex.: "adicionar busca" → volta à Fase 1 (Requisitos). O ciclo fecha (ida e volta).

**Changelog**
- versão → mudanças (semver, ligado ao release da Fase 7).

**Débito técnico**
| Débito | Impacto | Prioridade | Origem |

**Saúde do sistema (feedback)**
- métricas de uso, erros, feedback de usuário (rastreia o monitoramento da Fase 7).

**Segurança contínua (dependências e CVEs)**
- revisão periódica de vulnerabilidades em dependências (audit/Dependabot), rotação de secrets e resposta a incidentes/CVEs.

## Definição de pronto (estado saudável)

- [ ] bugs conhecidos registrados e priorizados
- [ ] evoluções rastreadas ao feedback (e à fase de origem)
- [ ] changelog atualizado
- [ ] débito técnico visível e priorizado
- [ ] dependências e alertas de segurança (CVEs) revisados periodicamente
- [ ] todo item com Origem rastreável (rigor)
- [ ] nenhum item sem suporte na auditoria (rigor)
- [ ] usuário validou item a item (rigor)
