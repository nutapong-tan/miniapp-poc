import { A, useLocation } from "@solidjs/router";
import { Show, children, type JSX } from "solid-js";

interface ProgramShellProps {
  children?: JSX.Element;
}

export default function ProgramShell(props: ProgramShellProps) {
  const location = useLocation();
  const resolvedChildren = children(() => props.children);
  const isImmersiveRoute = () => location.pathname.includes("/watch/");

  function handleDownloadClick() {
    console.info("[mock-download] CTA tapped");
  }

  return (
    <div class="app-shell" classList={{ "app-shell--immersive": isImmersiveRoute() }}>
      <div class="app-shell__orb app-shell__orb--top" />
      <div class="app-shell__orb app-shell__orb--side" />

      <div class="app-shell__content" classList={{ "app-shell__content--immersive": isImmersiveRoute() }}>
        <Show when={!isImmersiveRoute()}>
          <header class="app-topbar">
            <div class="app-topbar__inner">
              <A href="/" class="app-brand">
                <span class="app-brand__mark" aria-hidden="true">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M13 3L4 14H11L10 21L20 10H13V3Z"
                      stroke="currentColor"
                      stroke-width="1.8"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </svg>
                </span>
                <span class="app-brand__copy">
                  <span class="app-brand__title">MiniApp Programs</span>
                  <span class="app-brand__subtitle">Solid + Nest monorepo PoC</span>
                </span>
              </A>

              <button class="ghost-link ghost-link--button" onClick={handleDownloadClick} type="button">
                Download
              </button>
            </div>
          </header>
        </Show>

        {resolvedChildren()}
      </div>
    </div>
  );
}
