/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  Repeat,
  CreditCard,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Wallet,
} from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa6';
import { HugeiconsIcon } from '@hugeicons/react';
import { Delete02Icon } from '@hugeicons/core-free-icons';
import { Client, AppSettings } from '../../types';
import { Avatar } from '../common/Avatar';
import { SwipeRow } from '../common/SwipeRow';
import {
  calculateClientsSummary,
  getClientFinancials,
  formatMoney,
  formatDueCountdown,
  buildPaymentReminderWhatsAppUrl,
} from '../../utils/clients';
import { format } from 'date-fns';

interface ClientsViewProps {
  clients: Client[];
  settings?: AppSettings;
  defaultCurrency?: string;
  onOpenNewClient: () => void;
  onOpenClient: (client: Client) => void;
  onEditClient: (client: Client) => void;
  onDeleteClient: (id: string) => Promise<void>;
}

type ClientFilter = 'all' | 'due' | 'credit' | 'work' | 'recurring' | 'delivered';

export const ClientsView: React.FC<ClientsViewProps> = ({
  clients,
  settings,
  defaultCurrency = 'PKR',
  onOpenNewClient,
  onOpenClient,
  onEditClient,
  onDeleteClient,
}) => {
  const [filter, setFilter] = useState<ClientFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const activeClients = useMemo(() => clients.filter(c => !c.archived), [clients]);
  const summary = useMemo(() => calculateClientsSummary(activeClients), [activeClients]);

  const filterCounts = useMemo(() => {
    let due = 0;
    let credit = 0;
    let work = 0;
    let recurring = 0;
    let delivered = 0;
    for (const c of activeClients) {
      const f = getClientFinancials(c);
      if (f.urgency === 'overdue' || f.urgency === 'due_soon') due++;
      if (f.hasPendingCredit) credit++;
      if (f.hasUnpaidWork) work++;
      if (f.activeServicesCount > 0) recurring++;
      if (c.deliveryStatus === 'Delivered') delivered++;
    }
    return { all: activeClients.length, due, credit, work, recurring, delivered };
  }, [activeClients]);

  const filteredClients = useMemo(() => {
    return activeClients
      .filter(c => {
        const fin = getClientFinancials(c);
        if (filter === 'due' && fin.urgency !== 'overdue' && fin.urgency !== 'due_soon') return false;
        if (filter === 'credit' && !fin.hasPendingCredit) return false;
        if (filter === 'work' && !fin.hasUnpaidWork) return false;
        if (filter === 'recurring' && fin.activeServicesCount === 0) return false;
        if (filter === 'delivered' && c.deliveryStatus !== 'Delivered') return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            c.fullName.toLowerCase().includes(q) ||
            c.phoneNumber.toLowerCase().includes(q) ||
            c.softwareName.toLowerCase().includes(q) ||
            (c.softwarePurpose || '').toLowerCase().includes(q) ||
            (c.company || '').toLowerCase().includes(q) ||
            (c.notes || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const fa = getClientFinancials(a);
        const fb = getClientFinancials(b);
        const ta = fa.earliestDueDate ? new Date(fa.earliestDueDate).getTime() : Infinity;
        const tb = fb.earliestDueDate ? new Date(fb.earliestDueDate).getTime() : Infinity;
        return ta - tb;
      });
  }, [activeClients, filter, searchQuery]);

  const displayCurrency = activeClients[0]?.currency || defaultCurrency || 'PKR';

  return (
    <div className="space-y-6">
      {/* Page Title & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] sm:text-[28px] leading-[34px] font-bold text-ink tracking-[-0.02em]">
            Clients &amp; Recovery
          </h1>
          <p className="text-[13px] text-ink-muted mt-0.5">
            Track software credits, down payments, and monthly hosting or maintenance renewals.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewClient}
          className="h-10 px-4 rounded-xl bg-lime hover:bg-lime-hover text-[#14161A] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap shrink-0 self-start sm:self-auto transition-colors"
        >
          <Plus size={15} strokeWidth={2.6} className="text-[#14161A]" />
          <span className="text-[#14161A]">Add Software Client</span>
        </button>
      </div>

      {/* 4-Column Recovery & Recurring KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setFilter('recurring')}
          className="p-4 sm:p-5 rounded-[20px] bg-surface border border-border-subtle text-left hover:border-border-strong transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-ink-muted mb-2">
            <span className="text-xs font-semibold">Monthly Recurring</span>
            <Repeat size={15} />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-ink tabular-nums tracking-tight">
            {formatMoney(summary.monthlyRecurringRevenue, displayCurrency)}
          </div>
          <p className="text-[11px] text-ink-muted mt-1">
            {summary.activeRecurringClients} active subscription
            {summary.activeRecurringClients === 1 ? '' : 's'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setFilter(summary.totalPendingCredit > 0 ? 'credit' : 'work')}
          className="p-4 sm:p-5 rounded-[20px] bg-surface border border-border-subtle text-left hover:border-border-strong transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-ink-muted mb-2">
            <span className="text-xs font-semibold">Pending Recovery</span>
            <CreditCard size={15} />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-semantic-overdue-text tabular-nums tracking-tight">
            {formatMoney(summary.totalPendingAll, displayCurrency)}
          </div>
          <p className="text-[11px] text-ink-muted mt-1">
            {summary.totalUnpaidWork > 0
              ? `Credit ${formatMoney(summary.totalPendingCredit)} · Work ${formatMoney(summary.totalUnpaidWork)}`
              : `Across ${summary.creditClientsCount} client${summary.creditClientsCount === 1 ? '' : 's'}`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setFilter('due')}
          className="p-4 sm:p-5 rounded-[20px] bg-surface border border-border-subtle text-left hover:border-border-strong transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-ink-muted mb-2">
            <span className="text-xs font-semibold">Due / Overdue</span>
            <Clock size={15} />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-ink tabular-nums tracking-tight">
            {summary.dueOrOverdueCount}
          </div>
          <p className="text-[11px] text-ink-muted mt-1">
            {summary.overdueCount > 0
              ? `${summary.overdueCount} overdue · next 7 days`
              : 'Upcoming within 7 days'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setFilter('all')}
          className="p-4 sm:p-5 rounded-[20px] bg-surface border border-border-subtle text-left hover:border-border-strong transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-ink-muted mb-2">
            <span className="text-xs font-semibold">Total Collected</span>
            <Wallet size={15} />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-semantic-success-text tabular-nums tracking-tight">
            {formatMoney(summary.totalCollectedAllTime, displayCurrency)}
          </div>
          <p className="text-[11px] text-ink-muted mt-1">
            {summary.totalClients} total client{summary.totalClients === 1 ? '' : 's'}
          </p>
        </button>
      </div>

      {/* Filter Bar & Live Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-surface border border-border-subtle rounded-xl overflow-x-auto">
          {(
            [
              { id: 'all', label: `All (${filterCounts.all})` },
              { id: 'due', label: `Due / Overdue (${filterCounts.due})` },
              { id: 'credit', label: `Credit Pending (${filterCounts.credit})` },
              { id: 'work', label: `Unpaid Work (${filterCounts.work})` },
              { id: 'recurring', label: `Recurring (${filterCounts.recurring})` },
              { id: 'delivered', label: `Delivered (${filterCounts.delivered})` },
            ] as Array<{ id: ClientFilter; label: string }>
          ).map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                filter === tab.id
                  ? 'bg-active-chip text-ink font-bold'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search size={15} className="absolute left-3.5 top-3 text-ink-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search client, software, phone..."
            className="w-full h-10 pl-9 pr-3 rounded-xl bg-surface border border-border-subtle text-xs text-ink placeholder:text-ink-disabled"
          />
        </div>
      </div>

      {/* Clients List: Desktop Table + Mobile Swipeable Cards */}
      {filteredClients.length === 0 ? (
        <div className="py-16 px-4 rounded-[20px] bg-surface border border-border-subtle text-center flex flex-col items-center justify-center space-y-3">
          <p className="text-sm font-bold text-ink">
            {activeClients.length === 0 ? 'No software clients yet' : 'No clients match this filter'}
          </p>
          <p className="text-xs text-ink-muted max-w-md">
            {activeClients.length === 0
              ? 'Add an existing software client or convert a lead to track down payments, remaining credit balances, and monthly hosting or maintenance renewals.'
              : 'Try switching filter tabs or clearing your search query.'}
          </p>
          {activeClients.length === 0 && (
            <button
              type="button"
              onClick={onOpenNewClient}
              className="mt-1 h-10 px-4 rounded-xl bg-lime hover:bg-lime-hover text-[#14161A] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} className="text-[#14161A]" />
              <span className="text-[#14161A]">Add First Client</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop High-Density Table */}
          <div className="hidden lg:block rounded-[20px] bg-surface border border-border-subtle overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-subtle text-[11px] font-semibold text-ink-muted bg-surface-subtle/40">
                    <th className="py-3 px-4">Client &amp; Software</th>
                    <th className="py-3 px-3">Delivery</th>
                    <th className="py-3 px-3">Credit &amp; Paid</th>
                    <th className="py-3 px-3">Recurring Hosting / Maint.</th>
                    <th className="py-3 px-3">Next Due / Sub End</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle/80 text-xs">
                  {filteredClients.map(client => {
                    const fin = getClientFinancials(client);
                    const dueInfo = formatDueCountdown(fin.earliestDueDate);
                    const activeSrv = client.recurringServices.find(s => s.status === 'Active');
                    const subEndText = activeSrv?.subscriptionEndDate
                      ? format(new Date(activeSrv.subscriptionEndDate), 'MMM d, yyyy')
                      : null;
                    const waUrl = buildPaymentReminderWhatsAppUrl(client, 'auto', undefined, {
                      settings,
                    });

                    return (
                      <tr
                        key={client.id}
                        onClick={() => onOpenClient(client)}
                        className="hover:bg-surface-subtle/60 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <Avatar
                              name={client.fullName}
                              phone={client.phoneNumber}
                              avatarColor={client.avatarColor}
                              size={36}
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-ink truncate">{client.fullName}</div>
                              <div className="text-[11px] text-ink-muted truncate">
                                {client.softwareName || 'Custom Software'}
                                {client.phoneNumber ? ` · ${client.phoneNumber}` : ''}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span className="text-xs font-medium text-ink-secondary">
                            {client.deliveryStatus}
                          </span>
                        </td>

                        <td className="py-3.5 px-3 tabular-nums">
                          {client.hasProjectCredit && client.totalProjectAmount > 0 ? (
                            <div className="space-y-1 min-w-[140px]">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-semibold text-ink">
                                  {fin.projectPaidPercent}% paid
                                </span>
                                {fin.projectRemaining > 0 ? (
                                  <span className="font-bold text-semantic-overdue-text">
                                    {formatMoney(fin.projectRemaining, client.currency)} left
                                  </span>
                                ) : (
                                  <span className="font-semibold text-semantic-success-text flex items-center gap-0.5">
                                    <CheckCircle2 size={11} /> Settled
                                  </span>
                                )}
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    fin.projectRemaining === 0 ? 'bg-[#2FB67C]' : 'bg-lime'
                                  }`}
                                  style={{ width: `${fin.projectPaidPercent}%` }}
                                />
                              </div>
                              <div className="text-[10px] text-ink-muted">
                                {formatMoney(fin.projectPaid, client.currency)} /{' '}
                                {formatMoney(client.totalProjectAmount, client.currency)}
                              </div>
                              {fin.hasUnpaidWork && (
                                <div className="text-[10px] font-bold text-semantic-overdue-text">
                                  + {formatMoney(fin.unpaidWorkTotal)} unpaid work ({fin.unpaidWorkCount})
                                </div>
                              )}
                            </div>
                          ) : fin.hasUnpaidWork ? (
                            <div className="text-xs font-bold text-semantic-overdue-text">
                              {formatMoney(fin.unpaidWorkTotal)} unpaid work
                              <span className="block text-[10px] font-normal text-ink-muted">
                                {fin.unpaidWorkCount} maintenance item{fin.unpaidWorkCount === 1 ? '' : 's'}
                              </span>
                            </div>
                          ) : (
                            <span className="text-ink-muted">—</span>
                          )}
                        </td>

                        <td className="py-3.5 px-3 tabular-nums">
                          {fin.activeServicesCount > 0 ? (
                            <div>
                              <div className="font-bold text-ink">
                                {formatMoney(fin.monthlyRecurringTotal, client.currency)}
                                <span className="text-ink-muted font-normal"> / mo</span>
                              </div>
                              <div className="text-[11px] text-ink-muted truncate max-w-[160px]">
                                {activeSrv?.category}
                                {fin.activeServicesCount > 1
                                  ? ` +${fin.activeServicesCount - 1} more`
                                  : ''}
                              </div>
                            </div>
                          ) : (
                            <span className="text-ink-muted">None</span>
                          )}
                        </td>

                        <td className="py-3.5 px-3 tabular-nums whitespace-nowrap">
                          {fin.earliestDueDate ? (
                            <div>
                              <div
                                className={`font-semibold flex items-center gap-1 ${
                                  dueInfo.status === 'overdue'
                                    ? 'text-semantic-overdue-text'
                                    : dueInfo.status === 'today' || dueInfo.status === 'soon'
                                    ? 'text-[#D97706]'
                                    : 'text-ink'
                                }`}
                              >
                                {dueInfo.status === 'overdue' && <AlertTriangle size={12} />}
                                <span>{dueInfo.text}</span>
                              </div>
                              <div className="text-[11px] text-ink-muted">
                                {subEndText ? `Ends ${subEndText}` : fin.earliestDueLabel}
                              </div>
                            </div>
                          ) : (
                            <span className="text-ink-muted">All clear</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-right" onClick={e => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            {client.phoneNumber && (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Send WhatsApp payment reminder"
                                className="w-8 h-8 rounded-lg hover:bg-surface-subtle flex items-center justify-center text-ink-secondary hover:text-[#25D366] transition-colors"
                              >
                                <FaWhatsapp size={15} />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => onEditClient(client)}
                              title="Edit client"
                              className="w-8 h-8 rounded-lg hover:bg-surface-subtle flex items-center justify-center text-ink-secondary hover:text-ink transition-colors cursor-pointer"
                            >
                              <Edit3 size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteClient(client.id)}
                              title="Delete client"
                              className="w-8 h-8 rounded-lg hover:bg-semantic-overdue/10 flex items-center justify-center text-ink-secondary hover:text-semantic-overdue transition-colors cursor-pointer"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile & Tablet Card List (with SwipeRow delete) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 lg:hidden">
            {filteredClients.map(client => {
              const fin = getClientFinancials(client);
              const dueInfo = formatDueCountdown(fin.earliestDueDate);
              const activeSrv = client.recurringServices.find(s => s.status === 'Active');
              const subEndText = activeSrv?.subscriptionEndDate
                ? format(new Date(activeSrv.subscriptionEndDate), 'MMM d, yyyy')
                : null;
              const waUrl = buildPaymentReminderWhatsAppUrl(client, 'auto', undefined, {
                settings,
              });

              return (
                <SwipeRow
                  key={client.id}
                  radius={20}
                  height="auto"
                  actionColor="#E5484D"
                  drawerColor="var(--color-surface-subtle, #27272a)"
                  rowColor="var(--color-surface, #ffffff)"
                  textColor="#ffffff"
                  actions={[
                    {
                      id: 'delete',
                      label: 'Delete',
                      icon: <HugeiconsIcon icon={Delete02Icon} size={20} />,
                      color: '#E5484D',
                    },
                  ]}
                  onCommit={() => onDeleteClient(client.id)}
                  className="border border-border-subtle"
                >
                  <div
                    onClick={() => onOpenClient(client)}
                    className="p-4 space-y-3 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar
                          name={client.fullName}
                          phone={client.phoneNumber}
                          avatarColor={client.avatarColor}
                          size={38}
                        />
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-ink truncate">{client.fullName}</h3>
                          <p className="text-[11px] text-ink-muted truncate">
                            {client.softwareName || 'Custom Software'} · {client.deliveryStatus}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0" onClick={e => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => onEditClient(client)}
                          title="Edit client"
                          className="w-8 h-8 rounded-lg hover:bg-surface-subtle flex items-center justify-center text-ink-secondary hover:text-ink cursor-pointer"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteClient(client.id)}
                          title="Delete client"
                          className="w-8 h-8 rounded-lg hover:bg-semantic-overdue/10 flex items-center justify-center text-ink-secondary hover:text-semantic-overdue cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {/* Credit progress & unpaid extra work on card */}
                    {client.hasProjectCredit && client.totalProjectAmount > 0 && (
                      <div className="space-y-1 text-xs tabular-nums">
                        <div className="flex items-center justify-between">
                          <span className="text-ink-muted">
                            Paid {formatMoney(fin.projectPaid, client.currency)} · {fin.projectPaidPercent}%
                          </span>
                          <span
                            className={
                              fin.projectRemaining > 0
                                ? 'font-bold text-semantic-overdue-text'
                                : 'font-semibold text-semantic-success-text'
                            }
                          >
                            {fin.projectRemaining > 0
                              ? `${formatMoney(fin.projectRemaining, client.currency)} due`
                              : 'Settled'}
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              fin.projectRemaining === 0 ? 'bg-[#2FB67C]' : 'bg-lime'
                            }`}
                            style={{ width: `${fin.projectPaidPercent}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {fin.hasUnpaidWork && (
                      <div className="flex items-center justify-between text-xs tabular-nums text-semantic-overdue-text font-semibold">
                        <span>Unpaid maintenance / fixes · {fin.unpaidWorkCount}</span>
                        <span className="font-bold">{formatMoney(fin.unpaidWorkTotal)}</span>
                      </div>
                    )}

                    {/* Recurring & Due info */}
                    <div className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-border-subtle tabular-nums">
                      <div>
                        {fin.activeServicesCount > 0 ? (
                          <span className="font-bold text-ink">
                            {formatMoney(fin.monthlyRecurringTotal, client.currency)}/mo
                          </span>
                        ) : (
                          <span className="text-ink-muted">No recurring</span>
                        )}
                        {subEndText && (
                          <span className="text-[11px] text-ink-muted block">Ends {subEndText}</span>
                        )}
                      </div>

                      <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                        {fin.earliestDueDate && (
                          <span
                            className={`text-[11px] font-semibold ${
                              dueInfo.status === 'overdue'
                                ? 'text-semantic-overdue-text'
                                : dueInfo.status === 'today' || dueInfo.status === 'soon'
                                ? 'text-[#D97706]'
                                : 'text-ink-secondary'
                            }`}
                          >
                            {dueInfo.text}
                          </span>
                        )}
                        {client.phoneNumber && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-8 px-2.5 rounded-lg bg-[#25D366] text-white text-xs font-semibold flex items-center gap-1"
                          >
                            <FaWhatsapp size={14} />
                            <span>Remind</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </SwipeRow>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
