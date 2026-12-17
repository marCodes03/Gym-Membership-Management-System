import React, { useState } from 'react';
import Modal from '../common/Modal';
import QrCodeSvg from '../common/QrCodeSvg';
import QrCameraScanner from '../common/QrCameraScanner';
import StatusBadge from '../common/StatusBadge';
import SvgIcon from '../common/SvgIcon';
import { attendanceService } from '../../services/attendance.service';
import { useToast } from '../../context/ToastContext';

export function MemberPassModal({ open, member, statusBadge = null, onClose }) {
  if (!member) return null;

  const qrPayload = member.qr_token || member.member_code;

  return (
    <Modal
      open={open}
      title="Official Member QR Pass"
      subtitle="Present this pass at the Mad Max Gym front desk for instant check-in."
      onClose={onClose}
      maxWidth="max-w-md"
    >
      <div className="print-qr-pass bg-obsidian text-white rounded-2xl p-6 border border-white/10 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <img
            src="/assets/mad-max-logo-dark.svg"
            alt="Mad Max Gym"
            className="h-8 w-auto object-contain"
          />
          <img
            src="/assets/mad-max-badge.svg"
            alt="Verified Seal"
            className="h-10 w-10 object-contain"
          />
        </div>

        <div className="bg-white rounded-xl p-4 flex flex-col items-center justify-center text-center">
          <QrCodeSvg
            value={qrPayload}
            size={196}
            title={`Member QR Pass for ${member.full_name}`}
          />
          <p className="mt-2.5 text-sm font-bold font-mono-num text-obsidian tracking-wider">
            {member.member_code}
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold">
              Member Name
            </p>
            <p className="text-base font-bold text-white truncate">{member.full_name}</p>
          </div>
          {statusBadge && (
            <StatusBadge variant={statusBadge.variant} label={statusBadge.label} />
          )}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-end gap-3 print:hidden">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-xs font-semibold rounded-lg border border-gray-300 text-obsidian hover:bg-gray-50"
        >
          Close
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg text-white btn-tactile-royal"
        >
          <SvgIcon name="qr" size={14} />
          <span>Print Member Pass</span>
        </button>
      </div>
    </Modal>
  );
}

export function RegenerateVenueQrModal({ open, onClose, onRegenerated }) {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleConfirm = async () => {
    setSubmitting(true);
    setError('');
    try {
      const res = await attendanceService.regenerateVenueQr();
      showToast('success', 'New Gym Venue QR code generated! Please print the updated entrance poster.');
      if (onRegenerated) onRegenerated(res.data.venue);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Regenerate Static Gym Venue QR"
      subtitle="Security Rotation Confirmation"
      onClose={onClose}
      maxWidth="max-w-md"
    >
      {error && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      <p className="text-sm text-gray-600 mb-6 leading-relaxed">
        Regenerating the Static Gym Venue QR Code will immediately invalidate the currently printed entrance poster. Members scanning old photos or the previous printout will be blocked until you print the new poster. Do you want to proceed?
      </p>

      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="px-4 py-2 text-xs font-semibold rounded-lg border border-gray-300 text-obsidian hover:bg-gray-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={submitting}
          className="px-4 py-2 text-xs font-semibold rounded-lg text-white bg-red-600 hover:bg-red-700 disabled:opacity-60"
        >
          {submitting ? 'Regenerating...' : 'Regenerate Venue QR'}
        </button>
      </div>
    </Modal>
  );
}

export function GymVenueQrModal({ open, venue, canRegenerate = false, onClose, onRegenerated }) {
  const [confirmRegen, setConfirmRegen] = useState(false);

  if (!venue) return null;

  return (
    <>
      <Modal
        open={open}
        title="Static Gym Venue QR Poster"
        subtitle="Print and display this poster at the entrance for Member Self Check-In."
        onClose={onClose}
        maxWidth="max-w-lg"
      >
        <div className="print-venue-poster bg-white border-2 border-obsidian rounded-2xl p-6 text-center space-y-4">
          <div className="flex items-center justify-between border-b border-gray-200 pb-4">
            <img
              src="/assets/mad-max-logo.svg"
              alt={venue.gym_name}
              className="h-9 w-auto object-contain"
            />
            <img
              src="/assets/mad-max-badge.svg"
              alt="Official Venue Seal"
              className="h-10 w-10 object-contain"
            />
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-royal">
              Official Self Check-In Poster
            </p>
            <h3 className="text-xl font-bold text-obsidian mt-1">{venue.gym_name}</h3>
            {venue.branch_address && (
              <p className="text-xs text-gray-500 mt-0.5">{venue.branch_address}</p>
            )}
          </div>

          <div className="inline-flex flex-col items-center p-4 bg-gray-50 border border-gray-200 rounded-xl">
            <QrCodeSvg
              value={venue.venue_qr_token}
              size={220}
              title="Static Gym Venue QR Code"
            />
            <p className="mt-2.5 text-xs font-mono-num font-bold text-obsidian tracking-wider">
              {venue.venue_qr_token}
            </p>
          </div>

          <ol className="text-left text-xs text-gray-600 bg-gray-50 rounded-xl p-4 space-y-1.5 list-decimal list-inside">
            <li>Open your <strong>Mad Max Gym Member Portal</strong> on your phone.</li>
            <li>Tap <strong>Scan Gym Venue QR</strong> and point your camera at this poster.</li>
            <li>Wait for the green <strong>Check-In Confirmed</strong> banner before entering.</li>
          </ol>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
          {canRegenerate ? (
            <button
              type="button"
              onClick={() => setConfirmRegen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-red-200 text-red-700 hover:bg-red-50"
            >
              <SvgIcon name="refresh" size={14} />
              <span>Regenerate Venue QR</span>
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-gray-300 text-obsidian hover:bg-gray-50"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg text-white btn-tactile-royal"
            >
              <SvgIcon name="qr" size={14} />
              <span>Print Venue QR Poster</span>
            </button>
          </div>
        </div>
      </Modal>

      <RegenerateVenueQrModal
        open={confirmRegen}
        onClose={() => setConfirmRegen(false)}
        onRegenerated={onRegenerated}
      />
    </>
  );
}

export function MemberQrScannerModal({ open, onClose, onCheckedIn }) {
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handleDetected = async (token) => {
    setSubmitting(true);
    setError('');
    setResult(null);
    try {
      const res = await attendanceService.scanVenue(token);
      setResult(res.data);
      if (onCheckedIn) onCheckedIn();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Scan Gym Venue QR"
      subtitle="Scan the official Mad Max Gym entrance poster to record your self check-in."
      onClose={() => {
        setResult(null);
        setError('');
        onClose();
      }}
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2.5">
            <SvgIcon name="alert" size={16} className="text-red-500 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {result && (
          <div
            className={`p-4 rounded-xl border text-xs space-y-1 ${
              result.cooldown_active
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : result.status_code === 'GRANTED'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <p className="font-bold text-sm">{result.status_description}</p>
            <p>{result.message}</p>
          </div>
        )}

        <QrCameraScanner
          mode="SCAN_VENUE"
          disabled={submitting}
          onDetected={handleDetected}
        />
      </div>
    </Modal>
  );
}
