import React, { useState, useCallback } from 'react';
import { Profile } from '../../types';
import { CrewRosterGrid } from './CrewRosterGrid';
import { AddClimberForm } from './AddClimberForm';
import { ClimberProfileEditor } from './ClimberProfileEditor';
import { CrewSecuritySyncCard } from './CrewSecuritySyncCard';
import { ConfirmDialog } from './ConfirmDialog';

interface CrewSettingsTabProps {
  currentUser: Profile | null;
  climbers: Profile[];
  selectedClimber: Profile;
  onSelectClimber: (climberId: string) => void;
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
  onShowSuccess: (msg: string) => void;
  onShowError: (msg: string) => void;
}

export const CrewSettingsTab: React.FC<CrewSettingsTabProps> = ({
  currentUser,
  climbers,
  selectedClimber,
  onSelectClimber,
  onSwitchClimber,
  onUpdateDisplayName,
  onUpdateAccentColor,
  onUpdateAvatarIcon,
  onUpdateClimber,
  onAddClimber,
  onRemoveClimber,
  onLockApp,
  onShowSuccess,
  onShowError
}) => {
  const activeColor = selectedClimber?.accent_color || currentUser?.accent_color || '#F59E0B';
  const [isAddingClimber, setIsAddingClimber] = useState<boolean>(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [pendingRemoveClimber, setPendingRemoveClimber] = useState<Profile | null>(null);

  const handleSelectAndSwitch = useCallback(
    (climberId: string) => {
      onSelectClimber(climberId);
      onSwitchClimber(climberId);
    },
    [onSelectClimber, onSwitchClimber]
  );

  const handleStartAdd = useCallback(() => {
    setIsAddingClimber(true);
  }, []);

  const handleRequestRemove = useCallback((climber: Profile) => {
    setPendingRemoveClimber(climber);
  }, []);

  const handleConfirmRemove = async () => {
    if (!pendingRemoveClimber || !onRemoveClimber) return;
    const climber = pendingRemoveClimber;
    setRemovingId(climber.id);
    try {
      await onRemoveClimber(climber.id);
      onShowSuccess(`Removed ${climber.display_name} from the crew`);
    } catch {
      onShowError(`Failed to remove ${climber.display_name}`);
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-5 animate-in fade-in duration-150">
      <CrewRosterGrid
        climbers={climbers}
        currentUserId={currentUser?.id}
        selectedClimberId={selectedClimber?.id}
        activeColor={activeColor}
        isAddingClimber={isAddingClimber}
        removingId={removingId}
        canRemoveClimber={Boolean(onRemoveClimber)}
        onSelectAndSwitch={handleSelectAndSwitch}
        onStartAddClimber={handleStartAdd}
        onRequestRemoveClimber={handleRequestRemove}
      />

      {isAddingClimber && (
        <AddClimberForm
          climbers={climbers}
          activeColor={activeColor}
          onAddClimber={onAddClimber}
          onCreated={(created) => {
            setIsAddingClimber(false);
            onSelectClimber(created.id);
            onShowSuccess(`Welcome to the crew, ${created.display_name}`);
          }}
          onCancel={() => setIsAddingClimber(false)}
          onShowError={onShowError}
        />
      )}

      <ClimberProfileEditor
        currentUser={currentUser}
        selectedClimber={selectedClimber}
        onSwitchClimber={onSwitchClimber}
        onUpdateDisplayName={onUpdateDisplayName}
        onUpdateAccentColor={onUpdateAccentColor}
        onUpdateAvatarIcon={onUpdateAvatarIcon}
        onUpdateClimber={onUpdateClimber}
        onShowSuccess={onShowSuccess}
        onShowError={onShowError}
      />

      <CrewSecuritySyncCard onLockApp={onLockApp} />

      <ConfirmDialog
        isOpen={Boolean(pendingRemoveClimber)}
        onClose={() => setPendingRemoveClimber(null)}
        onConfirm={handleConfirmRemove}
        title="Remove Climber"
        description={
          pendingRemoveClimber
            ? `Remove ${pendingRemoveClimber.display_name} from the crew roster? Past logs remain stored unless manually cleared.`
            : ''
        }
        confirmLabel="Remove Climber"
        tone="danger"
        isLoading={Boolean(removingId)}
      />
    </div>
  );
};
