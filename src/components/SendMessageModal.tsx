import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  MessageCircle,
  MessageSquare,
  Copy,
  Check,
  Phone,
  Users,
  CheckCircle2,
  Loader2
} from 'lucide-react';
import { Client } from '../types';
import { cn } from '../lib/utils';
import {
  COUNTRY_CODE_OPTIONS,
  DebtReminderTone,
  SendChannel,
  SendMessageResult,
  confirmAndSendMessage,
  normalizePhoneNumbers,
  sanitizeCountryCode
} from '../lib/messaging';

export type MessagingMode = 'receipt' | 'debt_reminder' | 'invoice_reminder';

export interface SendMessagePayload {
  mode: MessagingMode;
  title: string;
  subtitle?: string;
  recipientName?: string;
  initialPhone?: string;
  message: string;
  onChangeTone?: (tone: DebtReminderTone) => string;
}

interface SendMessageModalProps {
  isOpen: boolean;
  payload: SendMessagePayload | null;
  clients: Client[];
  onClose: () => void;
  onConfirmed?: (result: SendMessageResult) => void;
}

const COUNTRY_STORAGE_KEY = 'rowina_default_country_code';

const SendMessageModal: React.FC<SendMessageModalProps> = ({
  isOpen,
  payload,
  clients,
  onClose,
  onConfirmed
}) => {
  const [phoneInput, setPhoneInput] = useState('');
  const [countryCode, setCountryCode] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem(COUNTRY_STORAGE_KEY);
      return saved ? sanitizeCountryCode(saved) : '+256';
    } catch {
      return '+256';
    }
  });
  const [messageText, setMessageText] = useState('');
  const [tone, setTone] = useState<DebtReminderTone>('friendly');
  const [copied, setCopied] = useState(false);
  const [sendingChannel, setSendingChannel] = useState<SendChannel | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [confirmedResult, setConfirmedResult] = useState<SendMessageResult | null>(null);

  useEffect(() => {
    if (!isOpen || !payload) return;
    setPhoneInput((payload.initialPhone || '').trim() === 'N/A' ? '' : (payload.initialPhone || '').trim());
    setMessageText(payload.message);
    setTone('friendly');
    setCopied(false);
    setSendingChannel(null);
    setSendError(null);
    setConfirmedResult(null);
  }, [isOpen, payload]);

  const handleCountryCodeChange = (nextCode: string) => {
    const clean = sanitizeCountryCode(nextCode);
    setCountryCode(clean);
    try {
      window.localStorage.setItem(COUNTRY_STORAGE_KEY, clean);
    } catch {
      // ignore storage failure
    }
  };

  const clientsWithPhones = useMemo(
    () =>
      clients.filter(c => {
        const p = (c.phone || '').trim();
        return p.length >= 6 && p.toUpperCase() !== 'N/A';
      }),
    [clients]
  );

  const normalized = useMemo(
    () => normalizePhoneNumbers(phoneInput, countryCode),
    [phoneInput, countryCode]
  );

  if (!isOpen || !payload) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback ignored
    }
  };

  const handleToneSwitch = (nextTone: DebtReminderTone) => {
    setTone(nextTone);
    if (payload.onChangeTone) {
      setMessageText(payload.onChangeTone(nextTone));
    }
  };

  const handleConfirmSend = async (channel: SendChannel) => {
    if (!normalized.isValid || sendingChannel) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSendError('You are offline. Reconnect to the internet to confirm WhatsApp or SMS messages.');
      return;
    }
    setSendingChannel(channel);
    setSendError(null);
    try {
      const result = await confirmAndSendMessage({
        channel,
        rawPhone: phoneInput,
        defaultCountryCode: countryCode,
        message: messageText,
        recipientName: payload.recipientName,
        mode: payload.mode
      });
      setConfirmedResult(result);
      onConfirmed?.(result);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Failed to confirm message send.');
    } finally {
      setSendingChannel(null);
    }
  };

  const badgeLabel =
    payload.mode === 'receipt'
      ? 'WHATSAPP / SMS RECEIPT'
      : payload.mode === 'invoice_reminder'
        ? 'INVOICE PAYMENT REMINDER'
        : 'CLIENT DEBT REMINDER';

  const canSend = normalized.isValid && messageText.trim().length > 0 && !sendingChannel;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/90 backdrop-blur-md"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={payload.title}
        className="relative w-full max-w-lg bg-rowina-gray border border-zinc-800 rounded-[32px] p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5 z-10"
      >
        <div className="flex justify-between items-start gap-4">
          <div>
            <span
              className={cn(
                'inline-block text-[8px] font-bold px-2.5 py-1 rounded rowina-mono uppercase tracking-widest mb-2',
                payload.mode === 'debt_reminder'
                  ? 'bg-rose-500/15 text-rose-500'
                  : 'bg-emerald-500/15 text-emerald-500'
              )}
            >
              {badgeLabel}
            </span>
            <h3 className="text-xl font-bold text-white leading-tight">{payload.title}</h3>
            {payload.subtitle && (
              <p className="rowina-mono text-[10px] text-zinc-500 uppercase mt-1">
                {payload.subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close message composer"
            className="p-2 text-zinc-500 hover:text-white transition-colors rounded-full cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Recipient Phone & Default Country Code */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[10px] rowina-mono text-zinc-500 ml-1 uppercase tracking-wider flex items-center gap-1.5">
              <Phone size={11} className="text-rowina-blue" /> Recipient Phone Number
            </label>
            {normalized.isValid && (
              <span className="rowina-mono text-[9px] text-emerald-500">
                READY: {normalized.smsTarget}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              aria-label="Default country code"
              value={countryCode}
              onChange={e => handleCountryCodeChange(e.target.value)}
              className="bg-rowina-black border border-zinc-800 rounded-2xl px-3.5 py-3.5 text-xs rowina-mono text-white focus:border-rowina-blue outline-none"
            >
              {COUNTRY_CODE_OPTIONS.map(opt => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>
            <input
              type="tel"
              placeholder="e.g. 0772123456 or +256772123456"
              value={phoneInput}
              onChange={e => {
                setPhoneInput(e.target.value);
                setConfirmedResult(null);
              }}
              className="sm:col-span-2 bg-rowina-black border border-zinc-800 rounded-2xl px-4 py-3.5 text-sm text-white focus:border-rowina-blue outline-none"
            />
          </div>

          {/* Quick Pick from Saved Clients */}
          {clientsWithPhones.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <p className="text-[9px] rowina-mono text-zinc-500 ml-1 uppercase flex items-center gap-1">
                <Users size={10} /> Quick Select Client Phone
              </p>
              <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto no-scrollbar">
                {clientsWithPhones.slice(0, 8).map(c => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setPhoneInput(c.phone);
                      setConfirmedResult(null);
                    }}
                    className={cn(
                      'px-2.5 py-1 rounded-full text-[9px] rowina-mono border transition-all cursor-pointer',
                      phoneInput.trim() === c.phone.trim()
                        ? 'bg-rowina-blue/20 border-rowina-blue text-rowina-blue'
                        : 'bg-rowina-black border-zinc-800 text-zinc-400 hover:border-zinc-600'
                    )}
                  >
                    {c.name} ({c.phone})
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Tone Switcher for Debt Reminders */}
        {payload.onChangeTone && (
          <div className="space-y-1.5">
            <label className="text-[10px] rowina-mono text-zinc-500 ml-1 uppercase tracking-wider">
              Reminder Tone
            </label>
            <div className="flex bg-rowina-black p-1 rounded-2xl border border-zinc-800">
              <button
                type="button"
                onClick={() => handleToneSwitch('friendly')}
                className={cn(
                  'flex-1 py-2.5 rounded-xl text-[10px] font-bold rowina-mono transition-all cursor-pointer',
                  tone === 'friendly' ? 'bg-rowina-blue text-black' : 'text-zinc-500'
                )}
              >
                FRIENDLY REMINDER
              </button>
              <button
                type="button"
                onClick={() => handleToneSwitch('firm')}
                className={cn(
                  'flex-1 py-2.5 rounded-xl text-[10px] font-bold rowina-mono transition-all cursor-pointer',
                  tone === 'firm' ? 'bg-rose-500 text-white' : 'text-zinc-500'
                )}
              >
                FIRM NOTICE
              </button>
            </div>
          </div>
        )}

        {/* Editable Message Content */}
        <div className="space-y-1.5">
          <div className="flex justify-between items-center">
            <label className="text-[10px] rowina-mono text-zinc-500 ml-1 uppercase tracking-wider">
              Message Preview (Editable)
            </label>
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1 text-[9px] rowina-mono font-bold text-zinc-400 hover:text-rowina-blue transition-colors cursor-pointer"
            >
              {copied ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
              {copied ? 'COPIED' : 'COPY TEXT'}
            </button>
          </div>
          <textarea
            rows={7}
            value={messageText}
            onChange={e => {
              setMessageText(e.target.value);
              setConfirmedResult(null);
            }}
            className="w-full bg-rowina-black border border-zinc-800 rounded-2xl p-4 text-xs font-mono text-white leading-relaxed focus:border-rowina-blue outline-none resize-y"
          />
        </div>

        {!normalized.isValid && (
          <p className="text-[10px] rowina-mono text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3.5 py-2.5">
            ENTER A VALID CUSTOMER PHONE NUMBER TO CONFIRM WHATSAPP OR SMS SEND.
          </p>
        )}

        {sendError && (
          <p className="text-[10px] rowina-mono text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3.5 py-2.5">
            {sendError}
          </p>
        )}

        {confirmedResult && (
          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs rowina-mono uppercase">
                <CheckCircle2 size={16} />
                {confirmedResult.channel === 'whatsapp' ? 'WHATSAPP' : 'SMS'} MESSAGE CONFIRMED
              </div>
              <span className="rowina-mono text-[9px] text-emerald-500/80">
                {confirmedResult.logId}
              </span>
            </div>
            <p className="text-[11px] text-zinc-300">
              {confirmedResult.dispatched
                ? `Sent to ${confirmedResult.recipient} via ${confirmedResult.provider === 'whatsapp_cloud' ? 'WhatsApp Cloud' : 'SMS Gateway'} without opening external apps.`
                : `Confirmed in-app for ${confirmedResult.recipient} without opening WhatsApp or external apps.`}
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            disabled={!canSend}
            onClick={() => handleConfirmSend('whatsapp')}
            className={cn(
              'flex items-center justify-center gap-2 py-4 px-5 rounded-2xl font-bold rowina-mono text-[11px] tracking-widest uppercase transition-all',
              canSend
                ? 'bg-emerald-500 text-white hover:bg-emerald-600 shadow-lg shadow-emerald-500/20 cursor-pointer'
                : 'bg-zinc-800 text-zinc-500 cursor-not-allowed opacity-60'
            )}
          >
            {sendingChannel === 'whatsapp' ? (
              <>
                <Loader2 size={16} className="animate-spin" /> CONFIRMING...
              </>
            ) : (
              <>
                <MessageCircle size={16} /> CONFIRM WHATSAPP
              </>
            )}
          </button>

          <button
            type="button"
            disabled={!canSend}
            onClick={() => handleConfirmSend('sms')}
            className={cn(
              'flex items-center justify-center gap-2 py-4 px-5 rounded-2xl font-bold rowina-mono text-[11px] tracking-widest uppercase transition-all',
              canSend
                ? 'bg-rowina-blue text-black hover:opacity-90 shadow-lg shadow-rowina-blue/20 cursor-pointer'
                : 'bg-zinc-800 text-zinc-500 cursor-not-allowed opacity-60'
            )}
          >
            {sendingChannel === 'sms' ? (
              <>
                <Loader2 size={16} className="animate-spin" /> CONFIRMING...
              </>
            ) : (
              <>
                <MessageSquare size={16} /> CONFIRM SMS
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SendMessageModal;
