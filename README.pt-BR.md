# Vekaro

Oficina mecânica na Vekaro: clientes, veículos com foto e placa, ordens de serviço com mão de obra e peças, orçamento que o cliente aprova por link público assinado, estoque de peças com baixa automática, agenda de boxes e mecânicos, cobrança de 1 a 12x (pagamento parcial aceito) e recibo.

![Planta do pátio na landing da Vekaro](capturas/landing-1440.png)
![Caminho da ordem: o ticket avança por quatro estações na rolagem](capturas/landing-ticket-1440.png)
![Planta do pátio e planos](capturas/landing-planta-1440.png)
![Landing da Vekaro no celular](capturas/landing-390.png)
![Ordens com o inspetor da ordem](capturas/ordens-1440.png)
![Ordens no celular](capturas/ordens-390.png)

## Funcionalidades

- Clientes e veículos (foto, placa antiga ou Mercosul, quilometragem) com histórico completo de cada veículo.
- Ordem de serviço com mão de obra e peças do estoque, desconto, mecânico, box e prazo prometido. O inspetor da ordem abre em abas (resumo e ordem) e destaca a próxima ação.
- Orçamento por link assinado (7 dias); o cliente aprova ou recusa sem criar conta, e a resposta fica registrada com nome e hora.
- Início do serviço com baixa automática da peça no estoque; cancelar devolve. O estoque nunca fica negativo.
- Agenda de boxes e mecânicos com detecção de conflito. O agendamento pode ser ligado a uma ordem aberta do mesmo veículo, remarcado, e acompanha a ordem: cancelar a ordem cancela o agendamento, entregar marca como concluído.
- Cobrança do saldo da ordem inteira ou em parte: dinheiro/cartão/Pix/transferência registrados na oficina, ou Pix copia e cola, Stripe e Mercado Pago em 1–12x com webhook assinado. Toda cobrança paga gera recibo imprimível.
- Relatório do mês: recebido, entregues, ticket médio, saldo a receber, peças que mais saíram, ordens por mecânico e estoque baixo.
- Planos com limite aplicado (ordens por mês, boxes, mecânicos), cobrados do mesmo jeito, com pagamento parcial.
- Interface em português, inglês e espanhol. Só componentes próprios: nada de diálogo, seletor, calendário ou botão de arquivo nativos.

## Visual

Barra e hero em gunmetal sobre campo cinza-aço, vermelho sinal `#C62F2F` racionado à ação primária e ao item ativo. Archivo nos títulos (peso 500/600), IBM Plex Sans na interface e IBM Plex Mono em placa, número da ordem e status. A marca é o ícone `Gauge` do lucide numa placa grafite de canto 4px. A landing anima uma ideia só: o ticket da ordem percorre entrada, box, aprovação e entrega conforme a rolagem, com placa que decodifica, holofote do ponteiro nos boxes e CTA levemente magnético. Todo movimento para com `prefers-reduced-motion`.

## Stack

React 19 + Vite + TypeScript na frente, Hono + `node:sqlite` atrás, Vitest e Playwright nos testes. Um processo Node serve a API e o front compilado.

## Como rodar

```bash
npm ci
npm run build
npm start          # http://localhost:4173
```

A configuração vem de variáveis de ambiente (veja `.env.example`): `PORT`, `APP_URL`, `VEKARO_DB`, `APP_SECRET`, SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) para recuperação de senha e e-mail do orçamento, e provedores de pagamento (`PIX_KEY`, `PIX_CITY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`). Sem SMTP ou sem provedor, a ação afetada falha com erro claro nomeando a variável que falta — nada é simulado.

## Como conferir

```bash
npm run check      # typecheck + lint + format:check
npm test           # Vitest
npm run test:e2e   # Playwright, fluxo completo da oficina
npm run screenshots
```

## Documentos

- [English](README.md) · [Español](README.es.md)
- [Decisões](docs/decisions.md) · [Contribuindo](CONTRIBUTING.md) · [Segurança](SECURITY.md) · [Changelog](CHANGELOG.md)

MIT — veja [LICENSE](LICENSE).
