import { describe, expect, it } from "vitest";
import { displayThemes, getPreviewThemes } from "../shop";
import { getThemePresentation } from "../themePresentation";

describe("ERD 기반 상점 테마 어댑터", () => {
  it("keeps the Christmas gift private until granted and never duplicates it", async () => {
    const { data } = await getPreviewThemes(1, "name,asc");
    const gift = { themeId: "theme_christmas", name: "크리스마스", price: 0 };
    const page = { ...data, items: [...data.items, gift] };
    expect(displayThemes(page, "name,asc")).not.toContainEqual(gift);
    for (const sort of ["name,asc", "price,asc", "price,desc"]) {
      expect(displayThemes(page, sort, true).filter(item => item.themeId === gift.themeId)).toEqual([gift]);
    }
  });
  it("includes the free default theme exactly once and respects the selected sort", async () => {
    const { data } = await getPreviewThemes(1, "name,asc");
    const items = displayThemes(data, "name,asc");
    expect(items.map((item) => item.name)).toEqual([
      "고양이 드림", "기본 테마", "네온 나이트", "마인크래프트", "젤리 팝",
    ]);
    expect(displayThemes({ ...data, items }, "price,asc")).toHaveLength(5);
    expect(displayThemes(data, "price,asc")[0].themeId).toBe("theme_classic");
    expect(displayThemes(data, "price,desc")[4].themeId).toBe("theme_classic");
    expect(data.items).toHaveLength(4);
  });
  it("keeps presentation fields out of the theme DTO", async () => {
    const { data } = await getPreviewThemes(1, "price,asc");
    expect(Object.keys(data.items[0]).sort()).toEqual([
      "name",
      "price",
      "themeId",
    ]);
    expect(
      data.items.every(
        (theme, index) => !index || data.items[index - 1].price <= theme.price,
      ),
    ).toBe(true);
  });
  it("supports descending prices and empty pages", async () => {
    const { data } = await getPreviewThemes(1, "price,desc");
    expect(
      data.items.every(
        (theme, index) => !index || data.items[index - 1].price >= theme.price,
      ),
    ).toBe(true);
    const empty = await getPreviewThemes(data.totalPages + 1, "name,asc");
    expect(empty.data.items).toEqual([]);
    expect(empty.data.totalElements).toBe(data.totalElements);
    const pages = await Promise.all(
      Array.from({ length: data.totalPages }, (_, index) =>
        getPreviewThemes(index + 1, "name,asc"),
      ),
    );
    const all = pages.flatMap(({ data: page }) => page.items);
    expect(all).toHaveLength(data.totalElements);
    expect(new Set(all.map((theme) => theme.themeId)).size).toBe(all.length);
    expect(all.map((theme) => theme.themeId).sort()).toEqual([
      "theme_cat",
      "theme_jelly",
      "theme_minecraft",
      "theme_neon",
    ]);
  });
  it("rejects invalid query conditions", async () => {
    await expect(getPreviewThemes(0, "name,asc")).rejects.toThrow();
    await expect(getPreviewThemes(1, "unknown,asc")).rejects.toThrow();
  });
  it("uses fallback colors without a product description for unknown theme IDs", () => {
    for (const id of [
      "unknown-server-theme",
      "__proto__",
      "constructor",
      "toString",
    ]) {
      const presentation = getThemePresentation(id);
      expect(presentation.description).toBeUndefined();
      expect(presentation.colors).toHaveLength(5);
    }
  });
});
