import { expect, test } from '@playwright/test';

test('apresentação navega pelos exemplos sem chamar a API', async ({ page }) => {
  const apiRequests: string[] = [];
  await page.route('**/api/**', (route) => route.abort());
  await page.goto('/#criar-conta');
  await expect(page.getByRole('alert')).toContainText('Serviço de acesso indisponível');
  const recordRequest = (request: { url(): string }) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) apiRequests.push(request.url());
  };
  page.on('request', recordRequest);
  await page.getByRole('link', { name: 'Abrir modo de apresentação' }).click();

  await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible();
  await expect(page.getByText('Modo de apresentação.', { exact: true })).toBeVisible();
  await expect(page.getByText('Conferir a guia da competência')).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Navegação principal' });
  await nav.getByRole('link', { name: 'Situação fiscal' }).click();
  await expect(page.getByRole('heading', { name: 'Evidências registradas' })).toBeVisible();
  await nav.getByRole('link', { name: 'Tarefas' }).click();
  await expect(page.getByText('Organizar documentos do mês')).toBeVisible();
  await nav.getByRole('link', { name: 'Perfil da empresa' }).click();
  await expect(page.getByRole('heading', { name: 'Perfil da empresa' })).toBeVisible();
  await page.getByRole('link', { name: 'Cadastrar empresa' }).click();
  await expect(page.getByRole('heading', { name: 'Cadastre sua empresa' })).toBeVisible();
  await nav.getByRole('link', { name: 'Assistente fiscal' }).click();
  await page.getByRole('link', { name: 'Continuar de onde parei' }).click();
  await expect(page.getByText(/Neste exemplo, a guia já foi registrada/)).toBeVisible();
  await nav.getByRole('link', { name: 'Biblioteca de normas' }).click();
  await page.getByRole('link', { name: /Guia ilustrativo do Simples Nacional/ }).click();
  await expect(page.getByText(/Este texto é fictício/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Este texto é fictício/)).toBeVisible();

  expect(apiRequests).toEqual([]);
  page.off('request', recordRequest);
  await page.getByRole('button', { name: 'Sair da apresentação' }).click();
  await expect(page).toHaveURL(url => !url.search && url.hash === '#inicio');
});
