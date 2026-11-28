import { test, expect, Page } from "@playwright/test";

// Hàm đóng popup quảng cáo nếu xuất hiện sau khi mở trang Lazada
async function closePopupIfAny(page: Page) {
  try {
    const closeBtn = page
      .locator(
        '.baxia-dialog-close, [aria-label="Close"], button:has-text("×"), .rax-view-v2 >> text="×"',
      )
      .first();
    if (await closeBtn.isVisible({ timeout: 3000 })) {
      await closeBtn.click();
    }
  } catch {
    // Bỏ qua nếu không có popup
  }
}

// Hàm lấy ô tìm kiếm trên header Lazada
function getSearchInput(page: Page) {
  return page
    .locator(
      '#q, input[type="search"], input[placeholder*="Tìm kiếm trên Lazada" i]',
    )
    .first();
}

// Hàm lấy nút kính lúp Tìm kiếm trên header
function getSearchButton(page: Page) {
  return page
    .locator(
      '.search-box__button--1oH7, button:has-text("TÌM KIẾM"), button:has-text("SEARCH")',
    )
    .first();
}

test.describe("Module SEARCH - Thanh tìm kiếm (Phạm Quang Thiện)", () => {
  test("TC-SEARCH-002 - Tìm kiếm với từ khóa tiếng Việt có dấu hợp lệ", async ({
    page,
  }) => {
    await page.goto("https://www.lazada.vn/", {
      waitUntil: "domcontentloaded",
    });
    await closePopupIfAny(page);

    // Bước 1: Nhập 'áo thun' vào ô tìm kiếm
    const searchInput = getSearchInput(page);
    await searchInput.fill("áo thun");

    // Bước 2: Nhấn nút Tìm kiếm
    await getSearchButton(page).click();

    // Expected Result: Chuyển sang trang kết quả (/catalog/ hoặc /tag/) hiển thị danh sách sản phẩm
    await expect(page).toHaveURL(/\/(catalog|tag)\/.*q=/);
    const productItems = page.locator('[data-qa-locator="product-item"]');
    await expect(productItems.first()).toBeVisible({ timeout: 15000 });
  });

  test("TC-SEARCH-003 - Tìm kiếm với từ khóa không dấu và chữ in hoa bằng phím Enter", async ({
    page,
  }) => {
    await page.goto("https://www.lazada.vn/", {
      waitUntil: "domcontentloaded",
    });
    await closePopupIfAny(page);

    // Bước 1: Nhập 'AO THUN'
    const searchInput = getSearchInput(page);
    await searchInput.fill("AO THUN");

    // Bước 2: Nhấn phím Enter trên bàn phím
    await searchInput.press("Enter");

    // Expected Result: Hệ thống nhận diện từ khóa tương đương và trả về danh sách sản phẩm
    await expect(page).toHaveURL(/\/(catalog|tag)\/.*q=/);
    const productItems = page.locator('[data-qa-locator="product-item"]');
    await expect(productItems.first()).toBeVisible({ timeout: 15000 });
  });

  test("TC-SEARCH-004 - Tìm kiếm với từ khóa có khoảng trắng thừa đầu/cuối", async ({
    page,
  }) => {
    await page.goto("https://www.lazada.vn/", {
      waitUntil: "domcontentloaded",
    });
    await closePopupIfAny(page);

    // Bước 1: Nhập từ khóa có dấu cách thừa theo dữ liệu test Excel
    const searchInput = getSearchInput(page);
    await searchInput.fill("   tai_nghe bluetooth   ");

    // Bước 2: Nhấn Tìm kiếm
    await getSearchButton(page).click();

    // Expected Result: Hệ thống tự động cắt khoảng trắng thừa (trim) và trả về kết quả
    await expect(page).toHaveURL(/\/(catalog|tag)\/.*q=/);
    const productItems = page.locator('[data-qa-locator="product-item"]');
    await expect(productItems.first()).toBeVisible({ timeout: 15000 });
  });

  test("TC-SEARCH-005 - Tìm kiếm với chuỗi ký tự rất dài (256 ký tự)", async ({
    page,
  }) => {
    await page.goto("https://www.lazada.vn/", {
      waitUntil: "domcontentloaded",
    });
    await closePopupIfAny(page);

    // Bước 1: Dán chuỗi 256 ký tự vào ô tìm kiếm
    const longKeyword = "a".repeat(256);
    const searchInput = getSearchInput(page);
    await searchInput.fill(longKeyword);

    // Bước 2: Nhấn Tìm kiếm
    await getSearchButton(page).click();
    await page.waitForLoadState("domcontentloaded");

    // Expected Result: Xử lý an toàn, không lỗi giao diện (không bị tràn chiều ngang màn hình)
    // Lưu ý: Case này tái hiện lỗi giao diện tràn chữ (Bug_Log)
    const isHorizontalOverflow = await page.evaluate(() => {
      return (
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth
      );
    });
    expect(isHorizontalOverflow).toBe(false);
  });

  test("TC-SEARCH-019 - Tìm kiếm khi ô trống hoặc chỉ chứa khoảng trắng", async ({
    page,
  }) => {
    await page.goto("https://www.lazada.vn/", {
      waitUntil: "domcontentloaded",
    });
    await closePopupIfAny(page);

    const searchInput = getSearchInput(page);
    const searchBtn = getSearchButton(page);

    // Bước 1: Để trống ô tìm kiếm -> nhấn Tìm kiếm
    await searchInput.fill("");
    await searchBtn.click();
    await expect(page).not.toHaveURL(/catalog\/\?/);

    // Bước 2: Nhập toàn dấu cách ('     ') -> nhấn Tìm kiếm
    // Expected Result: Không thực hiện tìm kiếm rỗng, giữ nguyên trang hiện tại
    // Lưu ý: Case này tái hiện lỗi Lazada vẫn điều hướng sang trang kết quả ngẫu nhiên (Bug_Log)
    await searchInput.fill("     ");
    await searchBtn.click();
    await page.waitForTimeout(2000);
    await expect(page).not.toHaveURL(/catalog\/\?/);
  });

  test("TC-SEARCH-020 - Tìm kiếm từ khóa không tồn tại và chuỗi ký tự đặc biệt/XSS", async ({
    page,
  }) => {
    let alertTriggered = false;
    page.on("dialog", async (dialog) => {
      alertTriggered = true;
      await dialog.dismiss();
    });

    await page.goto("https://www.lazada.vn/", {
      waitUntil: "domcontentloaded",
    });
    await closePopupIfAny(page);

    // Bước 1: Tìm từ khóa không tồn tại 'xyzqwe123456zzz'
    const searchInput = getSearchInput(page);
    await searchInput.fill("xyzqwe123456zzz");
    await getSearchButton(page).click();
    await page.waitForLoadState("domcontentloaded");

    // Expected Result 1: Hiển thị thông báo 'Không tìm thấy kết quả' / 'Search No Result'
    // Lưu ý: Case này tái hiện lỗi Lazada trả về hàng ngàn sản phẩm không liên quan (Bug_Log)
    const noResultText = page
      .getByText(/Không tìm thấy kết quả|Search No Result/i)
      .first();
    await expect(noResultText).toBeVisible({ timeout: 5000 });

    // Bước 2: Tìm chuỗi XSS '<script>alert(1)</script>'
    await page.goto("https://www.lazada.vn/", {
      waitUntil: "domcontentloaded",
    });
    await closePopupIfAny(page);
    await getSearchInput(page).fill("<script>alert(1)</script>");
    await getSearchButton(page).click();
    await page.waitForTimeout(2000);

    // Expected Result 2: Chuỗi script bị vô hiệu hóa, không chạy popup alert
    expect(alertTriggered).toBe(false);
  });
});
