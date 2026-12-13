# Krevta

Eu toco a minha oficina mecânica na Krevta: clientes, veículos com foto e placa, ordens de serviço com mão de obra e peças, orçamento que o cliente aprova por link público assinado, estoque de peças com baixa automática, agenda de boxes e mecânicos, cobrança de 1 a 12x (aceito pagar uma parte) e recibo.

![Landing da Krevta](capturas/landing-1440.png)
![Minhas ordens com o inspetor da ordem](capturas/ordens-1440.png)
![Minhas ordens no celular](capturas/ordens-390.png)

## O que eu faço nela

- Cadastro clientes e veículos (foto, placa antiga ou Mercosul, quilometragem) e vejo o histórico completo de cada veículo.
- Abro a ordem de serviço, adiciono mão de obra e peças do estoque, defino desconto, mecânico, box e prazo prometido.
- Mando o orçamento por link assinado (7 dias); o cliente aprova ou recusa sem criar conta, e a resposta fica registrada com nome e hora.
- Começo o serviço e a peça sai do estoque sozinha; cancelar devolve. O estoque nunca fica negativo.
- Agendo boxes e mecânicos com detecção de conflito.
- Cobro o saldo da ordem inteiro ou em parte: dinheiro/cartão/Pix/transferência registrados na oficina, ou Pix copia e cola, Stripe e Mercado Pago em 1–12x com webhook assinado. Toda cobrança paga gera recibo imprimível.
- Relatório do mês: recebido, entregues, ticket médio, saldo a receber, peças que mais saíram, ordens por mecânico e estoque baixo.
- Planos com limite aplicado (ordens por mês, boxes, mecânicos), cobrados do mesmo jeito, com pagamento parcial.
- Interface em português, inglês e espanhol. Só componentes próprios: nada de diálogo, seletor, calendário ou botão de arquivo nativos.

## Stack

React 19 + Vite + TypeScript na frente, Hono + `node:sqlite` atrás, Vitest e Playwright nos testes. Um processo Node serve a API e o front compilado.

## Como eu rodo

```bash
npm ci
npm run build
npm start          # http://localhost:4173
```

A configuração vem de variáveis de ambiente (veja `.env.example`): `PORT`, `APP_URL`, `KREVTA_DB`, `APP_SECRET`, SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) para recuperação de senha e e-mail do orçamento, e provedores de pagamento (`PIX_KEY`, `PIX_CITY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`). Sem SMTP ou sem provedor, a ação afetada falha com erro claro nomeando a variável que falta — nada é simulado.

## Como eu confiro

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
