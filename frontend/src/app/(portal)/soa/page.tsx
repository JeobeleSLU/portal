"use client";

import React from "react";
import { CalendarClock, CircleDollarSign, FileText, Wallet } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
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
import { useApi } from "@/lib/useApi";
import { formatCurrency, formatDate } from "@/lib/format";
import type { SoaData, SoaLineItem } from "@/types/api";

/**
 * Statement of accounts.
 *
 * Reads `GET /api/soa` and renders the `{ data, meta }` envelope: balance and
 * currency as stat cards plus the ledger line items as a data table. A `null`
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

function lineItemCountLabel(count: number): string {
  return `${count} ${count === 1 ? "item" : "items"}`;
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

  const columns: Column<SoaLineItem>[] = [
    {
      key: "description",
      header: "Description",
      render: (item) => (
        <span className="text-on-surface">{item.description?.trim() || "Unlabelled charge"}</span>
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
      key: "dueDate",
      header: "Date",
      render: (item) => formatDate(item.dueDate),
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

      <div className="flex flex-wrap items-center justify-between gap-space-sm">
        <StaleBadge meta={meta} />
        {ledger && (
          <Badge variant="neutral" size="sm">
            {currency}
          </Badge>
        )}
      </div>

      <p aria-live="polite" aria-busy={loading} className="sr-only">
        {loading ? "Loading your statement of accounts" : ""}
      </p>

      <div className="flex flex-col gap-space-lg">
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
            action={
              <RefreshButton onRefresh={reload} loading={loading} label="Refresh" />
            }
          />
        )}

        {/* Same reasoning as the schedule page: keep the ledger visible while a refresh is in
            flight instead of blanking it for the duration of the request. */}
        {status !== "error" && status !== "disabled" && ledger && (
          <>
            <section
              aria-label="Balance summary"
              className="grid gap-space-md sm:grid-cols-2 xl:grid-cols-3"
            >
              <StatCard
                label="Total balance"
                value={formatCurrency(ledger.totalBalance, currency)}
                hint={balanceHint}
                icon={Wallet}
                numeric
                tone={balanceTone}
              />
              <StatCard
                label="Currency"
                value={currency}
                hint="Billing currency"
                icon={CircleDollarSign}
              />
              <StatCard
                label="As of"
                value={formatDate(ledger.asOfDate)}
                hint="Statement date"
                icon={CalendarClock}
              />
            </section>

            <section aria-labelledby="soa-line-items" className="flex flex-col gap-space-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-space-sm">
                <h2 id="soa-line-items" className="font-display text-headline-sm text-on-surface">
                  Line items
                </h2>
                <p className="text-body-sm text-on-surface-variant">
                  {lineItemCountLabel(lineItems.length)}
                </p>
              </div>
              <DataTable
                columns={columns}
                data={lineItems}
                keyExtractor={(item) => item.id}
                caption="Statement of accounts line items with amount, date and status"
                emptyMessage="This statement does not list any charges yet."
              />
            </section>
          </>
        )}
      </div>
    </div>
  );
}
