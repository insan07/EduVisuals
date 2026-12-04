"use client";

import { useEffect } from "react";
import { useAuthModal } from "@/store/useAuthModal";
import { safeReturnPath } from "@/lib/navigation";

export default function HomeClient() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("auth") === "required") {
      const next = safeReturnPath(params.get("next"), "/");
      useAuthModal.getState().open("signin", undefined, undefined, next);
      window.history.replaceState({}, "", "/");
    }
  }, []);
  return null;
}
