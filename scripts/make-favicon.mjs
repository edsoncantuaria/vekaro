// Gera web/public/favicon.svg a partir do ícone Gauge do lucide-react (placa grafite, canto 4px).
import { writeFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Gauge } from "lucide-react";

const icon = renderToStaticMarkup(
  createElement(Gauge, { size: 20, color: "#ffffff", strokeWidth: 2 }),
).replace("<svg ", '<svg x="6" y="6" ');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="4" fill="#1a2026"/>${icon}</svg>\n`;
writeFileSync(new URL("../web/public/favicon.svg", import.meta.url), svg);
