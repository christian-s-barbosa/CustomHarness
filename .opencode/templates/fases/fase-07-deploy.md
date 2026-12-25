# Fase 7 — Implementação / Deploy

**Objetivo:** colocar o resultado em produção — hospedagem, **CD → PROD**,
variáveis de ambiente e secrets, release e operação.

## Seções

**Ambiente de produção**
- hospedagem (VPS/cloud), topologia real — materializa a decisão de topologia da Fase 3.

**CD → PROD**
- pipeline de release: do HML validado (Fase 6) → prod; deploy com gate; **rollback**.

**Secrets e variáveis de ambiente**
| Secret/env | Onde vive | Como é gerido | Status | Origem |
> Regra dura: nunca versionado, via env vars / secrets manager (rastreia o RNF de Segurança).

**Hardening e segurança em produção**
- TLS/HTTPS obrigatório, headers de segurança (CSP, HSTS, X-Frame-Options, etc.), CORS restrito, firewall/rate limiting e menor privilégio nas credenciais de infra (materializa a Arquitetura de Segurança da Fase 3).

**Release**
- versionamento (semver), tags, changelog, procedimento de rollback.

**Monitoramento / operação**
- logs (sem PII/segredos), métricas, alertas (incluindo segurança/anomalias), health check, backup (rastreia os RNF de Disponibilidade/Durabilidade/Segurança).

## Definição de pronto

- [ ] produção no ar, topologia da Fase 3 materializada
- [ ] CD → PROD funcionando (release + rollback testado)
- [ ] secrets/env vars geridos fora do código (nada versionado)
- [ ] hardening e controles de segurança da Fase 3 aplicados em produção
- [ ] monitoramento + alertas + backup configurados
- [ ] todo item com Origem rastreável (rigor)
- [ ] nenhum item sem suporte na auditoria (rigor)
- [ ] usuário validou item a item (rigor)
