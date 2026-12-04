import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type Column,
  type ColumnDef,
  type ColumnFiltersState,
  type ColumnSizingState,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ArrowDown, ArrowUp, ChevronsUpDown, Columns3, Loader2 } from 'lucide-react';
import { cn, focusRing } from '@/lib/utils';
import { Button, Checkbox, Icon, Input } from '@/components/atoms';

export type DataTableView = 'table' | 'json';

export interface DataTableColumn<TRow> {
  id: string;
  header: string;
  /** Valeur brute utilisée pour le tri, le filtre et l'affichage par défaut. */
  accessor?: (row: TRow) => string | number | boolean | null | undefined;
  /** Rendu personnalisé de la cellule. */
  cell?: (row: TRow) => ReactNode;
  size?: number;
  numeric?: boolean;
  sortable?: boolean;
  filterable?: boolean;
  hideable?: boolean;
}

export interface DataTableProps<TRow> {
  columns: readonly DataTableColumn<TRow>[];
  data: readonly TRow[];
  getRowId: (row: TRow) => string;
  /** Hauteur du corps défilant (px). */
  height?: number;
  loading?: boolean;
  error?: string | null;
  emptyMessage?: string;
  onRetry?: () => void;
  selectable?: boolean;
  onSelectionChange?: (ids: string[]) => void;
  view?: DataTableView;
  defaultView?: DataTableView;
  onViewChange?: (view: DataTableView) => void;
  ariaLabel?: string;
  className?: string;
}

const JSON_LIMIT = 100;
const ROW_HEIGHT = 32;
const DEFAULT_COLUMN_SIZE = 180;

function toDisplay(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return String(value);
}

function asRecord(value: object): Record<string, unknown> {
  return value as Record<string, unknown>;
}

/**
 * Tableau de données : tri, filtres par colonne, redimensionnement, masquage,
 * sélection, virtualisation (100 000 lignes) et navigation clavier cellule par
 * cellule (`role="grid"`).
 */
export function DataTable<TRow extends object>({
  columns,
  data,
  getRowId,
  height = 460,
  loading = false,
  error = null,
  emptyMessage = 'aucune ligne',
  onRetry,
  selectable = false,
  onSelectionChange,
  view,
  defaultView = 'table',
  onViewChange,
  ariaLabel = 'Tableau de données',
  className,
}: DataTableProps<TRow>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>({});
  const [innerView, setInnerView] = useState<DataTableView>(defaultView);
  const [focusedCell, setFocusedCell] = useState<{ row: number; col: number } | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const currentView = view ?? innerView;

  const tableColumns = useMemo<ColumnDef<TRow>[]>(() => {
    const definitions: ColumnDef<TRow>[] = columns.map((column) => ({
      id: column.id,
      header: column.header,
      size: column.size ?? DEFAULT_COLUMN_SIZE,
      minSize: 80,
      maxSize: 640,
      enableSorting: column.sortable !== false,
      enableHiding: column.hideable !== false,
      enableColumnFilter: column.filterable !== false,
      accessorFn: (row) =>
        column.accessor ? column.accessor(row) : asRecord(row)[column.id],
      filterFn: 'includesString',
      sortingFn: column.numeric ? 'basic' : 'alphanumeric',
      cell: ({ row }) => {
        if (column.cell) return column.cell(row.original);
        const value = column.accessor
          ? column.accessor(row.original)
          : asRecord(row.original)[column.id];
        return (
          <span className={cn('block truncate', column.numeric && 'tabular-nums')}>
            {toDisplay(value)}
          </span>
        );
      },
    }));

    if (!selectable) return definitions;

    const selectionColumn: ColumnDef<TRow> = {
      id: '__select',
      header: ({ table }) => (
        <Checkbox
          size="sm"
          aria-label="Tout sélectionner"
          checked={table.getIsAllRowsSelected()}
          indeterminate={table.getIsSomeRowsSelected()}
          onChange={() => table.toggleAllRowsSelected()}
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          size="sm"
          aria-label={`Sélectionner la ligne ${row.index + 1}`}
          checked={row.getIsSelected()}
          onChange={() => row.toggleSelected()}
        />
      ),
      size: 40,
      minSize: 40,
      maxSize: 40,
      enableSorting: false,
      enableHiding: false,
      enableColumnFilter: false,
      enableResizing: false,
    };

    return [selectionColumn, ...definitions];
  }, [columns, selectable]);

  const table = useReactTable<TRow>({
    data: data as TRow[],
    columns: tableColumns,
    state: { sorting, columnFilters, rowSelection, columnVisibility, columnSizing },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: setColumnVisibility,
    onColumnSizingChange: setColumnSizing,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getRowId: (row) => getRowId(row),
    enableRowSelection: selectable,
    columnResizeMode: 'onChange',
    defaultColumn: { minSize: 80, maxSize: 640 },
  });

  const rows = table.getRowModel().rows;
  const visibleColumns = table.getVisibleLeafColumns();
  const filterableColumns = table
    .getAllLeafColumns()
    .filter((column) => column.getCanFilter() && column.id !== '__select');
  const hideableColumns = table.getAllLeafColumns().filter((column) => column.getCanHide());

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 12,
    initialRect: { width: 960, height: 480 },
  });

  const selectedIds = useMemo(
    () => Object.keys(rowSelection).filter((id) => rowSelection[id]),
    [rowSelection],
  );

  useEffect(() => {
    onSelectionChange?.(selectedIds);
  }, [selectedIds, onSelectionChange]);

  useEffect(() => {
    if (!focusedCell) return;
    const selector = `[data-cell="${focusedCell.row}-${focusedCell.col}"]`;
    const focus = (): void => {
      scrollRef.current?.querySelector<HTMLElement>(selector)?.focus();
    };
    focus();
    const timer = setTimeout(focus, 0);
    return () => clearTimeout(timer);
  }, [focusedCell]);

  const changeView = useCallback(
    (next: DataTableView): void => {
      if (view === undefined) setInnerView(next);
      onViewChange?.(next);
    },
    [view, onViewChange],
  );

  const handleGridKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const target = event.target as HTMLElement | null;
    const cell = target?.closest<HTMLElement>('[data-cell]');
    if (!cell?.dataset.cell) return;

    const [rawRow, rawCol] = cell.dataset.cell.split('-');
    const current = { row: Number(rawRow), col: Number(rawCol) };
    const lastRow = rows.length - 1;
    const lastCol = visibleColumns.length - 1;
    let next: { row: number; col: number } | null = null;

    switch (event.key) {
      case 'ArrowDown':
        next = { row: Math.min(lastRow, current.row + 1), col: current.col };
        break;
      case 'ArrowUp':
        next = { row: Math.max(0, current.row - 1), col: current.col };
        break;
      case 'ArrowRight':
        next = { row: current.row, col: Math.min(lastCol, current.col + 1) };
        break;
      case 'ArrowLeft':
        next = { row: current.row, col: Math.max(0, current.col - 1) };
        break;
      case 'Home':
        next = { row: current.row, col: 0 };
        break;
      case 'End':
        next = { row: current.row, col: lastCol };
        break;
      case 'PageDown':
        next = { row: Math.min(lastRow, current.row + 10), col: current.col };
        break;
      case 'PageUp':
        next = { row: Math.max(0, current.row - 10), col: current.col };
        break;
      default:
        return;
    }

    event.preventDefault();
    virtualizer.scrollToIndex(next.row, { align: 'auto' });
    setFocusedCell(next);
  };

  const resizeColumn = (event: KeyboardEvent<HTMLDivElement>, column: Column<TRow>): void => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const step = event.shiftKey ? 32 : 8;
    const next = Math.max(
      column.columnDef.minSize ?? 80,
      Math.min(column.columnDef.maxSize ?? 640, column.getSize() + (event.key === 'ArrowRight' ? step : -step)),
    );
    table.setColumnSizing((previous) => ({ ...previous, [column.id]: next }));
  };

  const jsonPayload = useMemo(() => {
    const source = rows.slice(0, JSON_LIMIT).map((row) => row.original);
    return JSON.stringify(source, null, 2);
  }, [rows]);

  return (
    <section
      aria-label={ariaLabel}
      className={cn(
        'flex min-h-0 w-full flex-col rounded border border-line bg-surface',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <p aria-live="polite" className="font-mono text-2xs uppercase tracking-terminal text-mute">
          {loading
            ? 'chargement…'
            : `${rows.length.toLocaleString('fr-FR')} ligne${rows.length > 1 ? 's' : ''}`}
        </p>

        {selectable && selectedIds.length > 0 ? (
          <span className="font-mono text-2xs text-matrix">{selectedIds.length} sélectionnée(s)</span>
        ) : null}

        <div className="ml-auto flex items-center gap-1.5">
          <div role="group" aria-label="Mode d’affichage" className="flex items-center gap-1">
            <Button
              variant={currentView === 'table' ? 'secondary' : 'ghost'}
              size="sm"
              aria-pressed={currentView === 'table'}
              onClick={() => changeView('table')}
            >
              tableau
            </Button>
            <Button
              variant={currentView === 'json' ? 'secondary' : 'ghost'}
              size="sm"
              aria-pressed={currentView === 'json'}
              onClick={() => changeView('json')}
            >
              JSON
            </Button>
          </div>

          {hideableColumns.length > 0 ? (
            <details className="relative">
              <summary
                className={cn(
                  'flex h-7 cursor-pointer list-none items-center gap-1 rounded-sm border border-transparent px-2',
                  'font-mono text-2xs uppercase tracking-terminal text-mute hover:text-matrix',
                  focusRing,
                )}
              >
                <Icon icon={Columns3} size="xs" />
                colonnes
              </summary>
              <div className="absolute right-0 z-20 mt-1 flex w-52 flex-col gap-1.5 rounded border border-line-strong bg-surface-2 p-2 shadow-panel">
                {hideableColumns.map((column) => (
                  <Checkbox
                    key={column.id}
                    size="sm"
                    label={columns.find((entry) => entry.id === column.id)?.header ?? column.id}
                    checked={column.getIsVisible()}
                    onChange={() => column.toggleVisibility()}
                  />
                ))}
              </div>
            </details>
          ) : null}
        </div>
      </div>

      {filterableColumns.length > 0 ? (
        <div className="flex items-center gap-2 overflow-x-auto border-b border-line bg-bg/40 px-3 py-1.5">
          {table.getHeaderGroups()[0]?.headers.map((header) => (
            <div
              key={`filter-${header.id}`}
              className="shrink-0"
              style={{ width: header.getSize() }}
            >
              {header.column.getCanFilter() ? (
                <Input
                  size="sm"
                  value={(header.column.getFilterValue() as string | undefined) ?? ''}
                  onChange={(event) => header.column.setFilterValue(event.target.value)}
                  placeholder="filtrer…"
                  aria-label={`Filtrer ${String(header.column.columnDef.header ?? header.id)}`}
                  className="text-2xs"
                  containerClassName="h-7 border-transparent bg-transparent px-1.5 focus-within:bg-surface-2"
                />
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {error ? (
        <div role="alert" className="flex flex-col items-start gap-2 p-4 font-mono text-xs text-danger">
          <span>{error}</span>
          {onRetry ? (
            <Button variant="danger" size="sm" onClick={onRetry}>
              réessayer
            </Button>
          ) : null}
        </div>
      ) : loading ? (
        <div
          role="status"
          className="flex flex-1 items-center justify-center gap-2 p-8 font-mono text-xs text-mute"
          style={{ height }}
        >
          <Icon icon={Loader2} size="sm" className="animate-spin" />
          chargement des lignes…
        </div>
      ) : rows.length === 0 ? (
        <p
          className="flex items-center justify-center p-8 font-mono text-xs text-mute"
          style={{ height }}
        >
          {emptyMessage}
        </p>
      ) : currentView === 'json' ? (
        <div className="min-h-0 overflow-auto" style={{ height }}>
          <p className="border-b border-line px-3 py-1.5 font-mono text-2xs text-mute">
            {Math.min(rows.length, JSON_LIMIT)} première(s) ligne(s), format brut
          </p>
          <pre
            aria-label="Lignes au format JSON"
            className="whitespace-pre p-3 font-mono text-2xs leading-relaxed text-ink/80"
          >
            {jsonPayload}
          </pre>
        </div>
      ) : (
        <div
          ref={scrollRef}
          role="grid"
          aria-label={ariaLabel}
          aria-rowcount={rows.length + 1}
          aria-colcount={visibleColumns.length}
          tabIndex={0}
          onKeyDown={handleGridKeyDown}
          className="min-h-0 overflow-auto"
          style={{ height }}
        >
          <div
            role="rowgroup"
            className="sticky top-0 z-10 border-b border-line-strong bg-surface-2"
          >
            {table.getHeaderGroups().map((headerGroup) => (
              <div role="row" key={headerGroup.id} className="flex w-full">
                {headerGroup.headers.map((header, index) => {
                  const sorted = header.column.getIsSorted();
                  const label = String(header.column.columnDef.header ?? header.column.id);
                  return (
                    <div
                      key={header.id}
                      role="columnheader"
                      aria-colindex={index + 1}
                      aria-sort={
                        sorted === 'asc'
                          ? 'ascending'
                          : sorted === 'desc'
                            ? 'descending'
                            : header.column.getCanSort()
                              ? 'none'
                              : undefined
                      }
                      style={{ width: header.getSize() }}
                      className={cn(
                        'group relative flex shrink-0 items-center border-r border-line px-2 py-1.5',
                        'font-mono text-2xs uppercase tracking-terminal text-mute',
                      )}
                    >
                      {typeof header.column.columnDef.header === 'string' ? (
                        header.column.getCanSort() ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            aria-label={`Trier par ${label}`}
                            className={cn(
                              'flex min-w-0 flex-1 items-center gap-1 rounded-sm text-left uppercase',
                              'hover:text-matrix',
                              focusRing,
                              sorted && 'text-matrix',
                            )}
                          >
                            <span className="truncate">{label}</span>
                            <Icon
                              icon={
                                sorted === 'asc'
                                  ? ArrowUp
                                  : sorted === 'desc'
                                    ? ArrowDown
                                    : ChevronsUpDown
                              }
                              size="xs"
                              color={sorted ? 'matrix' : 'mute'}
                              className={cn(!sorted && 'opacity-40')}
                            />
                          </button>
                        ) : (
                          <span className="truncate">{label}</span>
                        )
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}

                      {header.column.getCanResize() ? (
                        <div
                          role="slider"
                          tabIndex={0}
                          aria-label={`Redimensionner la colonne ${label}`}
                          aria-orientation="vertical"
                          aria-valuemin={header.column.columnDef.minSize ?? 80}
                          aria-valuemax={header.column.columnDef.maxSize ?? 640}
                          aria-valuenow={Math.round(header.column.getSize())}
                          onMouseDown={header.getResizeHandler()}
                          onTouchStart={header.getResizeHandler()}
                          onKeyDown={(event) => resizeColumn(event, header.column)}
                          onDoubleClick={() => header.column.resetSize()}
                          className={cn(
                            'absolute -right-1 top-0 z-10 h-full w-2 cursor-col-resize',
                            'bg-transparent hover:bg-matrix/40',
                            focusRing,
                            header.column.getIsResizing() && 'bg-matrix/60',
                          )}
                        />
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <div
            role="rowgroup"
            className="relative w-full"
            style={{ height: virtualizer.getTotalSize() }}
          >
            {virtualizer.getVirtualItems().map((virtualRow) => {
              const row = rows[virtualRow.index];
              if (!row) return null;
              return (
                <div
                  role="row"
                  key={row.id}
                  aria-rowindex={virtualRow.index + 2}
                  aria-selected={selectable ? row.getIsSelected() : undefined}
                  data-selected={row.getIsSelected() ? '' : undefined}
                  className={cn(
                    'absolute left-0 top-0 flex w-full border-b border-line/60',
                    'hover:bg-surface-2/60 data-[selected]:bg-matrix/5',
                  )}
                  style={{ height: virtualRow.size, transform: `translateY(${virtualRow.start}px)` }}
                >
                  {row.getVisibleCells().map((cell, index) => {
                    const isFocused =
                      focusedCell?.row === virtualRow.index && focusedCell?.col === index;
                    return (
                      <div
                        key={cell.id}
                        role="gridcell"
                        aria-colindex={index + 1}
                        data-cell={`${virtualRow.index}-${index}`}
                        tabIndex={isFocused ? 0 : -1}
                        onFocus={() =>
                          setFocusedCell({ row: virtualRow.index, col: index })
                        }
                        style={{ width: cell.column.getSize() }}
                        className={cn(
                          'flex shrink-0 items-center overflow-hidden border-r border-line/40 px-2',
                          'font-mono text-xs text-ink/85 outline-none',
                          'focus-visible:shadow-[var(--dws-focus-ring)]',
                          cell.column.id === '__select' && 'justify-center px-0',
                        )}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
