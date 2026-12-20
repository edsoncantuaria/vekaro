# Vekaro

Taller mecánico en Vekaro: clientes, vehículos con foto y patente, órdenes de servicio con mano de obra y piezas, presupuesto que el cliente aprueba por un enlace público firmado, stock de piezas con descuento automático, agenda de boxes y mecánicos, cobro de 1 a 12 cuotas (pago parcial aceptado) y recibo.

![Planta del patio en la landing de Vekaro](capturas/landing-1440.png)
![Camino de la orden: el ticket avanza por cuatro estaciones al desplazar](capturas/landing-ticket-1440.png)
![Planta del patio y planes](capturas/landing-planta-1440.png)
![Landing de Vekaro en el celular](capturas/landing-390.png)
![Órdenes con el inspector de la orden](capturas/ordens-1440.png)
![Órdenes en el celular](capturas/ordens-390.png)

## Funcionalidades

- Clientes y vehículos (foto, patente antigua o Mercosur, kilometraje) con historial completo de cada vehículo.
- Orden de servicio con mano de obra y piezas del stock, descuento, mecánico, box y plazo prometido. El inspector de la orden abre en pestañas (resumen y orden) y destaca el próximo paso.
- Presupuesto por enlace firmado (7 días); el cliente aprueba o rechaza sin crear cuenta, y la respuesta queda registrada con nombre y hora.
- Inicio del servicio con descuento automático de la pieza en el stock; cancelar la devuelve. El stock nunca queda negativo.
- Agenda de boxes y mecánicos con detección de conflicto. La cita puede vincularse a una orden abierta del mismo vehículo, reprogramarse, y acompaña la orden: cancelar la orden cancela la cita, entregarla la marca como concluida.
- Cobro del saldo de la orden entero o en parte: efectivo/tarjeta/Pix/transferencia registrados en el taller, o Pix copiar y pegar, Stripe y Mercado Pago en 1–12 cuotas con webhook firmado. Todo cobro pagado genera recibo imprimible.
- Informe del mes: recibido, entregadas, ticket promedio, saldo a cobrar, piezas que más salieron, órdenes por mecánico y stock bajo.
- Planes con límite aplicado (órdenes por mes, boxes, mecánicos), cobrados de la misma forma, con pago parcial.
- Interfaz en portugués, inglés y español. Solo componentes propios: nada de diálogos, selectores, calendarios o botones de archivo nativos.

## Aspecto

Barra y hero en gunmetal sobre campo gris acero, rojo señal `#C62F2F` reservado a la acción primaria y al elemento activo. Archivo en los títulos (peso 500/600), IBM Plex Sans en la interfaz e IBM Plex Mono en patente, número de orden y estado. La marca es el ícono `Gauge` de lucide sobre una placa grafito de esquina 4px. La landing anima una sola idea: el ticket de la orden recorre ingreso, box, aprobación y entrega al desplazar la página, con patente que se decodifica, foco del puntero en los boxes y CTA levemente magnético. Todo movimiento se detiene con `prefers-reduced-motion`.

## Stack

React 19 + Vite + TypeScript al frente, Hono + `node:sqlite` atrás, Vitest y Playwright en las pruebas. Un proceso Node sirve la API y el front compilado.

## Cómo ejecutar

```bash
npm ci
npm run build
npm start          # http://localhost:4173
```

La configuración viene de variables de entorno (vea `.env.example`): `PORT`, `APP_URL`, `VEKARO_DB`, `APP_SECRET`, SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) para recuperación de contraseña y e-mail del presupuesto, y proveedores de pago (`PIX_KEY`, `PIX_CITY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`). Sin SMTP o sin proveedor, la acción afectada falla con un error claro que nombra la variable que falta — nada se simula.

## Cómo verificar

```bash
npm run check      # typecheck + lint + format:check
npm test           # Vitest
npm run test:e2e   # Playwright, flujo completo del taller
npm run screenshots
```

## Documentos

- [English](README.md) · [Português](README.pt-BR.md)
- [Decisiones](docs/decisions.md) · [Contribuir](CONTRIBUTING.md) · [Seguridad](SECURITY.md) · [Changelog](CHANGELOG.md)

MIT — vea [LICENSE](LICENSE).
