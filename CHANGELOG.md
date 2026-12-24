# Changelog

## 2026-12-24

- Correções: o prazo prometido deslocava o fuso a cada salvamento; valor digitado com ponto era multiplicado por 100; busca por placa com hífen e por nome sem acento não encontrava; agendamentos além de 14 dias ficavam invisíveis; janelas abertas pelo inspetor ficavam sob a barra de topo; mecânico inativo aparecia como "Cancelada".
- Máscaras de telefone, CPF/CNPJ (com conferência dos dígitos), placa, valores, quilometragem e quantidade.
- Avisos unificados, confirmação própria para apagar, cancelar e remover, Esc por camada e foco preso nas janelas.
- Filtros de ordens por mecânico, período e saldo; navegação e filtros na agenda; conclusão de agendamento; confirmação de Pix recebido; impressão da ordem; exportação CSV; exclusão de veículo e peça sem histórico.
- Seleções sem cadastro (veículo, dono, peça, mecânico, box, ordem) oferecem o cadastro na própria janela e já selecionam o item novo; e-mail ausente no orçamento também.
- Equipe e boxes, e Plano, separados em abas.
- Correções: apagar um box travava o salvamento das ordens ligadas a ele; os seletores paravam em 300 registros; Tab escapava da janela de cima quando havia duas abertas.

## 2026-12-20

- Identidade em aço revista: vermelho sinal `#C62F2F` racionado à ação primária e ao item ativo (sem amarelo nem faixa de segurança), Archivo 500/600 nos títulos sem caixa alta forçada, IBM Plex Sans/Mono mantidos. Marca e favicon passam a usar o ícone `Gauge` do lucide-react em placa grafite de canto 4px.
- Landing: caminho da ordem (ticket que avança por quatro estações na rolagem), placa que decodifica, holofote do ponteiro nos boxes e CTA magnético leve; tudo desligado em `prefers-reduced-motion`.
- Agenda ligada à ordem: agendamento pode apontar para uma ordem aberta do veículo, pode ser remarcado (`PUT /api/appointments/:id`), é cancelado quando a ordem é cancelada e concluído quando a ordem é entregue.
- Correção: o botão "Nova ordem" da barra reabria o modal toda vez que a tela de ordens era montada de novo.

## 1.0.0 — 2026-12-13

- First release: customers, vehicles with photo and plate, work orders, signed quote approval link, parts stock with automatic deduction, bay/mechanic scheduling, 1–12x partial charging (Pix, Stripe, Mercado Pago, manual), receipts, monthly report, plans with limits, pt-BR/en/es.
