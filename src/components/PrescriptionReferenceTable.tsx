"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  MOCK_PRESCRIPTION_REFERENCES,
  type PrescriptionReferenceRow,
} from "@/data/mockPrescriptionReferences";
import type { PrescriptionMappingHint } from "@/types/prescriptionReferenceApi";
import styles from "./PrescriptionReferenceTable.module.css";

type PrescriptionReferenceTableProps = {
  /**
   * Sales Order Item UUID — OData query uses $filter on ZSalesOrderItemID.
   * Pass from C4C item detail context when embedded.
   */
  salesOrderItemId?: string;
  /** Optional: pass rows from parent (skips /api/prescription-references) */
  rows?: PrescriptionReferenceRow[];
  /** Use mock JSON instead of live OData */
  useMock?: boolean;
};

/** Dev default — align with your CAP data or mock rows; override via prop from host. */
const DEFAULT_SALES_ORDER_ITEM_ID =
  "5b2a1c3d-8e9f-4a2b-9d3c-123456789002";

/** Display format: DD.MM.YYYY HH:mm */
function formatCreatedOn(iso: string): string {
  if (!iso.trim()) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dd}.${mm}.${yyyy} ${hh}:${min}`;
}

function rowMatchesQuery(row: PrescriptionReferenceRow, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    row.prescriptionId,
    row.userName,
    String(row.matchedQuantity),
    formatCreatedOn(row.createdOn),
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}

function rowKey(row: PrescriptionReferenceRow, index: number): string {
  const base = `${row.prescriptionId}|${row.createdOn}|${row.itemUUID}`;
  return `${base}|${index}`;
}

type SortableColumn = "prescriptionId" | "userName";

function compareStrings(a: string, b: string, dir: "asc" | "desc"): number {
  const cmp = a.localeCompare(b, undefined, {
    sensitivity: "base",
    numeric: true,
  });
  return dir === "asc" ? cmp : -cmp;
}

function sortRows(
  rows: PrescriptionReferenceRow[],
  column: SortableColumn | null,
  dir: "asc" | "desc",
): PrescriptionReferenceRow[] {
  if (!column) return rows;
  const copy = [...rows];
  copy.sort((r1, r2) => {
    const v1 = column === "prescriptionId" ? r1.prescriptionId : r1.userName;
    const v2 = column === "prescriptionId" ? r2.prescriptionId : r2.userName;
    return compareStrings(v1, v2, dir);
  });
  return copy;
}

function IconSortAsc() {
  return (
    <svg
      className={styles.sortMenuIcon}
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path d="M3 12h4M3 9h6M3 6h8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M12 4v7M9.5 6.5L12 4l2.5 2.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconSortDesc() {
  return (
    <svg
      className={styles.sortMenuIcon}
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path d="M3 4h4M3 7h6M3 10h8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M12 12V5M9.5 9.5L12 12l2.5-2.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconRemoveSort() {
  return (
    <svg
      className={styles.sortMenuIcon}
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M8 2.5a5.5 5.5 0 1 0 3.2 10M12.5 8H8"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path d="M11 5l3 3M14 5l-3 3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

function IconHeaderSortNeutral() {
  return (
    <svg
      className={styles.sortChevronInactive}
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
    >
      <path d="M3 4.5L6 1.5l3 3M3 7.5l3 3 3-3" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconHeaderSortActive({ direction }: { direction: "asc" | "desc" }) {
  return (
    <svg
      className={styles.sortChevron}
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
    >
      {direction === "asc" ? (
        <path d="M3 7.5l3-3 3 3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M3 4.5l3 3 3-3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}

type SortColumnHeaderProps = {
  label: string;
  column: SortableColumn;
  sortColumn: SortableColumn | null;
  sortDirection: "asc" | "desc";
  menuOpenColumn: SortableColumn | null;
  onToggleMenu: (col: SortableColumn) => void;
  onSortAsc: (col: SortableColumn) => void;
  onSortDesc: (col: SortableColumn) => void;
  onRemoveSort: () => void;
};

/** Mark portaled menu / header trigger for outside-click handling */
const SORT_MENU_SELECTOR = "[data-prescription-sort-menu]";
const SORT_TRIGGER_SELECTOR = "[data-prescription-sort-trigger]";

function SortColumnHeader({
  label,
  column,
  sortColumn,
  sortDirection,
  menuOpenColumn,
  onToggleMenu,
  onSortAsc,
  onSortDesc,
  onRemoveSort,
}: SortColumnHeaderProps) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(
    null,
  );

  const menuOpen = menuOpenColumn === column;
  const isActive = sortColumn === column;
  const ariaSort =
    isActive && sortDirection === "asc"
      ? "ascending"
      : isActive && sortDirection === "desc"
        ? "descending"
        : "none";

  useLayoutEffect(() => {
    if (!menuOpen || !btnRef.current) {
      setMenuPos(null);
      return;
    }
    const r = btnRef.current.getBoundingClientRect();
    setMenuPos({ top: r.bottom + 2, left: r.left });
  }, [menuOpen, menuOpenColumn, column]);

  useEffect(() => {
    if (!menuOpen) return;
    const sync = () => {
      if (!btnRef.current) return;
      const r = btnRef.current.getBoundingClientRect();
      setMenuPos({ top: r.bottom + 2, left: r.left });
    };
    window.addEventListener("scroll", sync, true);
    window.addEventListener("resize", sync);
    return () => {
      window.removeEventListener("scroll", sync, true);
      window.removeEventListener("resize", sync);
    };
  }, [menuOpen]);

  const menuPortal =
    menuOpen &&
    menuPos &&
    typeof document !== "undefined" &&
    createPortal(
      <div
        className={styles.sortMenu}
        role="menu"
        data-prescription-sort-menu=""
        style={{ top: menuPos.top, left: menuPos.left }}
      >
        <button
          type="button"
          role="menuitem"
          className={styles.sortMenuItem}
          onClick={() => onSortAsc(column)}
        >
          <IconSortAsc />
          Sort Ascending
        </button>
        <button
          type="button"
          role="menuitem"
          className={styles.sortMenuItem}
          onClick={() => onSortDesc(column)}
        >
          <IconSortDesc />
          Sort Descending
        </button>
        <button
          type="button"
          role="menuitem"
          className={styles.sortMenuItem}
          onClick={onRemoveSort}
        >
          <IconRemoveSort />
          Remove Sorting
        </button>
      </div>,
      document.body,
    );

  return (
    <th scope="col" className={styles.sortableTh} aria-sort={ariaSort}>
      <button
        ref={btnRef}
        type="button"
        className={styles.columnHeaderBtn}
        data-prescription-sort-trigger=""
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        aria-label={`${label}, open sorting options`}
        onClick={() => onToggleMenu(column)}
      >
        <span>{label}</span>
        {isActive ? (
          <IconHeaderSortActive direction={sortDirection} />
        ) : (
          <IconHeaderSortNeutral />
        )}
      </button>
      {menuPortal}
    </th>
  );
}

export function PrescriptionReferenceTable({
  salesOrderItemId = DEFAULT_SALES_ORDER_ITEM_ID,
  rows: rowsProp,
  useMock = false,
}: PrescriptionReferenceTableProps) {
  const [apiRows, setApiRows] = useState<PrescriptionReferenceRow[] | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [mappingHint, setMappingHint] = useState<PrescriptionMappingHint | null>(
    null,
  );

  const fromParent = rowsProp !== undefined;

  useEffect(() => {
    if (fromParent || useMock) {
      setApiRows(null);
      setApiError(null);
      setMappingHint(null);
      return;
    }

    let cancelled = false;
    setApiRows(null);
    setApiError(null);
    setMappingHint(null);

    (async () => {
      try {
        const q = new URLSearchParams({
          salesOrderItemId,
        });
        const res = await fetch(`/api/prescription-references?${q}`, {
          cache: "no-store",
        });
        const data = (await res.json()) as {
          rows?: PrescriptionReferenceRow[];
          mappingHint?: PrescriptionMappingHint;
          error?: { message?: string };
        };
        if (cancelled) return;
        if (!res.ok) {
          setApiError(
            data?.error?.message ?? `Request failed (${res.status})`,
          );
          setApiRows([]);
          return;
        }
        setApiRows(data.rows ?? []);
        setMappingHint(data.mappingHint ?? null);
      } catch (e) {
        if (!cancelled) {
          setApiError(e instanceof Error ? e.message : "Request failed");
          setApiRows([]);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [fromParent, useMock, salesOrderItemId]);

  const sourceRows = useMemo(() => {
    if (fromParent) return rowsProp;
    if (useMock) return MOCK_PRESCRIPTION_REFERENCES;
    return apiRows;
  }, [fromParent, useMock, rowsProp, apiRows]);

  const isLoading = !fromParent && !useMock && apiRows === null;

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchFieldId = useId();

  const [sortColumn, setSortColumn] = useState<SortableColumn | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [menuOpenColumn, setMenuOpenColumn] = useState<SortableColumn | null>(
    null,
  );

  const filteredRows = useMemo(() => {
    if (isLoading || sourceRows === null) return [];
    let rows = sourceRows;
    if (useMock) {
      rows = rows.filter((r) => r.itemUUID === salesOrderItemId);
    }
    return rows.filter((row) => rowMatchesQuery(row, searchQuery));
  }, [sourceRows, searchQuery, isLoading, useMock, salesOrderItemId]);

  const displayed = useMemo(
    () => sortRows(filteredRows, sortColumn, sortDirection),
    [filteredRows, sortColumn, sortDirection],
  );

  useEffect(() => {
    if (menuOpenColumn === null) return;
    const onDocMouseDown = (e: MouseEvent) => {
      const el = e.target;
      if (!(el instanceof Element)) return;
      if (el.closest(SORT_MENU_SELECTOR)) return;
      if (el.closest(SORT_TRIGGER_SELECTOR)) return;
      setMenuOpenColumn(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpenColumn(null);
    };
    document.addEventListener("mousedown", onDocMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpenColumn]);

  const toggleSortMenu = (col: SortableColumn) => {
    setMenuOpenColumn((open) => (open === col ? null : col));
  };

  const handleSortAsc = (col: SortableColumn) => {
    setSortColumn(col);
    setSortDirection("asc");
    setMenuOpenColumn(null);
  };

  const handleSortDesc = (col: SortableColumn) => {
    setSortColumn(col);
    setSortDirection("desc");
    setMenuOpenColumn(null);
  };

  const handleRemoveSort = () => {
    setSortColumn(null);
    setMenuOpenColumn(null);
  };

  const count = displayed.length;
  const hasRows =
    !isLoading &&
    sourceRows !== null &&
    Array.isArray(sourceRows) &&
    (useMock
      ? sourceRows.some((r) => r.itemUUID === salesOrderItemId)
      : sourceRows.length > 0);

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) {
      setSearchQuery("");
    }
  }, [searchOpen]);

  return (
    <section className={styles.section} aria-labelledby="prescription-ref-heading">
      <header className={styles.sectionHeader}>
        <h2 id="prescription-ref-heading" className={styles.heading}>
          {isLoading
            ? "Prescription Reference"
            : `Prescription Reference (${count})`}
        </h2>
        {hasRows ? (
          <div className={styles.toolbar}>
            {searchOpen ? (
              <input
                ref={searchInputRef}
                id={searchFieldId}
                type="search"
                className={styles.searchInput}
                placeholder="Search…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setSearchOpen(false);
                  }
                }}
                aria-label="Filter prescription references"
              />
            ) : null}
            <button
              type="button"
              className={styles.toolbarButton}
              aria-label={searchOpen ? "Close search" : "Open search"}
              aria-expanded={searchOpen}
              aria-controls={searchOpen ? searchFieldId : undefined}
              onClick={() => setSearchOpen((open) => !open)}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.2" />
                <path
                  d="M10 10l3.5 3.5"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        ) : null}
      </header>

      {isLoading ? (
        <p className={styles.loading} role="status">
          Loading prescription references…
        </p>
      ) : apiError && !useMock && !fromParent ? (
        <p className={styles.error} role="alert">
          {apiError}
        </p>
      ) : !hasRows && mappingHint && !useMock && !fromParent ? (
        <p className={styles.hint} role="status">
          {mappingHint.message} OData returned {mappingHint.rawCount} record(s).
          Property names:{" "}
          <code className={styles.hintCode}>
            {mappingHint.firstEntityPropertyNames.join(", ")}
          </code>
          . Set CLINIMED_ODATA_PRESCRIPTION_ID_FIELD in .env.local to your
          prescription id element name if it is not listed.
        </p>
      ) : !hasRows ? (
        <p className={styles.empty} role="status">
          No prescription references found.
        </p>
      ) : count === 0 ? (
        <p className={styles.empty} role="status">
          No matching prescription references.
        </p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <SortColumnHeader
                  label="Prescription ID"
                  column="prescriptionId"
                  sortColumn={sortColumn}
                  sortDirection={sortDirection}
                  menuOpenColumn={menuOpenColumn}
                  onToggleMenu={toggleSortMenu}
                  onSortAsc={handleSortAsc}
                  onSortDesc={handleSortDesc}
                  onRemoveSort={handleRemoveSort}
                />
                <th scope="col">Matched Quantity</th>
                <th scope="col">Created On</th>
                <SortColumnHeader
                  label="User Name"
                  column="userName"
                  sortColumn={sortColumn}
                  sortDirection={sortDirection}
                  menuOpenColumn={menuOpenColumn}
                  onToggleMenu={toggleSortMenu}
                  onSortAsc={handleSortAsc}
                  onSortDesc={handleSortDesc}
                  onRemoveSort={handleRemoveSort}
                />
              </tr>
            </thead>
            <tbody>
              {displayed.map((row, index) => (
                <tr key={rowKey(row, index)}>
                  <td>
                    {row.prescriptionHref ? (
                      <a
                        href={row.prescriptionHref}
                        className={styles.prescriptionLink}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {row.prescriptionId}
                      </a>
                    ) : (
                      row.prescriptionId
                    )}
                  </td>
                  <td>{row.matchedQuantity}</td>
                  <td>{formatCreatedOn(row.createdOn)}</td>
                  <td>{row.userName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
