/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { X, Copy, Check, Mail, Plus, Edit3, Trash2, Save } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa6';
import { LeadTemplate } from '../../types';
import { SEED_TEMPLATES } from '../../data/seedTemplates';
import {
  fetchTemplates,
  createTemplate,
  updateTemplate,
  deleteTemplate,
} from '../../api/templates';
import { fillTemplateVariables } from '../../utils/leads';
import { CustomSelect } from '../common/Select';
import { toast } from 'sonner';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';

interface TemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CATEGORIES: Array<{ value: LeadTemplate['category']; label: string }> = [
  { value: 'first_reply', label: 'First Reply' },
  { value: 'follow_up', label: 'Follow-up' },
  { value: 'proposal', label: 'Proposal' },
  { value: 'nudge', label: 'Nudge' },
  { value: 'thank_you', label: 'Thank You' },
  { value: 'close', label: 'Close' },
];

const fallbackTemplate: LeadTemplate = {
  id: 'tpl-default',
  title: 'Direct WhatsApp Outreach',
  category: 'first_reply',
  channel: 'WhatsApp',
  body: 'Hi {{first_name}}! Thanks for reaching out regarding {{purpose}}. Are you free for a quick 10-minute chat this week?',
};

export const TemplatesModal: React.FC<TemplatesModalProps> = ({ isOpen, onClose }) => {
  const initialTemplates =
    SEED_TEMPLATES && SEED_TEMPLATES.length > 0 ? SEED_TEMPLATES : [fallbackTemplate];
  const [templates, setTemplates] = useState<LeadTemplate[]>(initialTemplates);
  const [selectedTemplate, setSelectedTemplate] = useState<LeadTemplate>(initialTemplates[0]);
  const [previewName, setPreviewName] = useState('Alex');
  const [previewPurpose, setPreviewPurpose] = useState('Software project');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Create / Edit mode state
  const [editorMode, setEditorMode] = useState<'preview' | 'create' | 'edit'>('preview');
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<LeadTemplate['category']>('follow_up');
  const [formChannel, setFormChannel] = useState<LeadTemplate['channel']>('WhatsApp');
  const [formSubject, setFormSubject] = useState('');
  const [formBody, setFormBody] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setEditorMode('preview');
      fetchTemplates()
        .then(data => {
          if (data && data.length > 0) {
            setTemplates(data);
            setSelectedTemplate(data[0]);
          }
        })
        .catch(err => console.error('Failed to load templates:', err));
    }
  }, [isOpen]);

  useBodyScrollLock(isOpen);

  if (!isOpen) return null;

  const currentTemplate = selectedTemplate || templates[0] || fallbackTemplate;
  const previewBody = fillTemplateVariables(currentTemplate.body || '', {
    firstName: previewName,
    purpose: previewPurpose,
    myName: 'Creator',
    topic: 'MVP launch timeline',
  });

  const startCreate = () => {
    setFormTitle('');
    setFormCategory('follow_up');
    setFormChannel('WhatsApp');
    setFormSubject('');
    setFormBody('Hi {{first_name}}, ');
    setEditorMode('create');
  };

  const startEdit = (tpl: LeadTemplate) => {
    setSelectedTemplate(tpl);
    setFormTitle(tpl.title);
    setFormCategory(tpl.category);
    setFormChannel(tpl.channel);
    setFormSubject(tpl.subject || '');
    setFormBody(tpl.body);
    setEditorMode('edit');
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formBody.trim() || isSaving) return;

    setIsSaving(true);
    try {
      if (editorMode === 'create') {
        const created = await createTemplate({
          title: formTitle.trim(),
          category: formCategory,
          channel: formChannel,
          subject: formChannel === 'Email' ? formSubject.trim() || undefined : undefined,
          body: formBody.trim(),
        });
        setTemplates(prev => [...prev, created]);
        setSelectedTemplate(created);
        setEditorMode('preview');
        toast.success('Template created');
      } else if (editorMode === 'edit') {
        const updated = await updateTemplate(currentTemplate.id, {
          title: formTitle.trim(),
          category: formCategory,
          channel: formChannel,
          subject: formChannel === 'Email' ? formSubject.trim() || undefined : undefined,
          body: formBody.trim(),
        });
        setTemplates(prev => prev.map(t => (t.id === updated.id ? updated : t)));
        setSelectedTemplate(updated);
        setEditorMode('preview');
        toast.success('Template updated');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save template');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteTemplate = async (tpl: LeadTemplate) => {
    try {
      await deleteTemplate(tpl.id);
      const remaining = templates.filter(t => t.id !== tpl.id);
      setTemplates(remaining);
      if (currentTemplate.id === tpl.id) {
        setSelectedTemplate(remaining[0] || fallbackTemplate);
      }
      setEditorMode('preview');
      toast.success(`Deleted "${tpl.title}"`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete template');
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success('Template copied to clipboard!');
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div
      style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 16px)' }}
      className="fixed inset-0 z-60 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-none"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 24, opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={e => e.stopPropagation()}
        className="w-full sm:max-w-3xl bg-surface text-ink rounded-t-3xl sm:rounded-3xl shadow-2xl border-t sm:border border-border-subtle flex flex-col max-h-full sm:max-h-[88dvh] overflow-hidden"
      >
        {/* Mobile Sheet Handle */}
        <div className="shrink-0 sm:hidden flex justify-center pt-2.5 pb-1 bg-surface">
          <div className="w-10 h-1 rounded-full bg-border-strong" />
        </div>

        {/* Header */}
        <div className="shrink-0 px-4 sm:px-6 py-3 sm:py-5 border-b border-border-subtle flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-ink tracking-tight">Message Templates</h2>
            <p className="hidden sm:block text-xs text-ink-muted">WhatsApp &amp; Email presets</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={startCreate}
              className="h-9 px-3.5 rounded-xl bg-lime hover:bg-lime-hover text-[#14161A] text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus size={14} strokeWidth={2.5} />
              <span>New Template</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full hover:bg-surface-subtle flex items-center justify-center text-ink cursor-pointer"
              aria-label="Close templates"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Content Split: Left List, Right Preview / Editor */}
        <div
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)' }}
          className="flex-1 min-h-0 overflow-y-auto ios-scroll-area grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-border-subtle"
        >
          {/* Templates List */}
          <div className="md:col-span-5 p-4 space-y-2 overflow-y-auto max-h-[520px]">
            {templates.map(tpl => {
              const isSelected = editorMode !== 'create' && currentTemplate.id === tpl.id;
              return (
                <div
                  key={tpl.id}
                  onClick={() => {
                    setSelectedTemplate(tpl);
                    setEditorMode('preview');
                  }}
                  className={`w-full p-3 rounded-2xl text-left border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-active-chip border-border-strong shadow-xs'
                      : 'bg-surface hover:bg-surface-subtle border-border-subtle/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-bold text-xs text-ink truncate">{tpl.title}</span>
                    <div className="flex items-center gap-1 shrink-0" onClick={e => e.stopPropagation()}>
                      {tpl.channel === 'WhatsApp' ? (
                        <FaWhatsapp size={13} className="text-[#25D366] mr-1" />
                      ) : (
                        <Mail size={13} className="text-ink-secondary mr-1" />
                      )}
                      <button
                        type="button"
                        onClick={() => startEdit(tpl)}
                        title="Edit template"
                        className="w-6 h-6 rounded-md hover:bg-surface flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
                      >
                        <Edit3 size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTemplate(tpl)}
                        title="Delete template"
                        className="w-6 h-6 rounded-md hover:bg-semantic-overdue/10 flex items-center justify-center text-ink-muted hover:text-semantic-overdue cursor-pointer"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-ink-muted line-clamp-2 leading-relaxed">{tpl.body}</p>
                </div>
              );
            })}

            {templates.length === 0 && (
              <div className="py-10 text-center space-y-2">
                <p className="text-xs font-semibold text-ink">No templates yet</p>
                <button
                  type="button"
                  onClick={startCreate}
                  className="text-xs font-bold text-ink underline cursor-pointer"
                >
                  Create your first template
                </button>
              </div>
            )}
          </div>

          {/* Right Pane: Create/Edit Form OR Live Preview */}
          <div className="md:col-span-7 p-6 flex flex-col justify-between space-y-4">
            {editorMode === 'create' || editorMode === 'edit' ? (
              <form onSubmit={handleSaveTemplate} className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-ink">
                    {editorMode === 'create' ? 'Create New Template' : 'Edit Template'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditorMode('preview')}
                    className="text-xs text-ink-muted hover:text-ink cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="text-[11px] font-semibold text-ink-secondary block mb-1">
                      Template Title
                    </label>
                    <input
                      type="text"
                      required
                      value={formTitle}
                      onChange={e => setFormTitle(e.target.value)}
                      placeholder="e.g. Monthly Hosting Renewal Reminder"
                      className="w-full h-9 px-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs text-ink"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">
                        Channel
                      </label>
                      <CustomSelect
                        size="sm"
                        value={formChannel}
                        onChange={val => setFormChannel(val as LeadTemplate['channel'])}
                        className="w-full"
                        options={[
                          { value: 'WhatsApp', label: 'WhatsApp' },
                          { value: 'Email', label: 'Email' },
                        ]}
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">
                        Category
                      </label>
                      <CustomSelect
                        size="sm"
                        value={formCategory}
                        onChange={val => setFormCategory(val as LeadTemplate['category'])}
                        className="w-full"
                        options={CATEGORIES.map(c => ({ value: c.value, label: c.label }))}
                      />
                    </div>
                  </div>

                  {formChannel === 'Email' && (
                    <div>
                      <label className="text-[11px] font-semibold text-ink-secondary block mb-1">
                        Email Subject
                      </label>
                      <input
                        type="text"
                        value={formSubject}
                        onChange={e => setFormSubject(e.target.value)}
                        placeholder="Regarding {{purpose}}"
                        className="w-full h-9 px-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs text-ink"
                      />
                    </div>
                  )}

                  <div>
                    <label className="text-[11px] font-semibold text-ink-secondary block mb-1">
                      Message Body
                    </label>
                    <textarea
                      rows={5}
                      required
                      dir="auto"
                      value={formBody}
                      onChange={e => setFormBody(e.target.value)}
                      placeholder="Write your template... Use {{first_name}}, {{purpose}}, {{my_name}}"
                      className="w-full p-3 rounded-xl bg-surface-subtle border border-border-subtle text-xs text-ink leading-relaxed"
                    />
                    <p className="text-[11px] text-ink-muted mt-1">
                      Variables: {'{{first_name}}'} · {'{{purpose}}'} · {'{{my_name}}'}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-border-subtle flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditorMode('preview')}
                    className="h-9 px-3.5 rounded-xl text-xs font-semibold text-ink-secondary hover:bg-surface-subtle cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving || !formTitle.trim() || !formBody.trim()}
                    className="h-9 px-4 rounded-xl bg-lime hover:bg-lime-hover disabled:opacity-50 text-[#14161A] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save size={14} />
                    <span>{isSaving ? 'Saving...' : 'Save Template'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-ink-muted">
                    <span className="font-semibold text-ink">
                      {currentTemplate.channel} · {currentTemplate.category.replace('_', ' ')}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEdit(currentTemplate)}
                        className="h-7 px-2.5 rounded-lg bg-surface-subtle hover:bg-border-subtle text-ink text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 size={12} />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTemplate(currentTemplate)}
                        className="h-7 px-2.5 rounded-lg hover:bg-semantic-overdue/10 text-semantic-overdue text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 size={12} />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>

                  {/* Sample test inputs */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="text-[11px] text-ink-muted block mb-1">Sample First Name</label>
                      <input
                        type="text"
                        value={previewName}
                        onChange={e => setPreviewName(e.target.value)}
                        className="w-full h-8 px-2.5 rounded-lg bg-surface-subtle border border-border-subtle text-xs text-ink"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-ink-muted block mb-1">Sample Purpose</label>
                      <input
                        type="text"
                        value={previewPurpose}
                        onChange={e => setPreviewPurpose(e.target.value)}
                        className="w-full h-8 px-2.5 rounded-lg bg-surface-subtle border border-border-subtle text-xs text-ink"
                      />
                    </div>
                  </div>

                  {currentTemplate.subject && (
                    <div className="p-2.5 rounded-xl bg-surface-subtle text-xs">
                      <span className="text-ink-muted font-semibold block">Subject:</span>
                      <span className="text-ink font-bold">
                        {fillTemplateVariables(currentTemplate.subject, {
                          firstName: previewName,
                          purpose: previewPurpose,
                          myName: 'Creator',
                        })}
                      </span>
                    </div>
                  )}

                  {/* Rendered Preview Box */}
                  <div className="p-4 rounded-2xl bg-[#F7F9F9] dark:bg-canvas border border-border-subtle text-xs leading-relaxed text-ink space-y-2">
                    <p className="whitespace-pre-wrap">{previewBody}</p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="pt-4 border-t border-border-subtle flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(previewBody, currentTemplate.id)}
                    className="h-10 px-4 rounded-xl bg-lime hover:bg-lime-hover text-[#14161A] font-bold text-xs flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
                  >
                    {copiedId === currentTemplate.id ? (
                      <Check size={15} className="text-[#14161A]" />
                    ) : (
                      <Copy size={15} className="text-[#14161A]" />
                    )}
                    <span className="text-[#14161A]">
                      {copiedId === currentTemplate.id ? 'Copied!' : 'Copy Formatted Text'}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
