# Changelog

## 2026-12-20

- Identidade em aço revista: vermelho sinal `#C62F2F` racionado à ação primária e ao item ativo (sem amarelo nem faixa de segurança), Archivo 500/600 nos títulos sem caixa alta forçada, IBM Plex Sans/Mono mantidos. Marca e favicon passam a usar o ícone `Gauge` do lucide-react em placa grafite de canto 4px.
- Landing: caminho da ordem (ticket que avança por quatro estações na rolagem), placa que decodifica, holofote do ponteiro nos boxes e CTA magnético leve; tudo desligado em `prefers-reduced-motion`.
- Agenda ligada à ordem: agendamento pode apontar para uma ordem aberta do veículo, pode ser remarcado (`PUT /api/appointments/:id`), é cancelado quando a ordem é cancelada e concluído quando a ordem é entregue.
- Correção: o botão "Nova ordem" da barra reabria o modal toda vez que a tela de ordens era montada de novo.

## 1.0.0 — 2026-12-13

- First release: customers, vehicles with photo and plate, work orders, signed quote approval link, parts stock with automatic deduction, bay/mechanic scheduling, 1–12x partial charging (Pix, Stripe, Mercado Pago, manual), receipts, monthly report, plans with limits, pt-BR/en/es.
