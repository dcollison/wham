import React from 'react';
import { Compass, Zap, Trophy, BarChart3, Users } from 'lucide-react';
import { useAuthState } from '../context/AuthContext';
import { AppTab } from '../hooks/useHashRoute';

export interface NavigationProps {
  currentTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onPrefetchTab?: (tab: AppTab) => void;
  unreadCommentsCount?: number;
}

interface TabItem {
  id: AppTab;
  label: string;
  icon: typeof Compass;
  hash: string;
  badge?: number;
}

const NavigationComponent: React.FC<NavigationProps> = ({
  currentTab,
  onSelectTab,
  onPrefetchTab,
  unreadCommentsCount = 0
}) => {
  const { currentUser } = useAuthState();
  const activeColor = currentUser?.accent_color || '#F59E0B';

  const tabs: TabItem[] = [
    { id: 'boulders', label: 'Boulders', icon: Compass, hash: '#/boulders' },
    { id: 'beta', label: 'Activity', icon: Zap, hash: '#/feed', badge: unreadCommentsCount },
    { id: 'comp', label: 'Comp', icon: Trophy, hash: '#/comp' },
    { id: 'stats', label: 'Analytics', icon: BarChart3, hash: '#/stats' },
    { id: 'settings', label: 'Crew', icon: Users, hash: '#/settings' }
  ];

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 left-0 right-0 z-40 bg-carbon/96 backdrop-blur-md border-t border-white/[0.07] px-1.5 sm:px-3 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-8px_32px_rgba(0,0,0,0.65)] transform-gpu"
    >
      <div className="max-w-lg mx-auto grid grid-cols-5 gap-0.5 sm:gap-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = currentTab === tab.id;
          const hasUnread = Boolean(tab.badge && tab.badge > 0);

          return (
            <a
              key={tab.id}
              href={tab.hash}
              aria-current={isActive ? 'page' : undefined}
              aria-label={hasUnread ? `${tab.label}, ${tab.badge} unread` : tab.label}
              onPointerEnter={() => onPrefetchTab?.(tab.id)}
              onTouchStart={() => onPrefetchTab?.(tab.id)}
              onClick={(e) => {
                e.preventDefault();
                onSelectTab(tab.id);
              }}
              className="group min-h-[48px] min-w-[44px] flex flex-col items-center justify-center py-1 transition-all active-press select-none overflow-hidden"
            >
              {/* Tonal Indicator Pill */}
              <div
                className={`relative px-2.5 sm:px-4 py-1.5 rounded-full transition-all duration-200 flex items-center justify-center border ${
                  isActive
                    ? 'bg-surface-elevated/90 border-white/[0.12] shadow-xs'
                    : 'bg-transparent border-transparent'
                }`}
              >
                <Icon
                  aria-hidden="true"
                  className={`w-5 h-5 transition-transform duration-200 ${
                    isActive
                      ? 'stroke-[2.25] scale-105'
                      : 'stroke-[1.8] text-slate-400 group-hover:text-slate-200'
                  }`}
                  style={isActive ? { color: activeColor } : undefined}
                />
                {hasUnread && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 text-slate-950 text-[10px] font-bold tabular-nums rounded-full flex items-center justify-center shadow-md animate-pop"
                    style={{ backgroundColor: activeColor }}
                  >
                    {tab.badge}
                  </span>
                )}
              </div>
              <span
                className={`text-[11px] mt-1 leading-none tracking-tight max-w-full truncate transition-colors duration-150 ${
                  isActive
                    ? 'font-bold text-white'
                    : 'font-medium text-slate-400 group-hover:text-slate-200'
                }`}
                style={isActive ? { color: activeColor } : undefined}
              >
                {tab.label}
              </span>
            </a>
          );
        })}
      </div>
    </nav>
  );
};

export const Navigation = React.memo(NavigationComponent);
