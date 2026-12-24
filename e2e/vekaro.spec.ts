import { expect, test, type Page } from "@playwright/test";

async function expectTopnavWithoutNumbers(page: Page) {
  const nav = page.getByRole("navigation", { name: "Vekaro" }).first();
  await expect(nav).toBeVisible();
  await expect(nav).not.toHaveText(/\d/);
  await expect(nav.locator(".idx, .count")).toHaveCount(0);
  await nav.getByRole("button", { name: "Agenda" }).click();
  await expect(page.getByRole("heading", { name: "Agenda" })).toBeVisible();
  await nav.getByRole("button", { name: "Ordens" }).click();
  await expect(page.getByRole("heading", { name: "Ordens" })).toBeVisible();
}

test("fluxo completo da oficina: cadastro, ordem, aprovação por link, estoque, cobrança e recibo", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Ordem aberta/ }),
  ).toBeVisible();
  await expect(page.locator("[title]")).toHaveCount(0);
  await page.getByRole("button", { name: "Abrir oficina" }).first().click();
  await page.getByLabel("Nome", { exact: true }).fill("Edson Exemplo");
  await page.getByLabel("Nome da oficina").fill("Oficina Exemplo E2E");
  await page.getByLabel("E-mail").fill("e2e@exemplo.com.br");
  await page.getByLabel("Senha").fill("senha-forte-1");
  await page.getByRole("button", { name: "Abrir oficina" }).last().click();
  await expect(page.getByRole("heading", { name: "Ordens" })).toBeVisible();
  await expect(page.getByText("Nenhuma ordem aqui ainda.")).toBeVisible();
  await expectTopnavWithoutNumbers(page);
  await expect(
    page.locator(".empty-state").getByRole("button", { name: "Nova ordem" }),
  ).toBeVisible();

  // Sem nenhum cadastro: a nova ordem leva ao veículo, e o veículo ao cliente
  await page
    .locator(".empty-state")
    .getByRole("button", { name: "Nova ordem" })
    .click();
  const orderDialog = page.getByRole("dialog", { name: "Nova ordem" });
  await orderDialog.getByRole("button", { name: "Novo veículo" }).click();
  const vehicleDialog = page.getByRole("dialog", { name: "Novo veículo" });
  await vehicleDialog.getByRole("button", { name: "Novo cliente" }).click();
  const ownerDialog = page.getByRole("dialog", { name: "Novo cliente" });
  await expect(ownerDialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(ownerDialog).toBeHidden();
  await expect(vehicleDialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(vehicleDialog).toBeHidden();
  await orderDialog.getByRole("button", { name: "Novo mecânico" }).click();
  const mechanicDialog = page.getByRole("dialog", { name: "Novo mecânico" });
  await mechanicDialog.getByLabel("Nome", { exact: true }).fill("Ana Mecânica");
  await mechanicDialog
    .getByRole("button", { name: "Salvar", exact: true })
    .click();
  await expect(
    orderDialog.getByRole("button", { name: "Mecânico", exact: true }),
  ).toHaveText("Ana Mecânica");
  await page.keyboard.press("Escape");
  await expect(orderDialog).toBeHidden();

  // Cliente
  await page.getByRole("button", { name: "Clientes" }).click();
  await page
    .locator(".main-head")
    .getByRole("button", { name: "Novo cliente" })
    .click();
  await page.getByLabel("Nome", { exact: true }).fill("Marina Duarte");
  await page.getByLabel("Telefone/WhatsApp").fill("21999990000");
  await page.getByLabel("E-mail").fill("marina@exemplo.com.br");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("Marina Duarte")).toBeVisible();

  // Veículo
  await page.getByRole("button", { name: "Veículos" }).click();
  await page
    .locator(".main-head")
    .getByRole("button", { name: "Novo veículo" })
    .click();
  await page.getByLabel("Placa", { exact: true }).fill("BRA2E19");
  await page.getByLabel("Marca").fill("Fiat");
  await page.getByLabel("Modelo").fill("Toro Volcano");
  await page.getByLabel("Quilometragem").fill("48120");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("BRA-2E19")).toBeVisible();

  // Peça
  await page.getByRole("button", { name: "Estoque" }).click();
  await page
    .locator(".main-head")
    .getByRole("button", { name: "Nova peça" })
    .click();
  await page
    .getByLabel("Nome", { exact: true })
    .fill("Pastilha de freio dianteira");
  await page.getByLabel("Código/SKU").fill("PF-2210");
  await page.getByLabel("Estoque", { exact: true }).fill("6");
  await page.getByLabel("Estoque mínimo").fill("2");
  await page.getByLabel("Preço de venda (R$)").fill("169,00");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("Pastilha de freio dianteira")).toBeVisible();

  // Equipe e box
  await page.getByRole("button", { name: "Gestão" }).click();
  await page.getByRole("menuitem", { name: "Equipe e boxes" }).click();
  await page
    .locator(".main-head")
    .getByRole("button", { name: "Novo mecânico" })
    .click();
  await page.getByLabel("Nome", { exact: true }).fill("Carlos Mecânico");
  await page.getByLabel("Especialidade").fill("Freios");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("Carlos Mecânico")).toBeVisible();
  await page.getByRole("tab", { name: "Boxes" }).click();
  await page
    .locator(".main-head")
    .getByRole("button", { name: "Novo box" })
    .click();
  await page.getByLabel("Nome", { exact: true }).fill("Box 1");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("Box 1")).toBeVisible();

  // Ordem
  await page.getByRole("button", { name: "Ordens" }).click();
  await page
    .getByRole("banner")
    .getByRole("button", { name: "Nova ordem" })
    .click();
  await page.getByRole("button", { name: "Veículo", exact: true }).click();
  await page.getByRole("option", { name: /BRA-2E19/ }).click();
  await page
    .getByLabel("Queixa do cliente")
    .fill("Freio fazendo barulho ao parar");
  await page.getByRole("button", { name: "Criar ordem" }).click();
  await expect(
    page.getByRole("button", { name: "Editar ordem" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Adicionar item" }).click();
  await page.getByRole("menuitem", { name: "Adicionar mão de obra" }).click();
  await page.getByLabel("Descrição").fill("Troca das pastilhas e sangria");
  await page.getByLabel("Preço unitário (R$)").fill("240,00");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Adicionar item" })
    .click();
  await expect(page.getByText("Troca das pastilhas e sangria")).toBeVisible();

  await page.getByRole("button", { name: "Adicionar item" }).click();
  await page
    .getByRole("menuitem", { name: "Adicionar peça do estoque" })
    .click();
  await page.getByLabel("Qtd.").fill("2");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Adicionar item" })
    .click();
  await expect(page.getByText("R$ 578,00").first()).toBeVisible();

  // Editar ordem em modal: detalhes e salvamento
  await page.getByRole("button", { name: "Editar ordem" }).click();
  await page
    .getByLabel("Diagnóstico")
    .fill("Pastilhas desgastadas; sistema sangrado.");
  await page.getByRole("button", { name: "Salvar ordem" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  // Adicionar e remover item pelo menu "…" da linha
  await page.getByRole("button", { name: "Adicionar item" }).click();
  await page.getByRole("menuitem", { name: "Adicionar mão de obra" }).click();
  await page.getByLabel("Descrição").fill("Lavagem técnica");
  await page.getByLabel("Preço unitário (R$)").fill("50,00");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Adicionar item" })
    .click();
  await expect(page.getByText("Lavagem técnica")).toBeVisible();
  await page
    .locator(".item-row", { hasText: "Lavagem técnica" })
    .getByRole("button", { name: "Mais ações" })
    .click();
  await page.getByRole("menuitem", { name: "Remover item" }).click();
  const confirmRemove = page.getByRole("alertdialog", {
    name: "Remover item",
  });
  await expect(confirmRemove).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(confirmRemove).toBeHidden();
  await expect(page.getByText("Lavagem técnica")).toBeVisible();
  await page
    .locator(".item-row", { hasText: "Lavagem técnica" })
    .getByRole("button", { name: "Mais ações" })
    .click();
  await page.getByRole("menuitem", { name: "Remover item" }).click();
  await confirmRemove.getByRole("button", { name: "Remover item" }).click();
  await expect(confirmRemove).toBeHidden();
  await expect(page.getByText("Lavagem técnica")).toBeHidden();

  // Orçamento por link público
  await page
    .getByRole("button", { name: "Enviar orçamento ao cliente" })
    .click();
  const sendByEmail = page.getByRole("checkbox", {
    name: /Enviar também por e-mail/,
  });
  const wasChecked = await sendByEmail.isChecked();
  await page.getByText("Enviar também por e-mail").click();
  await expect(sendByEmail).toBeChecked({ checked: !wasChecked });
  await page.getByText("Enviar também por e-mail").click();
  await expect(sendByEmail).toBeChecked({ checked: wasChecked });
  await page
    .getByRole("button", { name: "Enviar orçamento ao cliente" })
    .last()
    .click();
  const link = await page.getByLabel("Copiar link").inputValue();
  expect(link).toContain("/orcamento/");
  await page.getByRole("button", { name: "Fechar" }).last().click();

  const customerPage = await context.newPage();
  await customerPage.goto(link);
  await expect(customerPage.getByText("Seu orçamento")).toBeVisible();
  await expect(customerPage.getByText("R$ 578,00").first()).toBeVisible();
  await customerPage
    .getByRole("button", { name: "Aprovar este orçamento" })
    .click();
  await expect(customerPage.getByText(/Orçamento aprovado/)).toBeVisible();
  await customerPage.close();

  await page.reload();
  await page.getByText("BRA-2E19").first().click();
  await expect(page.getByText("Aprovada").first()).toBeVisible();
  await page.getByRole("button", { name: /Começar o serviço/ }).click();
  await expect(page.getByText("Em execução").first()).toBeVisible();

  // Estoque baixou de 6 para 4
  await page.getByRole("button", { name: "Estoque" }).click();
  await expect(
    page.getByRole("cell", { name: "4", exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Ordens" }).click();
  await page.getByText("BRA-2E19").first().click();
  await page.getByRole("button", { name: "Marcar pronta" }).click();
  await expect(page.getByText("Pronta").first()).toBeVisible();

  // Pagamento parcial + recibo
  await page
    .getByRole("button", { name: "Registrar pagamento recebido" })
    .click();
  await page.getByLabel("Valor (R$)").fill("289,00");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText("R$ 289,00").first()).toBeVisible();
  await page.getByRole("button", { name: "Recibo" }).click();
  await expect(page.getByText("Recibo de pagamento")).toBeVisible();
  await expect(page.getByText(/Recebido de/)).toBeVisible();
  await page.getByRole("button", { name: "Fechar" }).last().click();

  await page.getByRole("button", { name: "Entregar ao cliente" }).click();
  await expect(page.getByText("Entregue").first()).toBeVisible();

  // Segunda ordem com as entidades criadas no fluxo: agenda ligada, remarcar e cancelar
  await page.getByRole("button", { name: "Ordens" }).click();
  await page
    .getByRole("banner")
    .getByRole("button", { name: "Nova ordem" })
    .click();
  await page.getByRole("button", { name: "Veículo", exact: true }).click();
  await page.getByRole("option", { name: /BRA-2E19/ }).click();
  await page.getByLabel("Queixa do cliente").fill("Revisão dos 50 mil");
  await page.getByRole("button", { name: "Criar ordem" }).click();
  await expect(
    page.getByRole("button", { name: "Editar ordem" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Agenda" }).click();
  await page
    .locator(".main-head")
    .getByRole("button", { name: "Novo agendamento" })
    .click();
  await page.getByRole("button", { name: "Ordem", exact: true }).click();
  await page.getByRole("option", { name: /Revisão dos 50 mil/ }).click();
  await page.getByRole("button", { name: "Box", exact: true }).click();
  await page.getByRole("option", { name: "Box 1" }).click();
  await page.getByLabel("Serviço").fill("Revisão");
  await page.getByRole("button", { name: "Agendar", exact: true }).click();
  await expect(page.getByRole("cell", { name: "Revisão" })).toBeVisible();

  await page.getByRole("button", { name: "Mais ações" }).click();
  await page.getByRole("menuitem", { name: "Remarcar" }).click();
  await page.getByLabel("Serviço").fill("Revisão remarcada");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "Revisão remarcada" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Ordens" }).click();
  await page.getByText("BRA-2E19").first().click();
  await page.getByRole("button", { name: "Mais ações" }).last().click();
  await page.getByRole("menuitem", { name: "Cancelar ordem" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Cancelar ordem" })
    .click();
  await expect(page.getByText("Cancelada").first()).toBeVisible();
  await page.getByRole("button", { name: "Agenda" }).click();
  await expect(page.getByText("Revisão remarcada")).toBeHidden();

  // Com ordens abertas e estoque baixo, a navegação continua sem índice nem contador
  await expectTopnavWithoutNumbers(page);

  // Relatório
  await page.getByRole("button", { name: "Gestão" }).click();
  await page.getByRole("menuitem", { name: "Relatório do mês" }).click();
  await expect(page.getByText("Recebido no mês")).toBeVisible();
  await expect(page.getByText("R$ 289,00").first()).toBeVisible();

  // Conta: sair e voltar; os dados criados continuam lá
  await page.getByRole("button", { name: "Edson Exemplo" }).click();
  await page.getByRole("menuitem", { name: "Sair" }).click();
  await expect(
    page.getByRole("heading", { name: /Ordem aberta/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Entrar na oficina" }).first().click();
  await page.getByLabel("E-mail").fill("e2e@exemplo.com.br");
  await page.getByLabel("Senha").fill("senha-forte-1");
  await page.getByRole("button", { name: "Entrar na oficina" }).last().click();
  await expect(page.getByRole("heading", { name: "Ordens" })).toBeVisible();
  await expect(page.getByText("Entregue").first()).toBeVisible();
});
