import { test, expect, Page, devices, Locator } from '@playwright/test';

// const { defaultBrowserType, ...iphone } = devices['iPhone 16 Pro Max'];
test.use({ storageState: 'auth.json', ignoreHTTPSErrors: true });
async function tuDongDongPopup(page: Page) {
  const popups = [
    page.locator('.ugsmb_pa1_close'),
    page.locator('#lzd-affiliate-guide-close-btn'),
  ];
  for (const popup of popups) {
    await page.addLocatorHandler(popup, async () => {
      await popup.click();
    });
  }
}

async function moSanPham(page: Page) {
  await tuDongDongPopup(page);
  await page.goto('https://www.lazada.vn/products/pdp-i3316817347.html', {
    waitUntil: 'commit',
    timeout: 60000,
  });
  await page.waitForLoadState('domcontentloaded', { timeout: 30000 }).catch(() => {});
  console.log('URL:', page.url());
  console.log('BI CHAN BOT?', page.url().includes('punish'));
}

const laySo = async (loc: Locator) =>
  Number((await loc.innerText()).replace(/[^\d]/g, ''));

async function moGioHang(page: Page) {
  await page.goto('https://cart.lazada.vn/cart', { waitUntil: 'domcontentloaded' });
}
const dongSP = (page: Page, i: number) =>
  page.locator('.next-number-picker').nth(i)
    .locator("xpath=ancestor::div[.//*[contains(@class,'next-checkbox')]][1]");

const oTich  = (row: Locator) => row.locator('.next-checkbox-wrapper, .next-checkbox').first();
const daTich = async (row: Locator) => row.locator('input[type="checkbox"]').first().isChecked();
const oSL     = (row: Locator) => row.locator('.next-number-picker').getByRole('textbox');
const nutTang = (row: Locator) => row.locator('.next-number-picker-handler-up');
const nutGiam = (row: Locator) => row.locator('.next-number-picker-handler-down');


// Giá đơn vị: số có dấu phân cách nghìn đầu tiên, bỏ qua dạng "1,500k+"
const layGia = async (row: Locator) => {
  const text = await row.innerText();
  const m = text.match(/\d{1,3}(?:[.,]\d{3})+(?!\d|\s*k)/i);
  return Number(m![0].replace(/[^\d]/g, ''));
};

const laySoTien = async (loc: Locator) => {
  const m = (await loc.innerText()).match(/₫\s*([\d.,]+)/);
  return Number(m![1].replace(/[^\d]/g, ''));
};

// Đưa 1 dòng về trạng thái đầu: bỏ tích, số lượng = 1
async function datLai(row: Locator) {
  if (await daTich(row)) await oTich(row).click();
  while (Number(await oSL(row).inputValue()) > 1) {
    const truoc = await oSL(row).inputValue();
    await nutGiam(row).click();
    await expect(oSL(row)).not.toHaveValue(truoc);
  }
}

async function datLaiTatCa(page: Page) {
  const n = await page.locator('.next-number-picker').count();
  for (let i = 0; i < n; i++) await datLai(dongSP(page, i));
}

test('TC-ORDER-010 @mobile - Thanh nút Mua cố định, không bị che hay tràn ngang', async ({ page }) => {
  await moSanPham(page);

  // In ra để kiểm tra: phải là khung điện thoại, URL không bị chuyển sang trang khác
  console.log(page.url(), page.viewportSize());
  await page.screenshot({ path: 'mobile-pdp.png' });

  const muaNgay = page.getByText(/^(mua ngay|buy now)$/i).last();

  await page.evaluate(() => window.scrollTo(0, 1500));
  await expect(muaNgay).toBeVisible({ timeout: 15000 });
  await expect(muaNgay).toBeInViewport();

  // Cuộn thêm: thanh nút phải đứng yên (cố định)
  const truoc = await muaNgay.boundingBox();
  await page.evaluate(() => window.scrollBy(0, 500));
  await page.waitForTimeout(500);
  const sau = await muaNgay.boundingBox();
  expect(truoc).not.toBeNull();
  expect(sau).not.toBeNull();
  expect(Math.abs(sau!.y - truoc!.y)).toBeLessThan(5);

  // Không bị phần tử khác che (ví dụ nút "Mở App" nổi)
  const biChe = await muaNgay.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return !(top === el || el.contains(top));
  });
  expect(biChe).toBe(false);

  // Không tràn ngang
  const tran = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(tran).toBeLessThanOrEqual(0);
});

test('TC-ORDER-012 - Tăng/giảm số lượng trong giỏ hàng', async ({ page }) => {
  await moGioHang(page);
  await datLaiTatCa(page);

  const sp = dongSP(page, 0);
  const tongTien = page.getByText(/^Subtotal/).locator('..');

  expect(await laySoTien(tongTien)).toBe(0);

  await oTich(sp).click();
  await expect.poll(() => daTich(sp)).toBe(true);
  await expect.poll(() => laySoTien(tongTien)).toBeGreaterThan(0);

  const soLuong = Number(await oSL(sp).inputValue());
  const tong1 = await laySoTien(tongTien);
  const donGia = tong1 / soLuong;

  await nutTang(sp).click();
  await expect(oSL(sp)).toHaveValue(String(soLuong + 1));
  await expect.poll(() => laySoTien(tongTien), { timeout: 15000 }).toBe(donGia * (soLuong + 1));

  await nutGiam(sp).click();
  await expect(oSL(sp)).toHaveValue(String(soLuong));
  await expect.poll(() => laySoTien(tongTien), { timeout: 15000 }).toBe(tong1);
});


test('TC-ORDER-014 - Tổng tạm tính = (P1 × 2) + (P2 × 1)', async ({ page }) => {
  await moGioHang(page);
  await datLaiTatCa(page);

  const sp1 = dongSP(page, 0);
  const sp2 = dongSP(page, 1);
  const tamTinh = page.getByText(/^Subtotal/).locator('..');

  const p1 = await layGia(sp1);
  const p2 = await layGia(sp2);

  // Bước 1: Tích chọn cả hai sản phẩm
  await oTich(sp1).click();
  await expect.poll(() => daTich(sp1)).toBe(true);

  await oTich(sp2).click();
  await expect.poll(() => daTich(sp2)).toBe(true);

  // Kiểm tra lại trạng thái cả hai checkbox
  await expect.poll(() => daTich(sp1)).toBe(true);
  await expect.poll(() => daTich(sp2)).toBe(true);

  // Bước 2: Tăng số lượng SP1 lên 2
  await nutTang(sp1).click();

  await expect(oSL(sp1)).toHaveValue('2');
  await expect(oSL(sp2)).toHaveValue('1');

  // Bước 3: Kiểm tra checkbox sau khi cập nhật số lượng
  await expect.poll(() => daTich(sp1)).toBe(true);
  await expect.poll(() => daTich(sp2)).toBe(true);

  // Bước 4: Kiểm tra tổng tạm tính
  await expect.poll(
    () => laySoTien(tamTinh),
    { timeout: 15000 }
  ).toBe(p1 * 2 + p2);
});

test('TC-ORDER-017 - Không cho phép thanh toán khi chưa chọn sản phẩm', async ({ page }) => {
  await moGioHang(page);
  await datLaiTatCa(page);   // đảm bảo không sản phẩm nào được chọn

  const nutThanhToan = page.getByRole('button', { name: /confirm cart|check ?out/i });
  await expect(nutThanhToan).toBeVisible();

  if (await nutThanhToan.isEnabled()) {
    await nutThanhToan.click();
    await expect(page.getByText(/please select/i)).toBeVisible();
  } else {
    await expect(nutThanhToan).toBeDisabled();
  }

  await expect(page).toHaveURL(/cart/);
});