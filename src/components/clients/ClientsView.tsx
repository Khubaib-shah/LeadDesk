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
  LayoutList,
  LayoutGrid,
  Wrench,
  ArrowUpDown,
} from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa6';
import { HugeiconsIcon } from '@hugeicons/react';
import { Delete02Icon } from '@hugeicons/core-free-icons';
import { Client, AppSettings } from '../../types';
import { Avatar } from '../common/Avatar';
import { SwipeRow } from '../common/SwipeRow';
import { CustomSelect } from '../common/Select';
import { KpiCard } from '../home/KpiCard';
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
  const [deliveryFilter, setDeliveryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 1024 ? 'cards' : 'table'
  );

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

  const presetFilters = useMemo(
    () => [
      { id: 'all' as ClientFilter, label: 'All Clients', icon: <LayoutList size={13} />, count: filterCounts.all },
      { id: 'due' as ClientFilter, label: 'Due / Overdue', icon: <Clock size={13} className="text-amber-500" />, count: filterCounts.due },
      { id: 'credit' as ClientFilter, label: 'Credit Pending', icon: <CreditCard size={13} className="text-rose-500" />, count: filterCounts.credit },
      { id: 'work' as ClientFilter, label: 'Unpaid Work', icon: <Wrench size={13} className="text-orange-500" />, count: filterCounts.work },
      { id: 'recurring' as ClientFilter, label: 'Recurring', icon: <Repeat size={13} className="text-sky-500" />, count: filterCounts.recurring },
      { id: 'delivered' as ClientFilter, label: 'Delivered', icon: <CheckCircle2 size={13} className="text-emerald-500" />, count: filterCounts.delivered },
    ],
    [filterCounts]
  );

  const filteredClients = useMemo(() => {
    return activeClients
      .filter(c => {
        const fin = getClientFinancials(c);
        if (filter === 'due' && fin.urgency !== 'overdue' && fin.urgency !== 'due_soon') return false;
        if (filter === 'credit' && !fin.hasPendingCredit) return false;
        if (filter === 'work' && !fin.hasUnpaidWork) return false;
        if (filter === 'recurring' && fin.activeServicesCount === 0) return false;
        if (filter === 'delivered' && c.deliveryStatus !== 'Delivered') return false;
        if (deliveryFilter !== 'all' && c.deliveryStatus !== deliveryFilter) return false;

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
        return sortOrder === 'asc' ? ta - tb : tb - ta;
      });
  }, [activeClients, filter, deliveryFilter, searchQuery, sortOrder]);

  const displayCurrency = activeClients[0]?.currency || defaultCurrency || 'PKR';

  return (
    <div className="space-y-6">
      {/* Top Header (Matches LeadsView) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] leading-[34px] font-bold text-ink tracking-[-0.02em]">
            Clients &amp; Recovery
          </h1>
          <p className="text-[13px] text-ink-muted">
            {filteredClients.length} clients · Credits &amp; renewals
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewClient}
          className="h-10 px-4 rounded-xl bg-lime hover:bg-lime-hover text-[#14161A] font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs self-start sm:self-auto"
        >
          <Plus size={16} strokeWidth={2.8} className="text-[#14161A]" />
          <span className="text-[#14161A]">Add Client</span>
        </button>
      </div>

      {/* Stat Cards (Reuses exact KpiCard component from Dashboard) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <KpiCard
          title="Monthly Recurring"
          value={formatMoney(summary.monthlyRecurringRevenue, displayCurrency)}
          caption={`${summary.activeRecurringClients} active subscription${summary.activeRecurringClients === 1 ? '' : 's'}`}
          bgHex="#C9C3F5"
          icon={<Repeat size={15} strokeWidth={2.4} />}
          onClick={() => setFilter('recurring')}
        />

        <KpiCard
          title="Pending Recovery"
          value={formatMoney(summary.totalPendingAll, displayCurrency)}
          caption={(() => {
            const parts: string[] = [];
            if (summary.totalPendingCredit > 0) parts.push(`Credit ${formatMoney(summary.totalPendingCredit)}`);
            if (summary.totalRecurringDue > 0) parts.push(`Subs ${formatMoney(summary.totalRecurringDue)}`);
            if (summary.totalUnpaidWork > 0) parts.push(`Work ${formatMoney(summary.totalUnpaidWork)}`);
            return parts.length > 0
              ? parts.join(' · ')
              : `Across ${summary.creditClientsCount} client${summary.creditClientsCount === 1 ? '' : 's'}`;
          })()}
          bgHex="#FDE68A"
          icon={<CreditCard size={15} strokeWidth={2.4} />}
          onClick={() =>
            setFilter(
              summary.totalRecurringDue > 0
                ? 'due'
                : summary.totalPendingCredit > 0
                ? 'credit'
                : 'work'
            )
          }
        />

        <KpiCard
          title="Due / Overdue"
          value={summary.dueOrOverdueCount}
          caption={
            summary.overdueCount > 0
              ? `${summary.overdueCount} overdue · next 7 days`
              : 'Upcoming within 7 days'
          }
          bgHex="#A9C8FA"
          icon={<Clock size={15} strokeWidth={2.4} />}
          onClick={() => setFilter('due')}
        />

        <KpiCard
          title="Total Collected"
          value={formatMoney(summary.totalCollectedAllTime, displayCurrency)}
          caption={`${summary.totalClients} total client${summary.totalClients === 1 ? '' : 's'}`}
          bgHex="#92E2B3"
          icon={<Wallet size={15} strokeWidth={2.4} />}
          onClick={() => setFilter('all')}
        />
      </div>

      {/* Preset Filters (Exact same pattern as LeadsView: CustomSelect on mobile, wrapped pills on tablet/desktop) */}
      <div className="w-full">
        <div className="sm:hidden w-full">
          <CustomSelect
            value={filter}
            onChange={val => setFilter(val as ClientFilter)}
            className="w-full"
            options={presetFilters.map(p => ({
              value: p.id,
              label: `${p.label} (${p.count})`,
              icon: p.icon,
            }))}
          />
        </div>

        <div className="hidden sm:flex flex-wrap items-center gap-2 py-0.5">
          {presetFilters.map(preset => {
            const isSelected = filter === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setFilter(preset.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-ink text-white dark:bg-white dark:text-[#14161A] font-bold shadow-xs'
                    : 'bg-surface text-ink-secondary hover:text-ink hover:bg-surface-subtle border border-border-subtle/80'
                }`}
              >
                {preset.icon}
                <span>{preset.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    isSelected
                      ? 'bg-white/20 text-white dark:bg-black/10 dark:text-[#14161A]'
                      : 'bg-surface-subtle text-ink-muted'
                  }`}
                >
                  {preset.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search & Controls Bar (Exact same layout as LeadsView) */}
      <div className="p-4 rounded-2xl bg-surface border border-border-subtle/80 flex flex-col md:flex-row items-center justify-between gap-3 shadow-xs">
        <div className="relative w-full md:w-80">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            dir="auto"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search client, phone, software..."
            className="w-full h-10 pl-9 pr-3.5 rounded-xl bg-surface-subtle border border-border-subtle text-xs text-ink placeholder:text-ink-disabled focus:outline-none focus:border-border-strong transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-between sm:justify-end">
          <CustomSelect
            value={deliveryFilter}
            onChange={val => setDeliveryFilter(val)}
            className="flex-1 sm:flex-none sm:w-40 min-w-[140px]"
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'In Progress', label: 'In Progress' },
              { value: 'Delivered', label: 'Delivered' },
              { value: 'Maintenance Only', label: 'Maintenance Only' },
            ]}
          />

          <button
            type="button"
            onClick={() => setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'))}
            title={`Sort due date: ${sortOrder}`}
            className="h-10 px-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs font-semibold text-ink flex items-center gap-1.5 cursor-pointer hover:bg-surface transition-colors"
          >
            <ArrowUpDown size={14} />
            <span className="capitalize">{sortOrder}</span>
          </button>

          <div className="flex items-center p-0.5 bg-surface-subtle rounded-xl border border-border-subtle">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'table' ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary hover:text-ink'
              }`}
              title="Table View"
            >
              <LayoutList size={16} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'cards' ? 'bg-surface text-ink shadow-xs' : 'text-ink-secondary hover:text-ink'
              }`}
              title="Card Grid View"
            >
              <LayoutGrid size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Table View / Card Grid View (Exact same containers & row styles as LeadsView) */}
      {viewMode === 'table' ? (
        <div className="rounded-[20px] bg-surface border border-border-subtle/80 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-[820px] w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border-subtle text-[12px] font-medium text-ink-muted bg-surface-subtle/40">
                  <th className="py-3 px-4 font-medium whitespace-nowrap">Client</th>
                  <th className="py-3 px-3 font-medium whitespace-nowrap">Status</th>
                  <th className="py-3 px-3 font-medium whitespace-nowrap">Credit &amp; Work</th>
                  <th className="py-3 px-3 font-medium whitespace-nowrap">Recurring</th>
                  <th className="py-3 px-3 font-medium whitespace-nowrap">Next Due</th>
                  <th className="py-3 px-4 font-medium text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle/50 text-xs">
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
                      className="h-[52px] hover:bg-[#F7F9F9] dark:hover:bg-surface-subtle transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar
                            name={client.fullName}
                            phone={client.phoneNumber}
                            avatarColor={client.avatarColor}
                            size={34}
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

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="text-xs font-medium text-ink-secondary">
                          {client.deliveryStatus}
                        </span>
                      </td>

                      <td className="py-3 px-3 tabular-nums">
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
                            {fin.hasUnpaidWork && (
                              <div className="text-[10px] font-bold text-semantic-overdue-text">
                                + {formatMoney(fin.unpaidWorkTotal)} unpaid work · {fin.unpaidWorkCount}
                              </div>
                            )}
                          </div>
                        ) : fin.hasUnpaidWork ? (
                          <div className="text-xs font-bold text-semantic-overdue-text">
                            {formatMoney(fin.unpaidWorkTotal)} unpaid work
                            <span className="block text-[10px] font-normal text-ink-muted">
                              {fin.unpaidWorkCount} item{fin.unpaidWorkCount === 1 ? '' : 's'}
                            </span>
                          </div>
                        ) : (
                          <span className="text-ink-muted">—</span>
                        )}
                      </td>

                      <td className="py-3 px-3 tabular-nums">
                        {fin.activeServicesCount > 0 ? (
                          <div className="space-y-1 min-w-[145px]">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-bold text-ink">
                                {formatMoney(fin.monthlyRecurringTotal, client.currency)}
                                <span className="text-ink-muted font-normal"> / mo</span>
                              </span>
                              {fin.subscriptionStatus === 'overdue' ? (
                                <span className="font-bold text-semantic-overdue-text whitespace-nowrap">
                                  {fin.recurringDueCycles}x · {formatMoney(fin.recurringDueTotal)} due
                                </span>
                              ) : fin.subscriptionStatus === 'due_today' ? (
                                <span className="font-bold text-[#D97706] whitespace-nowrap">
                                  Due today
                                </span>
                              ) : (
                                <span className="font-semibold text-semantic-success-text flex items-center gap-0.5 whitespace-nowrap">
                                  <CheckCircle2 size={11} /> Paid
                                </span>
                              )}
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  fin.subscriptionStatus === 'overdue'
                                    ? 'bg-semantic-overdue'
                                    : fin.subscriptionStatus === 'due_today'
                                    ? 'bg-[#F5B544]'
                                    : 'bg-[#2FB67C]'
                                }`}
                                style={{ width: '100%' }}
                              />
                            </div>
                            <div className="text-[10px] text-ink-muted truncate max-w-[165px]">
                              {activeSrv?.category}
                              {fin.activeServicesCount > 1
                                ? ` +${fin.activeServicesCount - 1}`
                                : ''}
                            </div>
                          </div>
                        ) : (
                          <span className="text-ink-muted">None</span>
                        )}
                      </td>

                      <td className="py-3 px-3 tabular-nums whitespace-nowrap">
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

                      <td className="py-3 px-4 text-right" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          {client.phoneNumber && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Send WhatsApp reminder"
                              className="w-7 h-7 rounded-lg hover:bg-border-subtle flex items-center justify-center text-ink-secondary hover:text-[#25D366] transition-colors"
                            >
                              <FaWhatsapp size={15} />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => onEditClient(client)}
                            title="Edit client"
                            className="w-7 h-7 rounded-lg hover:bg-border-subtle flex items-center justify-center text-ink-secondary hover:text-ink transition-colors cursor-pointer"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteClient(client.id)}
                            title="Delete client"
                            className="w-7 h-7 rounded-lg hover:bg-semantic-overdue/10 flex items-center justify-center text-ink-secondary hover:text-semantic-overdue transition-colors cursor-pointer"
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

          {filteredClients.length === 0 && (
            <div className="py-16 text-center text-ink-muted flex flex-col items-center justify-center">
              <p className="text-sm font-semibold text-ink">
                {activeClients.length === 0 ? 'No clients yet' : 'No clients found'}
              </p>
              <p className="text-xs mt-1 max-w-sm text-ink-muted">
                {activeClients.length === 0
                  ? 'Add a client to track credits, renewals, and extra work.'
                  : 'Try switching filters or clearing your search query.'}
              </p>
              {activeClients.length === 0 && (
                <button
                  type="button"
                  onClick={onOpenNewClient}
                  className="mt-4 h-9 px-4 rounded-xl bg-lime hover:bg-lime-hover text-[#14161A] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                >
                  <Plus size={14} strokeWidth={2.5} className="text-[#14161A]" />
                  <span className="text-[#14161A]">Add First Client</span>
                </button>
              )}
            </div>
          )}
        </div>
      ) : filteredClients.length === 0 ? (
        <div className="py-16 px-4 rounded-[20px] bg-surface border border-border-subtle/80 text-center flex flex-col items-center justify-center shadow-xs">
          <p className="text-sm font-semibold text-ink">
            {activeClients.length === 0 ? 'No clients yet' : 'No clients found'}
          </p>
          <p className="text-xs mt-1 max-w-sm text-ink-muted">
            {activeClients.length === 0
              ? 'Add a client to track credits, renewals, and extra work.'
              : 'Try switching filters or clearing your search query.'}
          </p>
          {activeClients.length === 0 && (
            <button
              type="button"
              onClick={onOpenNewClient}
              className="mt-4 h-9 px-4 rounded-xl bg-lime hover:bg-lime-hover text-[#14161A] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              <Plus size={14} strokeWidth={2.5} className="text-[#14161A]" />
              <span className="text-[#14161A]">Add First Client</span>
            </button>
          )}
        </div>
      ) : (
        /* Card Grid View (Matches LeadsView SwipeRow Card Grid) */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
                className="shadow-xs hover:shadow-md transition-shadow border border-border-subtle/80"
              >
                <div
                  onClick={() => onOpenClient(client)}
                  className="p-5 w-full h-full cursor-pointer flex flex-col justify-between space-y-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        name={client.fullName}
                        phone={client.phoneNumber}
                        avatarColor={client.avatarColor}
                        size={40}
                      />
                      <div className="min-w-0">
                        <h3 className="font-bold text-ink text-sm truncate">{client.fullName}</h3>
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
                        className="w-7 h-7 rounded-lg hover:bg-border-subtle flex items-center justify-center text-ink-secondary hover:text-ink transition-colors cursor-pointer"
                      >
                        <Edit3 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteClient(client.id)}
                        title="Delete client"
                        className="w-7 h-7 rounded-lg hover:bg-semantic-overdue/10 flex items-center justify-center text-ink-secondary hover:text-semantic-overdue transition-colors cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs tabular-nums">
                    {client.hasProjectCredit && client.totalProjectAmount > 0 && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-ink-secondary">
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
                      <div className="flex items-center justify-between text-semantic-overdue-text font-semibold">
                        <span>Unpaid work · {fin.unpaidWorkCount}</span>
                        <span className="font-bold">{formatMoney(fin.unpaidWorkTotal)}</span>
                      </div>
                    )}

                    {fin.activeServicesCount > 0 ? (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-ink-secondary">
                            Sub · <strong className="text-ink">{formatMoney(fin.monthlyRecurringTotal, client.currency)}</strong> / mo
                          </span>
                          {fin.subscriptionStatus === 'overdue' ? (
                            <span className="font-bold text-semantic-overdue-text whitespace-nowrap">
                              Unpaid {fin.recurringDueCycles}x · {formatMoney(fin.recurringDueTotal)}
                            </span>
                          ) : fin.subscriptionStatus === 'due_today' ? (
                            <span className="font-bold text-[#D97706] whitespace-nowrap">
                              Due today · {formatMoney(fin.recurringDueTotal)}
                            </span>
                          ) : (
                            <span className="font-semibold text-semantic-success-text flex items-center gap-0.5 whitespace-nowrap">
                              <CheckCircle2 size={11} /> Paid
                            </span>
                          )}
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              fin.subscriptionStatus === 'overdue'
                                ? 'bg-semantic-overdue'
                                : fin.subscriptionStatus === 'due_today'
                                ? 'bg-[#F5B544]'
                                : 'bg-[#2FB67C]'
                            }`}
                            style={{ width: '100%' }}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between text-ink-secondary">
                        <span>Subscription:</span>
                        <span className="font-semibold text-ink-muted">None</span>
                      </div>
                    )}

                    {fin.earliestDueDate && (
                      <div className="flex items-center justify-between text-ink-secondary">
                        <span>{subEndText ? 'Ends:' : 'Next due:'}</span>
                        <span
                          className={`font-semibold ${
                            dueInfo.status === 'overdue'
                              ? 'text-semantic-overdue-text'
                              : dueInfo.status === 'today' || dueInfo.status === 'soon'
                              ? 'text-[#D97706]'
                              : 'text-ink'
                          }`}
                        >
                          {dueInfo.text}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-border-subtle/60 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-ink-muted truncate">
                      {client.phoneNumber || 'No phone'}
                    </span>
                    {client.phoneNumber && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={e => e.stopPropagation()}
                        className="h-8 px-3 rounded-lg bg-button-dark text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-black transition-colors shrink-0"
                      >
                        <FaWhatsapp size={14} className="text-[#25D366]" />
                        <span>WhatsApp</span>
                      </a>
                    )}
                  </div>
                </div>
              </SwipeRow>
            );
          })}
        </div>
      )}
    </div>
  );
};
