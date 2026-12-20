# Refação Vekaro — notas

Data: 2026-12-20. Base mantida: aço/gunmetal. Nome, regras de negócio, preços e funcionalidades preservados.

## Decisões

| Ponto | Antes | Depois |
|---|---|---|
| Logo | SVG artesanal (sextavado + V) | `Gauge` do `lucide-react` em placa grafite `#1A2026`, canto 4px, ícone branco. Favicon `web/public/favicon.svg` gerado do mesmo pacote por `scripts/make-favicon.mjs` |
| Acento | Amarelo `#F2B300` + faixa amarela/preta no hero | Vermelho sinal `#C62F2F` (branco sobre ele: ~5,6:1), só ação primária e item ativo; `#FF7068` sobre gunmetal para foco/índice ativo. Sem faixa hazard, sem CTA chanfrado |
| Tipografia | Barlow Condensed caixa alta | Archivo Variable (`@fontsource-variable/archivo`) 500/600, tracking −0,02em nos títulos grandes, sem `text-transform`; IBM Plex Sans na UI; IBM Plex Mono em placa, OS, status e cabeçalhos |
| Status | `in_progress`/`awaiting_approval` com ponto do acento | Azul-link e âmbar escuro, para o vermelho não parecer erro |
| Badges da barra, selo "demonstração", marcadores dos planos | acento | neutros (aço) |
| Landing | régua de boxes | Mantida a planta/prova, integrada a: **Caminho da ordem** (ticket que percorre entrada → box → aprovação → entrega na rolagem), placa que decodifica (`DecryptedText`), holofote do ponteiro em boxes e planos, CTA magnético leve. CSS/JS próprios em `web/src/landing-motion.tsx`; só `transform`/`opacity`; progresso vai para variável CSS (sem re-render por frame); `prefers-reduced-motion` vira lista estática |

Referências: padrão DecryptedText (react-bits), spotlight de cartão por `--mx/--my`, `position: sticky` com progresso por `getBoundingClientRect` — implementados localmente, sem dependência nova além do Archivo.

## Fechamento sistêmico — dores encontradas e corrigidas

1. **Agenda não era ligada à ordem.** `appointments.order_id` existia no schema e nunca era gravado; cancelar/entregar a ordem não mexia na agenda. Agora o agendamento aceita `orderId` (validado: mesma oficina e mesmo veículo), cancelar a ordem cancela os agendamentos `booked`, entregar marca `done` (libera box/mecânico).
2. **Não havia como remarcar.** Novo `PUT /api/appointments/:id` com a mesma checagem de conflito (ignorando o próprio) e 404 para agendamento encerrado. UI: ação "Remarcar" no menu da linha; modal de agendamento com seletor de ordem aberta do veículo.
3. **Bug de UI:** `createSignal` ficava no `App`; depois de clicar "Nova ordem" na barra, toda volta para a tela Ordens reabria o modal. Troquei por `createRequested` + `onCreateHandled` (consumido uma vez). Descoberto pelo e2e novo.

## Jornada conferida (evidência)

landing → cadastro/acesso → primeiro uso → operação → cobrança → relatório → conta/sair/voltar, com dados criados no fluxo (não seed):

| Etapa | Cobertura |
|---|---|
| Landing → Abrir oficina → registro | e2e |
| Criar cliente, veículo, peça, mecânico, box | e2e + vitest (`shop()` cria pela API) |
| Ordem usando veículo criado; mão de obra + peça do estoque | e2e + vitest |
| Orçamento por link público e aprovação | e2e + vitest |
| Início do serviço baixa estoque (6→4) | e2e + vitest |
| Cobrança parcial, recibo, entrega | e2e + vitest |
| Agenda ligada à ordem, remarcar | e2e (UI) + vitest |
| Cancelar ordem: devolve peça (2→4) e some da agenda | e2e (agenda) + vitest (estoque + agenda) |
| Entregar: agendamento vira `done` e não bloqueia box | vitest |
| Relatório do mês | e2e |
| Sair e entrar de novo; dados continuam | e2e |

Novo teste de integração: "entidades criadas no fluxo valem em ordem, estoque, agenda e cobrança; cancelar e concluir encerram a agenda".

## QA executado

- `npm run check` (tsc servidor + web, eslint, prettier): verde.
- `npm test`: 14/14 (inclui o novo).
- `npm run test:e2e`: 1/1 (fluxo estendido: segunda ordem, agenda, remarcar, cancelar, sair/entrar). `actionTimeout: 15000` adicionado ao `playwright.config.ts` para um passo travado falhar com a linha em vez de estourar os 90 s.
- `npm run build`: verde.
- `npm run screenshots`: 14 capturas, `overflow=false` e 0 erros de página em todas; conferi à mão landing 1440/390, caminho da ordem, planta, ordens e agenda. Novas: `landing-ticket-1440.png`, `landing-planta-1440.png`.
- Reduced motion verificado em Chromium com `reducedMotion: "reduce"`: seção do caminho vira altura automática, sem overflow.
- Resíduos: `grep` por amarelo `#f2b300`, Barlow, violeta/Inter nos fontes e READMEs: só restam listas de "anti-padrão" em `projeto.json`.

## Checklist

- [x] Logo por pacote (lucide-react), favicon idem, sem SVG artesanal
- [x] Vermelho sinal sóbrio, sem hazard
- [x] Archivo 500/600 sem caixa alta forçada; mono mantida
- [x] Landing: ticket por estações, placa decodificando, spotlight, CTA magnético, reduced-motion
- [x] README.md / .pt-BR / .es com identidade e capturas novas
- [x] Jornada sistêmica com dado criado no fluxo + correções
- [x] check/test/build/e2e verdes; capturas regeneradas
- [x] Commit local em `main`, sem push nem deploy

## Riscos e pendências

- Contraste do vermelho sobre gunmetal depende da variante clara `#FF7068`; se surgir novo componente escuro, usar `--signal-lit`.
- Remarcar pela UI altera serviço/box/mecânico/horário; o horário foi coberto no vitest, no e2e só o texto do serviço (o seletor de data é componente próprio).
- `capturas/` está no `.gitignore` mas já era rastreada; as duas capturas novas foram adicionadas com `-f`.
