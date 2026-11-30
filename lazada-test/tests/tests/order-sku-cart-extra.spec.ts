import { test, expect, Page, Locator } from '@playwright/test';

test.use({ storageState: 'auth.json' });

const productUrl = 'https://www.lazada.vn/products/pdp-i3316781330.html';
const cartUrl = 'https://cart.lazada.vn/cart';

const productName = 'MPATHW Áo khoác lông vũ nam mùa đông cổ đứng';
const colorOption = 'Gray';
const sizeOption = 'M';

const skuSelector = '#module_sku-select';
const quantitySelector = '#module_quantity-input input';
const cartQuantitySelector = '.quantity.automation-item-quantity input';

const cartBadgeSelector = [
  '#topActionCartNumber',
  '.cart-num',
  '.cart-icon-num',
  '[class*="cartNum"]',
  '[class*="cart-num"]',
  '[class*="cart-count"]',
].join(', ');

async function openProductPage(page: Page) {
  await page.goto(productUrl, {
    waitUntil: 'domcontentloaded',
  });

  const addToCartButton = page
    .getByText(/Thêm vào giỏ(?: hàng)?|Add to Cart/i)
    .filter({ visible: true })
    .first();

  const quantityInput = page.locator(quantitySelector);

  await expect(addToCartButton).toBeVisible({ timeout: 15000 });
  await expect(quantityInput).toBeVisible({ timeout: 15000 });

  return {
    quantityInput,
    addToCartButton,
  };
}

async function selectSkuOption(page: Page, optionName: string) {
    const sku = page.locator(skuSelector);

    let option: Locator;

    if (await sku.locator('.sku-variable-img-name').filter({
        hasText: new RegExp(`^${optionName}$`)
    }).count() > 0) {
        option = sku
            .locator('.sku-variable-img-name')
            .filter({ hasText: new RegExp(`^${optionName}$`) })
            .locator('..');
    } else {
        option = sku
            .locator('.sku-variable-name-text')
            .filter({ hasText: new RegExp(`^${optionName}$`) });
    }

    await expect(option.first()).toBeVisible({ timeout: 15000 });
    await option.first().click();
}

async function getCartProductRow(page: Page): Promise<Locator> {
  const product = page.getByText(productName, { exact: false }).first();

  await expect(product).toBeVisible({ timeout: 10000 });

  return product.locator(
    'xpath=ancestor::*[.//*[contains(@class,"automation-item-quantity")]][1]',
  );
}

async function readCartQuantity(page: Page): Promise<number> {
  const row = await getCartProductRow(page);
  const quantityInput = row.locator(cartQuantitySelector).first();

  await expect(quantityInput).toBeVisible();

  return Number(await quantityInput.inputValue());
}

async function getCartQuantity(page: Page): Promise<number> {
  await page.goto(cartUrl, {
    waitUntil: 'domcontentloaded',
  });

  const product = page.getByText(productName, { exact: false }).first();
  const isVisible = await product
    .waitFor({ state: 'visible', timeout: 5000 })
    .then(() => true)
    .catch(() => false);

  if (!isVisible) {
    return 0;
  }

  return readCartQuantity(page);
}

async function readCartBadgeCount(page: Page): Promise<number> {
  const badge = page.locator(cartBadgeSelector).first();
  const badgeCount = await badge.count();

  if (badgeCount === 0) {
    throw new Error(
      'Không tìm thấy selector số lượng trên icon giỏ hàng. Cần kiểm tra lại DOM Lazada.',
    );
  }

  const isVisible = await badge.isVisible().catch(() => false);

  if (!isVisible) {
    return 0;
  }

    const text = (await badge.innerText().catch(() => '')).trim();
  const match = text.match(/\d+/);

  return match ? Number(match[0]) : 0;
}

async function ensureCartQuantityOne(page: Page) {
  let currentQuantity = await getCartQuantity(page);

  if (currentQuantity === 0) {
    const { quantityInput, addToCartButton } = await openProductPage(page);

    await selectSkuOption(page, colorOption);
    await selectSkuOption(page, sizeOption);
    await quantityInput.fill('1');
    await addToCartButton.click();

    currentQuantity = await getCartQuantity(page);
  }

  if (currentQuantity !== 1) {
    const row = await getCartProductRow(page);
    const quantityInput = row.locator(cartQuantitySelector).first();

    await quantityInput.fill('1');
    await quantityInput.press('Enter');

    await expect.poll(
      async () => readCartQuantity(page),
      { timeout: 15000 },
    ).toBe(1);
  }

    expect(await readCartQuantity(page)).toBe(1);
}

// TC-ORDER-005

test('TC-ORDER-005 - Kiểm tra nhập ký tự và số thập phân vào ô số lượng', async ({ page }) => {
  await openProductPage(page);

  const quantityInput = page.locator(quantitySelector);
  const quantityBefore = await quantityInput.inputValue();

  await quantityInput.click();
  await quantityInput.pressSequentially('abc');
  await quantityInput.press('Tab');

  await expect(quantityInput).toHaveValue(quantityBefore);

  await quantityInput.fill('1.5');
  await quantityInput.press('Tab');
  await expect(quantityInput).toHaveValue('2');

  await quantityInput.fill('2.3');
  await quantityInput.press('Tab');
  await expect(quantityInput).toHaveValue('2');
});

// TC-ORDER-006

test('TC-ORDER-006 - Không thêm vào giỏ hàng khi chưa chọn đủ phân loại', async ({ page }) => {
  await openProductPage(page);

  const skuSection = page.locator(skuSelector);
  const size2XL = page
    .locator('.sku-variable-name-text:visible')
    .filter({ hasText: /^2XL$/ });

  await expect(size2XL).toHaveCount(1);
  await expect(size2XL).toBeVisible({ timeout: 15000 });
  await size2XL.click();

  const cartCountBefore = await readCartBadgeCount(page);
  const addToCartButton = page
    .getByText(/Thêm vào giỏ|Add to Cart/i)
    .filter({ visible: true })
    .first();

  await addToCartButton.click();

  const errorMessage = skuSection.getByText('Please select the option', {
    exact: true,
  });

    await expect(errorMessage).toBeVisible({ timeout: 10000 });

  await expect.poll(async () => readCartBadgeCount(page)).toBe(cartCountBefore);
});

// TC-ORDER-007

test('TC-ORDER-007 - Thêm thành công sản phẩm số lượng 2', async ({ page }) => {
  await page.goto(productUrl, {
    waitUntil: 'domcontentloaded',
  });

  const quantityBefore = await readCartBadgeCount(page);

  console.log('Số lượng trên icon trước khi thêm:', quantityBefore);

  const { quantityInput, addToCartButton } = await openProductPage(page);

  await selectSkuOption(page, colorOption);
  await selectSkuOption(page, sizeOption);
  await quantityInput.fill('2');
  await addToCartButton.click();

  await expect.poll(
    async () => readCartBadgeCount(page),
    {
      message: 'Icon giỏ hàng phải tăng thêm 2 đơn vị',
      timeout: 15000,
    },
  ).toBe(quantityBefore + 2);

    const quantityAfter = await readCartBadgeCount(page);

  console.log('Số lượng trên icon sau khi thêm:', quantityAfter);
  console.log('Số lượng tăng:', quantityAfter - quantityBefore);
});

// TC-ORDER-008

test('TC-ORDER-008 - Cộng dồn số lượng cùng một SKU', async ({ page }) => {
  await ensureCartQuantityOne(page);

  const quantityBefore = await getCartQuantity(page);
  expect(quantityBefore).toBe(1);

  const rowCountBefore = await page.locator(cartQuantitySelector).count();

  console.log('Số lượng ban đầu trong giỏ:', quantityBefore);

  const { quantityInput, addToCartButton } = await openProductPage(page);

  await selectSkuOption(page, colorOption);
  await selectSkuOption(page, sizeOption);
  await quantityInput.fill('2');
  await addToCartButton.click();

  await page.goto(cartUrl, {
    waitUntil: 'domcontentloaded',
  });

    await expect.poll(
    async () => readCartQuantity(page),
    {
      message: 'Số lượng cùng SKU phải được cộng dồn từ 1 thành 3',
      timeout: 15000,
    },
  ).toBe(3);

  const quantityAfter = await readCartQuantity(page);
  const rowCountAfter = await page.locator(cartQuantitySelector).count();

  expect(rowCountAfter).toBe(rowCountBefore);

  console.log('Số lượng trước khi thêm:', quantityBefore);
  console.log('Số lượng sau khi thêm:', quantityAfter);
  console.log('Số dòng sản phẩm trước:', rowCountBefore);
  console.log('Số dòng sản phẩm sau:', rowCountAfter);
});