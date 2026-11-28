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
  await page.goto('https://www.lazada.vn/products/pdp-i3316817347.html', { waitUntil: 'domcontentloaded' });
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

// Giá đơn vị: số có dấu phân cách nghìn đầu tiên trong dòng
const layGia = async (row: Locator) => {
  const m = (await row.innerText()).match(/\d{1,3}(?:[.,]\d{3})+/);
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

test('TC-ORDER-010 - Thanh nút Mua/Thêm giỏ hàng cố định, không bị che hay tràn ngang', async ({ page }) => {
  await moSanPham(page);
  console.log(await page.evaluate(() => `${innerWidth}x${innerHeight} | ${navigator.userAgent}`));
console.log(page.url());

  const themGio = page.getByRole('button', { name: /add to cart|thêm vào giỏ/i });
  const muaNgay = page.getByRole('button', { name: /buy now|mua ngay/i });

  // 1. Cả hai nút hiển thị
  await expect(themGio).toBeVisible();
  await expect(muaNgay).toBeVisible();
  const truoc = await themGio.boundingBox();

  // 2. Cuộn xuống: nút vẫn nằm trong khung nhìn và giữ nguyên vị trí (cố định)
await page.evaluate(() => window.scrollBy(0, 1500));
  await expect(themGio).toBeInViewport();
  await expect(muaNgay).toBeInViewport();
  const sau = await themGio.boundingBox();
  expect(Math.abs(sau!.y - truoc!.y)).toBeLessThan(5);

  // 3. Không bị phần tử khác che
  const biChe = await themGio.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return !(top === el || el.contains(top));
  });
  expect(biChe).toBe(false);

  // 4. Không tràn ngang
  const tran = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(tran).toBeLessThanOrEqual(0);
});


// test('TC-ORDER-012 - Tăng/giảm số lượng trong giỏ hàng', async ({ page }) => {
//   await moGioHang(page);
//     const laySoTien = async (loc: Locator) => {
//     const text = await loc.innerText();
//     const m = text.match(/₫\s*([\d.,]+)/);
//     return Number(m![1].replace(/[^\d]/g, ''));
//     };

//     // trong test:
//     const tongTien = page.getByText(/^Subtotal/).locator('..');

//   const picker   = page.locator('.next-number-picker').first();
//   const oSoLuong = picker.getByRole('textbox');
//   const tang     = picker.locator('.next-number-picker-handler-up');
//   const giam     = picker.locator('.next-number-picker-handler-down');

//   const khungChon = page.locator('.next-checkbox').nth(2);   // Land Cruiser
//   const daChon = async () => (await khungChon.getAttribute('class'))?.includes('checked');

//   // Ban đầu chưa tích: tổng = 0
//   await expect.poll(daChon).toBeFalsy();
//   expect(await laySoTien(tongTien)).toBe(0);

//   // Tích chọn: tổng > 0
//   await khungChon.click();
//   await expect.poll(daChon).toBeTruthy();
//   await expect.poll(() => laySoTien(tongTien)).toBeGreaterThan(0);

//   const soLuong = Number(await oSoLuong.inputValue());
//   const tong1   = await laySoTien(tongTien);
//   const donGia  = tong1 / soLuong;

//   // Tăng 1: tổng = đơn giá × (số lượng + 1)
//   await tang.click();
//   await expect(oSoLuong).toHaveValue(String(soLuong + 1));
//   await expect.poll(() => laySoTien(tongTien)).toBe(donGia * (soLuong + 1));

//   // Giảm 1: tổng quay về như cũ
//   await giam.click();
//   await expect(oSoLuong).toHaveValue(String(soLuong));
//   await expect.poll(() => laySoTien(tongTien)).toBe(tong1);
// });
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

  // SP1 số lượng 2, SP2 số lượng 1
  await nutTang(sp1).click();
  await expect(oSL(sp1)).toHaveValue('2');
  await expect(oSL(sp2)).toHaveValue('1');

  // Tích chọn cả hai
  await oTich(sp1).click();
  await oTich(sp2).click();
  await expect.poll(() => daTich(sp1)).toBe(true);
  await expect.poll(() => daTich(sp2)).toBe(true);

  // Tổng tạm tính chính xác
  await expect.poll(() => laySoTien(tamTinh), { timeout: 15000 }).toBe(p1 * 2 + p2 * 1);
});