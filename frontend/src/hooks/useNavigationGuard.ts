
"use client";

import { useCallback, useEffect, useRef } from "react";

type NavigationGuardOptions = {
  unsaved?: boolean;
  busy?: boolean;
  message?: string;
};

export default function useNavigationGuard({
  unsaved = false,
  busy = false,
  message = "You have unsaved changes. Leave this page without saving?",
}: NavigationGuardOptions = {}) {
  const allowExit = useRef(false);

  useEffect(() => {
    allowExit.current = false;
  }, [unsaved, busy]);

  useEffect(() => {
    if (!unsaved && !busy) return;

    function handleBeforeUnload(
      event: BeforeUnloadEvent
    ) {
      if (allowExit.current) return;

      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener(
      "beforeunload",
      handleBeforeUnload
    );

    return () => {
      window.removeEventListener(
        "beforeunload",
        handleBeforeUnload
      );
    };
  }, [unsaved, busy]);

  const canNavigate = useCallback(() => {
    if (busy) {
      window.alert(
        "Please wait until the current operation is complete."
      );

      return false;
    }

    if (unsaved) {
      return window.confirm(message);
    }

    return true;
  }, [unsaved, busy, message]);

  const allowNextExit = useCallback(() => {
    allowExit.current = true;
  }, []);

  const resetExitPermission = useCallback(() => {
    allowExit.current = false;
  }, []);

  return {
    canNavigate,
    allowNextExit,
    resetExitPermission,
    hasUnsavedChanges: unsaved,
    isBusy: busy,
  };
}
