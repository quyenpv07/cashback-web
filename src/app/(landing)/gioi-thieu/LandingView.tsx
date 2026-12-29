"use client";

import { useEffect, useRef } from "react";
import { LANDING_HTML } from "./landing-content";

type ScrollCraftInstance = {
  destroy: () => void;
};

type ScrollCraftWindow = Window & {
  ScrollCraft?: {
    mount: (root: Element) => ScrollCraftInstance;
  };
};

export function LandingView() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    let cancelled = false;
    let cleanupApp: (() => void) | undefined;
    let cleanupEngine: (() => void) | undefined;

    async function start() {
      // Engine gắn ScrollCraft vào window và chỉ chạy được ở trình duyệt,
      // nên nạp động sau khi component đã mount.
      const mountRoot = root;
      if (!mountRoot) return;
      await import("./scrollcraft-engine.js");
      if (cancelled) return;

      const scrollCraft = (window as ScrollCraftWindow).ScrollCraft;
      if (!scrollCraft) return;

      const instance = scrollCraft.mount(mountRoot);
      cleanupEngine = () => instance.destroy();

      const { mountLanding } = await import("./landing-app.js");
      if (cancelled) return;
      cleanupApp = mountLanding(mountRoot);
    }

    void start();

    return () => {
      cancelled = true;
      cleanupApp?.();
      cleanupEngine?.();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      // Markup được chép nguyên từ landing tĩnh trong scrollcraft/; runtime
      // (ScrollCraft + kịch bản trang) được gắn ở useEffect phía trên.
      dangerouslySetInnerHTML={{ __html: LANDING_HTML }}
    />
  );
}
