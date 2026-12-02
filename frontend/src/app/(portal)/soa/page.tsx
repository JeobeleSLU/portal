"use client";

import React from "react";
import {
  CalendarClock,
  CheckCircle2,
  CircleDot,
  FileText,
  ListOrdered,
  ReceiptText,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  DataTable,
  EmptyState,
  LoadingBlock,
  PageHeader,
  RefreshButton,
  StatCard,
  StaleBadge,
  type BadgeVariant,
  type Column,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatCurrency, formatDate } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { SoaData, SoaLineItem } from "@/types/api";

/**
 * Statement of accounts.
 *
 * Reads `GET /api/soa` and renders the `{ data, meta }` envelope in the order the
 * bursar prototype establishes: record ribbon, balance summary, billing ledger
 * with footer totals, then a payment-schedule / statement-details rail. A `null`
 * ledger (nothing synced yet) is an empty state, not an error.
 */

/**
 * Status keywords are matched because the legacy ledger only sends free text.
 *
 * Order and polarity are load-bearing: "UNPAID" *contains* the substring "paid", so a naive
 * `includes("paid")` renders an outstanding charge with the settled (green) treatment — on a
 * financial statement. Negatives are therefore tested first, and the positive rule uses word
 * boundaries so it can never fire inside another word.
 */
const STATUS_RULES: { pattern: RegExp; variant: BadgeVariant }[] = [
  { pattern: /\b(overdue|past due|delinquent)\b/, variant: "danger" },
  {
    pattern: /\b(unpaid|not paid|partially paid|partial|pending|outstanding|due)\b/,
    variant: "warning",
  },
  { pattern: /\b(paid|settled|cleared|completed)\b/, variant: "success" },
];

function statusVariant(status: string): BadgeVariant {
  const normalised = status.trim().toLowerCase();
  for (const rule of STATUS_RULES) {
    if (rule.pattern.test(normalised)) return rule.variant;
  }
  return "neutral";
}

const DAY_MS = 86_400_000;

/** Campus-timezone (Asia/Manila) calendar day index, so day maths matches `formatDate`. */
const CAMPUS_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Manila",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function dayIndex(value: string | null | undefined): number | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const midnight = Date.parse(`${CAMPUS_DAY.format(date)}T00:00:00Z`);
  return Number.isNaN(midnight) ? null : Math.round(midnight / DAY_MS);
}

/** Whole days from today to `value`; negative when the date has already passed. */
function daysRemaining(value: string): number | null {
  const target = dayIndex(value);
  const today = dayIndex(new Date().toISOString());
  return target === null || today === null ? null : target - today;
}

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

function lineItemCountLabel(count: number): string {
  return plural(count, "item");
}

/**
 * Due-date line for a schedule row: the prototype pairs each milestone with a
 * deadline and the days remaining, which we can derive from `dueDate` alone.
 */
function dueLabel(item: SoaLineItem): string {
  if (!item.dueDate) return "No due date recorded";
  const formatted = formatDate(item.dueDate);
  if (isSettled(item)) return `Settled • ${formatted}`;
  const remaining = daysRemaining(item.dueDate);
  if (remaining === null) return `Due ${formatted}`;
  if (remaining < 0) return `Overdue by ${plural(Math.abs(remaining), "day")} • was due ${formatted}`;
  if (remaining === 0) return `Due today • ${formatted}`;
  return `Due in ${plural(remaining, "day")} • ${formatted}`;
}


function isSettled(item: SoaLineItem): boolean {
  if (!item.status) return false;
  return statusVariant(item.status) === "success";
}
export default function SoaPage() {
  // Shared single-fetch contract (see useApi): 401 redirects with ?redirect= preserved,
  // 501 becomes status "disabled", and the fetch is aborted on unmount.
  const { data, meta, loading, error, status, reload } = useApi<SoaData>("/soa");

  const ledger = data?.ledger ?? null;
  const currency = ledger?.currency || "PHP";
  const lineItems = React.useMemo(() => ledger?.lineItems ?? [], [ledger]);
  // `totalBalance` is a nullable BigDecimal on the backend — `undefined` only means "no data yet",
  // while `null` means "the statement did not state a balance". Collapsing both to `undefined`
  // reported an unknown balance as "No outstanding balance" in the success colour.
  const balance = ledger?.totalBalance ?? null;

  const balanceTone: "neutral" | "warning" | "success" =
    balance === null ? "neutral" : balance > 0 ? "warning" : "success";
  const balanceHint =
    balance === null
      ? "Balance not stated in the synced statement"
      : balance > 0
        ? "Outstanding amount"
        : "No outstanding balance";

  const settledCount = lineItems.filter(isSettled).length;
  const openCount = lineItems.length - settledCount;
  const settledShare =
    lineItems.length > 0 ? Math.round((settledCount / lineItems.length) * 100) : 0;

  /**
   * The prototype prints a "total assessed" figure. We may only total the ledger
   * when *every* entry states an amount: a partial sum would understate the
   * assessment, which is worse than showing no total at all.
   */
  const assessedTotal =
    lineItems.length > 0 && lineItems.every((item) => typeof item.amount === "number")
      ? lineItems.reduce((sum, item) => sum + (item.amount ?? 0), 0)
      : null;

  const schedule = React.useMemo(
    () =>
      lineItems
        .filter((item) => Boolean(item.dueDate))
        .sort(
          (a, b) =>
            (dayIndex(a.dueDate) ?? Number.MAX_SAFE_INTEGER) -
            (dayIndex(b.dueDate) ?? Number.MAX_SAFE_INTEGER)
        ),
    [lineItems]
  );
  const undatedCount = lineItems.length - schedule.length;

  const columns: Column<SoaLineItem>[] = [
    {
      key: "description",
      header: "Description",
      render: (item) => (
        <span className="font-medium text-on-surface">
          {item.description?.trim() || "Unlabelled charge"}
        </span>
      ),
    },
    {
      key: "dueDate",
      header: "Due date",
      className: "whitespace-nowrap",
      render: (item) => (
        <span className="font-mono text-data-code text-secondary">{formatDate(item.dueDate)}</span>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      numeric: true,
      render: (item) => formatCurrency(item.amount, currency),
    },
    {
      key: "status",
      header: "Status",
      render: (item) =>
        item.status ? (
          <Badge variant={statusVariant(item.status)} size="sm">
            {item.status}
          </Badge>
        ) : (
          <span className="text-on-surface-variant">Not stated</span>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        title="Statement of Accounts"
        eyebrow="Student ledger"
        subtitle={meta?.semesterLabel || "Current semester"}
        actions={<RefreshButton onRefresh={reload} loading={loading} />}
      />

      <p aria-live="polite" aria-busy={loading} className="sr-only">
        {loading ? "Loading your statement of accounts" : ""}
      </p>

      {/* A 501 sets BOTH status "disabled" and a ModuleDisabledError, so this banner must be
          gated on the status — otherwise the "not available yet" empty state below is
          unreachable and a withdrawn module shows a red error instead. */}
      {status === "error" && error && (
        <Alert
          variant="danger"
          title="Could not load your statement"
          action={
            <Button variant="secondary" size="sm" onClick={reload}>
              Try again
            </Button>
          }
        >
          {error.message}
        </Alert>
      )}

      {loading && !data && !error && <LoadingBlock label="Loading your statement of accounts" />}

      {status === "disabled" && (
        <EmptyState
          icon={FileText}
          tone="info"
          title="Statement of accounts is not available yet"
          description="This module is still disabled for your account. It will appear here as soon as the finance office enables it."
        />
      )}

      {/* Data-presence gate, not a terminal-status gate — see the content branch below. */}
      {status !== "error" && status !== "disabled" && data && !ledger && (
        <EmptyState
          icon={FileText}
          tone="info"
          title="No statement on file yet"
          description="Your statement of accounts has not been synced for this semester. Refresh to check again, or use Sync in the header to pull it from the student portal."
          action={<RefreshButton onRefresh={reload} loading={loading} label="Refresh" />}
        />
      )}

      {/* Same reasoning as the schedule page: keep the ledger visible while a refresh is in
          flight instead of blanking it for the duration of the request. */}
      {status !== "error" && status !== "disabled" && ledger && (
        <>
          {/* Bursar record ribbon — provenance, currency and snapshot freshness, mirroring
              the prototype's institutional header strip. */}
          <Card padding="md" className="flex flex-col gap-space-sm">
            <div className="flex flex-wrap items-center gap-space-sm">
              <span className="rounded-sm bg-surface-container-high px-space-xs py-0.5 font-mono text-data-code font-semibold tracking-wider text-primary uppercase">
                {currency} account
              </span>
              <span className="inline-flex items-center gap-1 text-label-sm text-secondary">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-secondary" />
                As of {formatDate(ledger.asOfDate)}
              </span>
              <span className="inline-flex items-center gap-1 text-label-sm text-secondary">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-secondary" />
                {lineItemCountLabel(lineItems.length)} on this statement
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-space-xs text-body-sm text-on-surface-variant">
              <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-outline" />
              <span>Official bursar record</span>
              <span aria-hidden="true" className="text-outline-variant">
                •
              </span>
              <StaleBadge meta={meta} />
            </div>
          </Card>

          {/* The prototype's callout slot, used for the read-only contract instead of a
              demonstration notice. */}
          <Alert variant="info" title="Read-only statement">
            These figures are a synced copy of the university bursar&apos;s record. Payments and
            adjustments are posted by the finance office and appear here after the next sync.
          </Alert>

          {/* Balance summary — the prototype's four-up financial strip. */}
          <section
            aria-label="Balance summary"
            className="grid gap-space-md sm:grid-cols-2 xl:grid-cols-4"
          >
            <StatCard
              label="Ledger entries"
              value={lineItems.length}
              hint="Itemised charges in this statement"
              icon={ListOrdered}
              numeric
            />
            <StatCard
              label="Settled entries"
              value={settledCount}
              hint={openCount === 0 ? "Every entry is settled" : `${openCount} still open`}
              icon={CheckCircle2}
              numeric
              tone={settledCount > 0 && openCount === 0 ? "success" : "neutral"}
            />
            <StatCard
              label="Total balance"
              value={formatCurrency(ledger.totalBalance, currency)}
              hint={balanceHint}
              icon={Wallet}
              numeric
              tone={balanceTone}
            />
            <StatCard
              label="Statement date"
              value={formatDate(ledger.asOfDate)}
              hint="Bursar record snapshot"
              icon={CalendarClock}
            />
          </section>

          {/* Asymmetric split from the prototype: ledger (8 cols) + schedule rail (4 cols). */}
          <div className="grid grid-cols-1 gap-space-lg xl:grid-cols-12 xl:items-start">
            <div className="flex flex-col gap-space-lg xl:col-span-8">
              <Card>
                <CardHeader>
                  <div className="flex min-w-0 flex-wrap items-center gap-space-sm">
                    <ReceiptText aria-hidden="true" className="size-4 shrink-0 text-primary" />
                    <CardTitle>Billing ledger</CardTitle>
                    <Badge variant="neutral" size="sm">
                      {lineItemCountLabel(lineItems.length)}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-space-sm text-label-sm text-secondary">
                    <span className="font-mono text-data-code">{currency}</span>
                    <span aria-hidden="true" className="text-outline-variant">
                      •
                    </span>
                    <span>
                      {settledCount} settled · {openCount} open
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="p-0">
                  <DataTable
                    columns={columns}
                    data={lineItems}
                    keyExtractor={(item) => item.id}
                    caption="Statement of accounts line items with due date, amount and status"
                    className="rounded-none border-0"
                    emptyState={
                      <EmptyState
                        icon={FileText}
                        title="No charges listed"
                        description="This statement does not list any charges yet."
                        action={<RefreshButton onRefresh={reload} loading={loading} label="Refresh" />}
                      />
                    }
                  />
                </CardContent>

                {/* Footer totals, matching the prototype's table footer. */}
                <CardFooter>
                  <div className="flex flex-wrap items-center gap-space-md text-label-md text-secondary">
                    <span>
                      Total balance{" "}
                      <span className="font-mono text-data-tabular font-semibold text-on-surface">
                        {formatCurrency(ledger.totalBalance, currency)}
                      </span>
                    </span>
                    {assessedTotal !== null && (
                      <>
                        <span aria-hidden="true" className="text-outline-variant">
                          •
                        </span>
                        <span>
                          Sum of listed charges{" "}
                          <span className="font-mono text-data-tabular font-semibold text-on-surface">
                            {formatCurrency(assessedTotal, currency)}
                          </span>
                        </span>
                      </>
                    )}
                  </div>
                  <span className="font-mono text-data-code text-secondary">
                    Statement as of {formatDate(ledger.asOfDate)}
                  </span>
                </CardFooter>
              </Card>
            </div>

            <div className="flex flex-col gap-space-lg xl:col-span-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-space-sm">
                    <CalendarClock aria-hidden="true" className="size-4 shrink-0 text-primary" />
                    <CardTitle>Payment schedule</CardTitle>
                  </div>
                  <Badge variant="neutral" size="sm">
                    {plural(schedule.length, "due date")}
                  </Badge>
                </CardHeader>
                <CardContent className="flex flex-col gap-space-sm">
                  {/* Settlement progress block, mirroring the prototype's gauge summary. */}
                  <div className="flex flex-col gap-space-xs rounded-md bg-surface-container-low p-space-sm">
                    <div className="flex items-baseline justify-between gap-space-sm">
                      <span className="font-medium text-label-md text-on-surface">
                        {settledCount} of {lineItems.length} entries settled
                      </span>
                      <span className="font-mono text-data-tabular text-secondary">
                        {settledShare}%
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label="Share of statement entries marked settled"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={settledShare}
                      className="h-1.5 w-full overflow-hidden rounded-full bg-surface-container-high"
                    >
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${settledShare}%` }}
                      />
                    </div>
                    {balance !== null && (
                      <p className="text-body-sm text-on-surface-variant">
                        {balance > 0
                          ? `${formatCurrency(balance, currency)} still to settle.`
                          : "Nothing outstanding on this statement."}
                      </p>
                    )}
                  </div>

                  {schedule.length === 0 ? (
                    <p className="text-body-sm text-on-surface-variant">
                      No due dates are recorded for the entries in this statement.
                    </p>
                  ) : (
                    schedule.map((item) => {
                      const settled = isSettled(item);
                      return (
                        <div
                          key={item.id}
                          className={cn(
                            "flex items-start gap-space-sm rounded-md p-space-sm",
                            settled ? "bg-surface-container-low" : "bg-surface-container-high"
                          )}
                        >
                          {settled ? (
                            <CheckCircle2
                              aria-hidden="true"
                              className="mt-0.5 size-4 shrink-0 text-success"
                            />
                          ) : (
                            <CircleDot
                              aria-hidden="true"
                              className="mt-0.5 size-4 shrink-0 text-primary"
                            />
                          )}
                          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <div className="flex flex-wrap items-baseline justify-between gap-space-sm">
                              <span
                                className={cn(
                                  "min-w-0 text-label-md",
                                  settled
                                    ? "font-medium text-on-surface"
                                    : "font-semibold text-primary"
                                )}
                              >
                                {item.description?.trim() || "Unlabelled charge"}
                              </span>
                              <span
                                className={cn(
                                  "font-mono text-data-tabular font-semibold",
                                  settled ? "text-success" : "text-primary"
                                )}
                              >
                                {formatCurrency(item.amount, currency)}
                              </span>
                            </div>
                            <span className="text-body-sm text-on-surface-variant">
                              {dueLabel(item)}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </CardContent>
                {undatedCount > 0 && (
                  <CardFooter>
                    <span className="font-mono text-data-code text-secondary">
                      {plural(undatedCount, "entry", "entries")} without a due date
                    </span>
                  </CardFooter>
                )}
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex items-center gap-space-sm">
                    <FileText aria-hidden="true" className="size-4 shrink-0 text-primary" />
                    <CardTitle>Statement details</CardTitle>
                  </div>
                  <Badge variant="neutral" size="sm">
                    {currency}
                  </Badge>
                </CardHeader>
                <CardContent className="flex flex-col gap-space-xs">
                  <dl className="flex flex-col gap-space-xs">
                    <div className="flex flex-wrap items-center justify-between gap-space-sm rounded-md bg-surface-container-low px-space-sm py-space-xs">
                      <dt className="text-label-sm tracking-wider text-secondary uppercase">
                        Statement date
                      </dt>
                      <dd className="font-mono text-data-tabular text-on-surface">
                        {formatDate(ledger.asOfDate)}
                      </dd>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-space-sm rounded-md bg-surface-container-low px-space-sm py-space-xs">
                      <dt className="text-label-sm tracking-wider text-secondary uppercase">
                        Billing currency
                      </dt>
                      <dd className="font-mono text-data-tabular text-on-surface">{currency}</dd>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-space-sm rounded-md bg-surface-container-low px-space-sm py-space-xs">
                      <dt className="text-label-sm tracking-wider text-secondary uppercase">
                        Ledger entries
                      </dt>
                      <dd className="font-mono text-data-tabular text-on-surface">
                        {lineItems.length}
                      </dd>
                    </div>
                  </dl>
                  <p className="mt-space-xs text-body-sm text-on-surface-variant">
                    Amounts are fixed at sync time. Payments and adjustments are posted by the
                    finance office.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
