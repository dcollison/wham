import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Profile } from '../../types';
import {
  Users,
  Check,
  ShieldCheck,
  HardDrive,
  Lightbulb
} from 'lucide-react';
import { useAuthState } from '../../context/AuthContext';
import { useGymData, useGymActions } from '../../context/GymContext';
import {
  createBackupPayload,
  downloadBackupFile,
  validateAndParseBackup,
  type WhamBackupData,
  type BackupSummary,
  type LocalSnapshotMeta
} from '../../lib/backup';
import { PhotoStorageManager } from './PhotoStorageManager';
import { CrewSettingsTab } from './CrewSettingsTab';
import { BackupsSettingsTab } from './BackupsSettingsTab';
import { RoadmapTab } from './RoadmapTab';
import { FeatureRequestModal } from './FeatureRequestModal';
import { BackupRestoreConfirmModal } from './BackupRestoreConfirmModal';
import { ConfirmDialog } from './ConfirmDialog';

interface CircleViewProps {
  currentUser: Profile | null;
  climbers: Profile[];
  onSwitchClimber: (profileId: string) => void;
  onUpdateDisplayName: (name: string) => Promise<void>;
  onUpdateAccentColor: (accentColor: string) => Promise<void>;
  onUpdateAvatarIcon: (avatarIcon: string) => Promise<void>;
  onUpdateClimber?: (
    profileId: string,
    updates: { display_name?: string; accent_color?: string; avatar_icon?: string }
  ) => Promise<void>;
  onAddClimber: (name: string, avatarUrl?: string, accentColor?: string, avatarIcon?: string) => Promise<Profile>;
  onRemoveClimber?: (profileId: string) => Promise<void>;
  onLockApp?: () => void;
  initialTab?: 'crew' | 'backups' | 'storage' | 'ideas';
}

export const CircleView: React.FC<CircleViewProps> = ({
  currentUser,
  climbers,
  onSwitchClimber,
  onUpdateDisplayName,
  onUpdateAccentColor,
  onUpdateAvatarIcon,
  onUpdateClimber,
  onAddClimber,
  onRemoveClimber,
  onLockApp,
  initialTab = 'crew'
}) => {
  const { climbersById } = useAuthState();
  const {
    gyms,
    areas,
    boulders,
    attempts,
    comments,
    reviews,
    featureRequests,
    snapshots: gymSnapshots
  } = useGymData();
  const {
    submitFeatureRequest,
    updateFeatureStatus,
    toggleFeatureUpvote,
    deleteFeatureRequest,
    restoreBackupData,
    createManualSnapshot,
    restoreSnapshotById,
    syncSnapshotsToCloud,
    deleteSnapshot
  } = useGymActions();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState<'crew' | 'backups' | 'storage' | 'ideas'>(initialTab);
  const [isFeatureModalOpen, setIsFeatureModalOpen] = useState<boolean>(false);
  const [selectedClimberId, setSelectedClimberId] = useState<string>(
    currentUser?.id || climbers[0]?.id || ''
  );
  const [savedStatus, setSavedStatus] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<string | null>(null);

  // Pending destructive confirmation modals (backed by ModalShell)
  const [pendingBackupRestore, setPendingBackupRestore] = useState<{
    data: WhamBackupData;
    summary: BackupSummary;
    fileName: string;
  } | null>(null);
  const [pendingSnapshotRollback, setPendingSnapshotRollback] = useState<{
    snapId: string;
    timestamp: string;
    meta?: LocalSnapshotMeta;
  } | null>(null);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    if (currentUser?.id) {
      setSelectedClimberId(currentUser.id);
    }
  }, [currentUser]);

  const selectedClimber =
    climbersById.get(selectedClimberId) || currentUser || climbers[0];
  const activeColor = selectedClimber?.accent_color || currentUser?.accent_color || '#F59E0B';

  const openIdeasCount = useMemo(
    () => featureRequests.filter((r) => r.status !== 'shipped').length,
    [featureRequests]
  );

  const showSuccess = (msg: string) => {
    setSavedStatus(msg);
    setTimeout(() => setSavedStatus(null), 3000);
  };

  const showError = (msg: string) => {
    setErrorStatus(msg);
    setTimeout(() => setErrorStatus(null), 3500);
  };

  const handleExportBackup = () => {
    try {
      const payload = createBackupPayload({
        gyms,
        areas,
        boulders,
        attempts,
        comments,
        profiles: climbers,
        boulderReviews: reviews,
        featureRequests
      });
      downloadBackupFile(payload);
      showSuccess(`Backup exported (${boulders.length} climbs, ${attempts.length} logs)!`);
    } catch (e: unknown) {
      showError(e instanceof Error ? e.message : 'Failed to export backup');
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = validateAndParseBackup(text);
      if (!parsed.valid || !parsed.data || !parsed.summary) {
        showError(parsed.error || 'Invalid backup file format');
        return;
      }
      setPendingBackupRestore({
        data: parsed.data,
        summary: parsed.summary,
        fileName: file.name
      });
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Failed to read file');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmBackupRestore = async () => {
    if (!pendingBackupRestore) return;
    const res = await restoreBackupData(pendingBackupRestore.data);
    if (res.success) {
      showSuccess(res.message);
    } else {
      showError(res.message);
    }
  };

  const handleRequestRestoreSnapshot = async (snapId: string, timestamp: string) => {
    const meta = gymSnapshots.find((s) => s.id === snapId);
    setPendingSnapshotRollback({ snapId, timestamp, meta });
  };

  const handleConfirmRestoreSnapshot = async () => {
    if (!pendingSnapshotRollback) return;
    const { snapId, timestamp } = pendingSnapshotRollback;
    const timeFormatted = new Date(timestamp).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });
    const ok = await restoreSnapshotById(snapId);
    if (ok) {
      showSuccess(`Restored safety snapshot from ${timeFormatted}!`);
    } else {
      showError('Failed to restore snapshot');
    }
  };

  const handleCreateSnapshot = async () => {
    try {
      await createManualSnapshot();
      showSuccess('Safety snapshot saved and synced to cloud!');
    } catch (e: unknown) {
      showError(e instanceof Error ? e.message : 'Failed to create snapshot');
    }
  };

  return (
    <div className="w-full flex flex-col gap-6 animate-in fade-in duration-200">
      {/* Page Header */}
      <div className="ds-card flex items-center justify-between gap-3 p-5 sm:p-6">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="p-3 rounded-lg shrink-0"
            style={{ backgroundColor: `${activeColor}20`, color: activeColor }}
          >
            <Users className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold text-white truncate">The Circle</h1>
            <p className="text-xs font-mono text-slate-400 mt-0.5 tabular-nums">
              {climbers.length} {climbers.length === 1 ? 'climber' : 'climbers'}
            </p>
          </div>
        </div>
      </div>

      {/* Subtab Segmented Switcher */}
      <div
        role="tablist"
        aria-label="Settings sections"
        className="flex p-1 bg-surface border border-white/[0.08] rounded-full overflow-x-auto no-scrollbar shadow-xs"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'crew'}
          onClick={() => setActiveTab('crew')}
          className={`min-h-[44px] flex items-center justify-center gap-2 py-2 px-4 rounded-full text-xs font-bold transition-colors active-press shrink-0 flex-1 sm:flex-none ${
            activeTab === 'crew'
              ? 'bg-surface-high text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Users className="w-3.5 h-3.5 shrink-0" />
          <span>The Crew</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ideas'}
          onClick={() => setActiveTab('ideas')}
          className={`min-h-[44px] flex items-center justify-center gap-1.5 py-2 px-4 rounded-full text-xs font-bold transition-colors active-press shrink-0 flex-1 sm:flex-none ${
            activeTab === 'ideas'
              ? 'bg-surface-high text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Lightbulb className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Ideas</span>
          {openIdeasCount > 0 && (
            <span className="text-[11px] font-mono tabular-nums text-amber-400 font-bold">
              ({openIdeasCount})
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'backups'}
          onClick={() => setActiveTab('backups')}
          className={`min-h-[44px] flex items-center justify-center gap-2 py-2 px-4 rounded-full text-xs font-bold transition-colors active-press shrink-0 flex-1 sm:flex-none ${
            activeTab === 'backups'
              ? 'bg-surface-high text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>Backups</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'storage'}
          onClick={() => setActiveTab('storage')}
          className={`min-h-[44px] flex items-center justify-center gap-2 py-2 px-4 rounded-full text-xs font-bold transition-colors active-press shrink-0 flex-1 sm:flex-none ${
            activeTab === 'storage'
              ? 'bg-surface-high text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <HardDrive className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Storage</span>
        </button>
      </div>

      {/* Status Toasts */}
      {savedStatus && (
        <div
          role="status"
          className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-2.5 animate-in fade-in"
        >
          <Check className="w-4 h-4 stroke-[2.5] shrink-0" />
          <span>{savedStatus}</span>
        </div>
      )}
      {errorStatus && (
        <div
          role="alert"
          className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold animate-in fade-in"
        >
          {errorStatus}
        </div>
      )}

      {/* Main Content Card Container */}
      <div className="ds-card p-4 sm:p-6">
        {activeTab === 'crew' && (
          <CrewSettingsTab
            currentUser={currentUser}
            climbers={climbers}
            selectedClimber={selectedClimber}
            onSelectClimber={setSelectedClimberId}
            onSwitchClimber={onSwitchClimber}
            onUpdateDisplayName={onUpdateDisplayName}
            onUpdateAccentColor={onUpdateAccentColor}
            onUpdateAvatarIcon={onUpdateAvatarIcon}
            onUpdateClimber={onUpdateClimber}
            onAddClimber={onAddClimber}
            onRemoveClimber={onRemoveClimber}
            onLockApp={onLockApp}
            onShowSuccess={showSuccess}
            onShowError={showError}
          />
        )}

        {activeTab === 'ideas' && (
          <RoadmapTab
            featureRequests={featureRequests}
            climbers={climbers}
            currentUser={currentUser}
            activeColor={activeColor}
            onOpenSubmitModal={() => setIsFeatureModalOpen(true)}
            onUpdateStatus={updateFeatureStatus}
            onToggleUpvote={toggleFeatureUpvote}
            onDeleteRequest={deleteFeatureRequest}
            onShowSuccess={showSuccess}
            onShowError={showError}
          />
        )}

        {activeTab === 'backups' && (
          <BackupsSettingsTab
            boulders={boulders}
            attempts={attempts}
            snapshots={gymSnapshots}
            climbers={climbers}
            onExportBackup={handleExportBackup}
            onRestoreSnapshot={handleRequestRestoreSnapshot}
            onCreateSnapshot={handleCreateSnapshot}
            onSyncToCloud={syncSnapshotsToCloud}
            onDeleteSnapshot={deleteSnapshot}
            onFileSelected={handleFileSelected}
            fileInputRef={fileInputRef}
          />
        )}

        {activeTab === 'storage' && (
          <div className="flex flex-col gap-3 animate-in fade-in duration-150">
            <PhotoStorageManager boulders={boulders} areas={areas} activeColor={activeColor} />
          </div>
        )}
      </div>

      {/* Feature Request Modal (ModalShell) */}
      <FeatureRequestModal
        isOpen={isFeatureModalOpen}
        onClose={() => setIsFeatureModalOpen(false)}
        currentUser={currentUser}
        climbers={climbers}
        onSubmit={async (params) => {
          await submitFeatureRequest(params);
          showSuccess('Feature idea posted!');
        }}
      />

      {/* Destructive File Restore Confirmation Modal (ModalShell) */}
      <BackupRestoreConfirmModal
        isOpen={Boolean(pendingBackupRestore)}
        summary={pendingBackupRestore?.summary || null}
        fileName={pendingBackupRestore?.fileName}
        currentCounts={{
          boulders: boulders.length,
          attempts: attempts.length,
          climbers: climbers.length
        }}
        onClose={() => setPendingBackupRestore(null)}
        onConfirmRestore={handleConfirmBackupRestore}
      />

      {/* Snapshot Rollback Confirmation Modal (ModalShell) */}
      <ConfirmDialog
        isOpen={Boolean(pendingSnapshotRollback)}
        onClose={() => setPendingSnapshotRollback(null)}
        onConfirm={handleConfirmRestoreSnapshot}
        title="Rollback to Snapshot"
        subtitle={
          pendingSnapshotRollback
            ? new Date(pendingSnapshotRollback.timestamp).toLocaleString([], {
                dateStyle: 'medium',
                timeStyle: 'short'
              })
            : undefined
        }
        description="Rolling back replaces current climbs and logs with this snapshot. Your current state will also be preserved in a fresh safety snapshot first."
        details={
          pendingSnapshotRollback?.meta && (
            <div className="p-3 rounded-xl bg-carbon border border-white/[0.08] flex flex-col gap-1 text-xs">
              <span className="font-bold text-slate-200">
                {pendingSnapshotRollback.meta.reason || 'Safety Snapshot'}
              </span>
              <span className="font-mono tabular-nums text-[11px] text-slate-400">
                {pendingSnapshotRollback.meta.boulderCount} climbs ·{' '}
                {pendingSnapshotRollback.meta.attemptCount} logs ·{' '}
                {pendingSnapshotRollback.meta.climberCount} crew
              </span>
            </div>
          )
        }
        confirmLabel="Rollback Data"
        tone="warning"
        requireAcknowledgeLabel="I understand this will roll back current data to this snapshot."
      />
    </div>
  );
};
