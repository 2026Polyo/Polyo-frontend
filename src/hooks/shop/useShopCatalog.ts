import { useEffect, useState } from "react";
import { creditApi } from "../../api";
import type { ThemePage } from "../../features/shop";
import { reportError, type ReportedError } from "../../utils/reportedError";

export type ShopCatalogState =
  | { status: "loading" }
  | { status: "error"; error: ReportedError; refreshing: boolean }
  | {
      status: "ready";
      data: ThemePage;
      appliedSort: string;
      refreshing: boolean;
      refreshError: ReportedError | null;
    };

export function useShopCatalog() {
  const [catalog, setCatalog] = useState<ShopCatalogState>({
    status: "loading",
  });
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState("name,asc");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;
    // Keep the current page or error visible while fetching its replacement.
    setCatalog((current) =>
      current.status === "loading" ? current : { ...current, refreshing: true },
    );

    creditApi
      .getShopThemes(page, sort)
      .then((data) => {
        if (active)
          setCatalog({
            status: "ready",
            data,
            appliedSort: sort,
            refreshing: false,
            refreshError: null,
          });
      })
      .catch(() => {
        if (active)
          setCatalog((current) =>
            current.status === "ready"
              ? {
                  ...current,
                  refreshing: false,
                  refreshError: reportError(current.refreshError, "목록을 새로 불러오지 못했어요."),
                }
              : {
                  status: "error",
                  refreshing: false,
                  error: reportError(current.status === "error" ? current.error : null, "상품을 불러오지 못했어요."),
                },
          );
      });

    // 이전 조회 결과가 최신 정렬·페이지 결과를 덮어쓰지 않도록 한다.
    return () => {
      active = false;
    };
  }, [page, sort, retryCount]);

  function changeSort(nextSort: string) {
    if (nextSort === sort && page === 1) setRetryCount((count) => count + 1);
    setSort(nextSort);
    setPage(1);
  }

  function changePage(nextPage: number) {
    // A failed request can leave the displayed page different from the requested page.
    if (nextPage === page) setRetryCount((count) => count + 1);
    else setPage(nextPage);
  }

  return {
    catalog,
    page,
    sort: catalog.status === "ready" && catalog.refreshError
      ? catalog.appliedSort
      : sort,
    setPage: changePage,
    changeSort,
    retry: () => setRetryCount((count) => count + 1),
  };
}
