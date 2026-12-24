import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { t } from '../../i18n';
import type { PlayerSnapshot } from '../../player/Player';
import { getSessionResultLabel } from './getSessionResultLabel';

/** Озвучивает в VoiceOver смену этапа и итог сеанса. На Android это делают живые области экрана. */
export function useSessionAnnouncements({ session, sessionResult }: PlayerSnapshot, isPlayerVisible: boolean) {
    const announcedSessionResult = useRef<string>(null);
    const announcedStage = useRef<string>(null);
    const stageKey = session && !session.isEntering ? `${session.id}:${session.stageIndex}` : undefined;
    const stageName = session?.stageName;
    const resultLabel = !session && sessionResult ? getSessionResultLabel(sessionResult) : undefined;
    const resultId = sessionResult?.id;

    useEffect(() => {
        if (Platform.OS === 'ios' && isPlayerVisible && stageKey && stageName && announcedStage.current !== stageKey) {
            announcedStage.current = stageKey;
            AccessibilityInfo.announceForAccessibilityWithOptions(t('session.stage', { name: stageName }), { queue: true });
        }
    }, [isPlayerVisible, stageKey, stageName]);

    useEffect(() => {
        if (Platform.OS !== 'ios' || !isPlayerVisible || !resultLabel) {
            return;
        }
        const announcement = `${resultId}:${resultLabel}`;
        if (announcement !== announcedSessionResult.current) {
            announcedSessionResult.current = announcement;
            AccessibilityInfo.announceForAccessibility(resultLabel);
        }
    }, [isPlayerVisible, resultId, resultLabel]);
}
