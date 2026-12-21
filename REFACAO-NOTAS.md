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


## Auditoria de design 21/12/2026

### Achados e ajustes
- **Numeração na topbar (removida).** `App.tsx` renderizava índice mono `01`–`05` (`.idx`) e contadores `.count` (ordens abertas, estoque baixo) nos itens da topnav. Removidos junto com o CSS órfão (`.topnav-item .idx`, `.idx` ativo, `.count`; nenhum outro uso). Fila de ordens e estoque baixo já vivem nas telas Ordens e Estoque; sem ponto de status substituto. Medição (Chromium, 1300/1241/985 px): bloco de abas de 584 px para 466 px; folga entre abas e busca de 0 px para 65/6/110 px (antes a marca era espremida).
- **Rótulo "Gestão" da topnav** passou para i18n (`management`: Gestão / Management / Gestión); o agrupamento interno (`group: "Gestão"`) não mudou.
- **Checkbox nativo cru (substituído).** Novo `Checkbox` em `components.tsx`, usado em "Enviar também por e-mail" (`order-modals.tsx`) e "Ativo" do mecânico (`panels-team.tsx`); style inline removido. Escolha: `<input type="checkbox">` real oculto (clip de 1 px) + caixa desenhada irmã (`.check-box`). Justificativa: o input nativo mantém role `checkbox`, `aria-checked` implícito, Espaço, clique no rótulo e foco sem JS extra; um `button role=checkbox` exigiria reimplementar tudo isso. Caixa de 20 px com raio da casa, check Lucide que se desenha por `stroke-dashoffset` (160 ms), hover, `:focus-visible` com anel `--link`, disabled, marcado em vermelho sinal; linha inteira com 40 px de altura como alvo de toque.
- **Tooltip nativo (`title=`) trocado** em `language-picker.tsx` por tooltip próprio via `data-tip` (grafite, mono 11 px, raio da casa): hover com 350 ms de atraso e `:focus-visible` imediato; `aria-label` preservado; oculto com o menu aberto. Nenhum `title=` HTML sobra em `web/src` (o e2e afirma `[title]` = 0 na landing).
- **Estados completos.** Botões: `:disabled` sem hover/press, `cursor: not-allowed`, primário desativado em aço; `aria-busy` com cursor de progresso; `icon-btn:disabled`. Inputs/textarea: hover, foco com borda `--link`, `:disabled`/`readonly`. Select/seletor de data: hover, `:focus-visible`, disabled, `aria-invalid`. Opções de select/menu/idioma/dia do calendário: `:focus-visible` com anel interno, disabled, dia selecionado com hover próprio. Toast: ação com hover.
- **Envio sem clique duplo.** Novo `SubmitButton` trava o botão primário enquanto a chamada roda; aplicado nos 13 botões de envio dos modais e painéis (cadastros, agenda, nova ordem, itens/pagamento/cobrança da ordem, link do orçamento, loja e plano).
- **Erro de campo.** `Field` aceita `error` (`.field-error`, `role="alert"`) e `Select` aceita `invalid` (`aria-invalid`). Ligado ao único caso de validação simples no cliente: nova ordem sem veículo (antes virava `error-box`); limpa ao escolher.
- **Decoração nativa.** `appearance: none` em input/textarea, cancelar do `type=search`, revelar/limpar do Edge, autofill sem pintura do navegador (claro e na busca escura), placeholder na cor `--steel-400`.

### Decisão de colapso
Sem toggle de recolher na topbar desktop. Ela já colapsa por largura (busca e nome da oficina somem até 1240 px, topnav some até 980 px e entra a barra inferior; Gestão e conta já são menus). A barra é baixa (52 px) e o balcão precisa de destinos, busca e "Nova ordem" sempre à mão; recolher custaria um clique em cada troca de tela, sem ganho de espaço útil.

### Inventário de controles conferidos
Conferidos com foco/hover/disabled/erro onde cabem: `.btn` (primary/ghost/danger/small), `icon-btn`, input, textarea, `Select`, `Menu`, `menu-pop`/`menu-item`, user-chip, `LanguagePicker`, `Modal`, `Toast`, `DateTimeField` (calendário e horário), `PhotoField` (input file oculto atrás de botão próprio), `Checkbox` (novo), tooltip (novo). Ausências registradas, sem controle inventado: radio, switch, select nativo, date/time nativos, abas/segmented (a navegação é a topnav) e slider não existem no produto.
Resíduo: a alça de redimensionar do `textarea` (`resize: vertical`) é do navegador; mantida por função (queixa do cliente), sem controle próprio equivalente.

### Animação nova: carimbo de status
Ao mudar o status da ordem no inspetor (começar, marcar pronta, entregar, aprovar), o chip assenta como carimbo de oficina: `scale(1.15) rotate(-2deg)` e opacidade 0,35 para o estado final em 240 ms, `cubic-bezier(0.2, 0.8, 0.2, 1)`, só `transform` e `opacity`. Dispara só em mudança real de status: `StatusChip` com `stamp` guarda o último status num ref e ignora a montagem; trocar de ordem remonta o inspetor (`key={order.id}`) e não carimba. `prefers-reduced-motion`: sem animação, troca direta (regra própria e a global). Verificado em Chromium: ao abrir e ao trocar de ordem 0 chips carimbados; após "Começar o serviço" o chip recebe `status-stamp 0.24s`; com `reducedMotion: "reduce"` `animation-name` é `none`.
Referência de padrão: 60fps.design, microinterações táteis de confirmação (carimbo/assentar); extraí o padrão (escala levemente acima, rotação curta, easing firme), sem copiar código nem interface. Não repete as animações anteriores do Vekaro (ticket por estações, placa decodificando, CTA magnético, holofote do pátio).
