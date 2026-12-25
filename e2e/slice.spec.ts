import { test, expect } from '@playwright/test'

test('Marathi learner repairs the two-pointer misconception', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('radio', { name: 'मराठी' }).check()
  await page.getByRole('button', { name: 'शिकायला सुरुवात करा' }).click()
  await page.getByRole('link', { name: 'धडा सुरू करा' }).click()
  await page.getByRole('textbox', { name: 'तुमचे स्पष्टीकरण' }).fill('दोन पॉइंटर्स कोणत्याही array वर चालतात.')
  await page.getByRole('button', { name: 'स्पष्टीकरण तपासा' }).click()
  await expect(page.getByText('गैरसमज', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'प्रतिउदाहरण पहा' }).click()
  await expect(page.getByText(/1 \+ 5 = 6/).first()).toBeVisible()
  await page.getByRole('radio', { name: 'चढत्या क्रमाने मांडा' }).check()
  await page.getByRole('spinbutton', { name: 'तुमचे उत्तर' }).fill('1')
  await page.getByRole('button', { name: 'उत्तर तपासा' }).click()
  await expect(page.getByText('कौशल्य सिद्ध झाले', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('1 / 3', { exact: true }).first()).toBeVisible()
})
