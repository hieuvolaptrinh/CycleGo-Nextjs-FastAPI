"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

// Year is read on the client only, so prerendering does not depend on the current date.
export function CopyrightYear() {
  const year = useSyncExternalStore(
    subscribe,
    () => new Date().getFullYear(),
    () => null,
  );
  return <>{year ?? ""}</>;
}
