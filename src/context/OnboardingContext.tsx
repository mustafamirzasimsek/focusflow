import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  isOnboardingDevToolsEnabled,
  loadOnboardingState,
  saveOnboardingState,
} from '@/storage/onboardingStorage';
import { FLOW_FOR, flowOnLaunch, type OnboardingFlow } from '@/components/onboarding/firstFocus';

export interface OnboardingContextValue {
  isHydrated: boolean;
  isVisible: boolean;
  isPreviewMode: boolean;
  isReplay: boolean;
  flow: OnboardingFlow;
  guidedInitialStage: -1 | -2;
  completed: boolean;
  devForceShow: boolean;
  isDevToolsEnabled: boolean;
  previewNonce: number;
  initialSceneIndex: number;
  /** Tanıtımın bittiğini yazar, rehberi kapatmaz: önce kayıt, sonra sayfanın kendi çıkışı. */
  saveCompletion: () => Promise<void>;
  completeOnboarding: () => void;
  skipOnboarding: () => void;
  openPreview: (startIndex?: number) => void;
  openReplay: () => void;
  openGuidedTour: () => void;
  startGuidedTour: () => void;
  restartPreview: () => void;
  closePreview: () => void;
  resetCompletion: () => void;
  toggleDevForceShow: () => void;
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const isDevToolsEnabled = useMemo(() => isOnboardingDevToolsEnabled(), []);

  const [isHydrated, setIsHydrated] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [isReplay, setIsReplay] = useState(false);
  const [flow, setFlow] = useState<OnboardingFlow>(FLOW_FOR.launch);
  const [guidedInitialStage, setGuidedInitialStage] = useState<-1 | -2>(-2);
  const [completed, setCompleted] = useState(false);
  const [devForceShow, setDevForceShow] = useState(false);
  const [previewNonce, setPreviewNonce] = useState(0);
  const [initialSceneIndex, setInitialSceneIndex] = useState(0);

  const stateRef = useRef({
    completed: false,
    devForceShow: false,
    isPreviewMode: false,
  });

  useEffect(() => {
    stateRef.current = { completed, devForceShow, isPreviewMode };
  }, [completed, devForceShow, isPreviewMode]);

  useEffect(() => {
    let active = true;
    void loadOnboardingState().then((persisted) => {
      if (!active) return;
      stateRef.current = {
        completed: persisted.completed,
        devForceShow: persisted.devForceShow,
        isPreviewMode: false,
      };
      setCompleted(persisted.completed);
      setDevForceShow(persisted.devForceShow);
      setIsHydrated(true);

      const launch = flowOnLaunch(persisted, isDevToolsEnabled);
      if (launch) {
        setFlow(launch);
        setInitialSceneIndex(0);
        setIsPreviewMode(false);
        setIsVisible(true);
      }
    });

    return () => {
      active = false;
    };
  }, [isDevToolsEnabled]);

  const saveCompletion = useCallback(async () => {
    if (stateRef.current.isPreviewMode || stateRef.current.completed) return;
    stateRef.current.completed = true;
    setCompleted(true);
    await saveOnboardingState({ completed: true, devForceShow: stateRef.current.devForceShow });
  }, []);

  const completionPending = useRef(false);
  const markCompletedAndClose = useCallback(async () => {
    if (completionPending.current) return;
    if (stateRef.current.isPreviewMode || stateRef.current.completed) {
      setIsVisible(false);
      setIsPreviewMode(false);
      return;
    }

    completionPending.current = true;
    try {
      // Commit completion before removing the guide so an immediate reload
      // after dismissal restores the same first-run state.
      await saveCompletion();
    } finally {
      setIsVisible(false);
      setIsPreviewMode(false);
      completionPending.current = false;
    }
  }, [saveCompletion]);

  const completeOnboarding = useCallback(() => {
    void markCompletedAndClose();
  }, [markCompletedAndClose]);

  const skipOnboarding = useCallback(() => {
    void markCompletedAndClose();
  }, [markCompletedAndClose]);

  const openStoryPreview = useCallback((startIndex: number, replay: boolean) => {
    const safeIndex = Number.isFinite(startIndex) ? Math.max(0, Math.floor(startIndex)) : 0;
    stateRef.current.isPreviewMode = true;
    setFlow(replay ? FLOW_FOR.replay : FLOW_FOR.preview);
    setIsReplay(replay);
    setInitialSceneIndex(safeIndex);
    setIsPreviewMode(true);
    setPreviewNonce((prev) => prev + 1);
    setIsVisible(true);
  }, []);

  const openPreview = useCallback((startIndex = 0) => openStoryPreview(startIndex, false), [openStoryPreview]);
  const openReplay = useCallback(() => openStoryPreview(0, true), [openStoryPreview]);
  const openGuidedTour = useCallback(() => {
    stateRef.current.isPreviewMode = true;
    setIsPreviewMode(true);
    setIsReplay(true);
    setGuidedInitialStage(-2);
    setFlow(FLOW_FOR.tour);
    setPreviewNonce((prev) => prev + 1);
    setIsVisible(true);
  }, []);

  const startGuidedTour = useCallback(async () => {
    if (completionPending.current) return;
    completionPending.current = true;
    try {
      if (!stateRef.current.isPreviewMode && !stateRef.current.completed) {
        await saveCompletion();
      }
      setGuidedInitialStage(-1);
      setFlow(FLOW_FOR.tour);
    } finally {
      completionPending.current = false;
    }
  }, [saveCompletion]);

  const restartPreview = useCallback(() => openStoryPreview(0, isReplay), [isReplay, openStoryPreview]);

  const closePreview = useCallback(() => {
    stateRef.current.isPreviewMode = false;
    setIsVisible(false);
    setIsPreviewMode(false);
  }, []);

  const resetCompletion = useCallback(() => {
    const nextState = {
      completed: false,
      devForceShow: stateRef.current.devForceShow,
    };
    stateRef.current.completed = false;
    setCompleted(false);
    void saveOnboardingState(nextState);
  }, []);

  const toggleDevForceShow = useCallback(() => {
    const nextForceShow = !stateRef.current.devForceShow;
    const nextState = {
      completed: stateRef.current.completed,
      devForceShow: nextForceShow,
    };
    stateRef.current.devForceShow = nextForceShow;
    setDevForceShow(nextForceShow);
    void saveOnboardingState(nextState);
  }, []);

  const value = useMemo<OnboardingContextValue>(
    () => ({
      isHydrated,
      isVisible,
      isPreviewMode,
      isReplay,
      flow,
      guidedInitialStage,
      completed,
      devForceShow,
      isDevToolsEnabled,
      previewNonce,
      initialSceneIndex,
      saveCompletion,
      completeOnboarding,
      skipOnboarding,
      openPreview,
      openReplay,
      openGuidedTour,
      startGuidedTour,
      restartPreview,
      closePreview,
      resetCompletion,
      toggleDevForceShow,
    }),
    [
      isHydrated,
      isVisible,
      isPreviewMode,
      isReplay,
      flow,
      guidedInitialStage,
      completed,
      devForceShow,
      isDevToolsEnabled,
      previewNonce,
      initialSceneIndex,
      saveCompletion,
      completeOnboarding,
      skipOnboarding,
      openPreview,
      openReplay,
      openGuidedTour,
      startGuidedTour,
      restartPreview,
      closePreview,
      resetCompletion,
      toggleDevForceShow,
    ]
  );

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding(): OnboardingContextValue {
  const ctx = useContext(OnboardingContext);
  if (!ctx) {
    throw new Error('useOnboarding must be used inside OnboardingProvider');
  }
  return ctx;
}
