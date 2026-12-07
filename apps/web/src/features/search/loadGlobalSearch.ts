const HOST_ID = 'global-search-root';

type LoaderState = 'idle' | 'loading' | 'mounted';

interface DevRefreshRuntime {
  injectIntoGlobalHook(target: Window): void;
}

// @astrojs/react injects the Fast Refresh preamble only on pages with an island, and this import
// happens outside hydration: dev needs the preamble installed first or the TSX transform throws.
async function installDevRefresh(): Promise<void> {
  if (import.meta.env.MODE !== 'development') return;
  const refreshRuntime = '/@react-refresh';
  const runtime = await import(/* @vite-ignore */ refreshRuntime) as { default: DevRefreshRuntime };
  runtime.default.injectIntoGlobalHook(window);
  // SAFETY: @astrojs/react's dev preamble installs these globals on window; they only exist in development.
  const globals = window as unknown as {
    $RefreshReg$: () => void;
    $RefreshSig$: () => (type: unknown) => unknown;
    __vite_plugin_react_preamble_installed__: boolean;
  };
  globals.$RefreshReg$ = () => undefined;
  globals.$RefreshSig$ = () => (type: unknown) => type;
  globals.__vite_plugin_react_preamble_installed__ = true;
}

export interface GlobalSearchLoader {
  isMounted(): boolean;
  open(): Promise<void>;
  bind(): () => void;
}

// React and cmdk are only needed once the palette opens, so they are imported on that click.
export function createGlobalSearchLoader(hostId: string = HOST_ID): GlobalSearchLoader {
  let state: LoaderState = 'idle';
  let bound = false;

  async function open(): Promise<void> {
    if (state !== 'idle') return;
    const host = document.getElementById(hostId);
    if (!host) return;
    state = 'loading';
    try {
      await installDevRefresh();
      const [react, client, { GlobalSearch }] = await Promise.all([
        import('react'),
        import('react-dom/client'),
        import('@/features/search/components/GlobalSearch'),
      ]);
      client.createRoot(host).render(react.createElement(GlobalSearch, { initiallyOpen: true }));
      state = 'mounted';
    } catch (error) {
      state = 'idle';
      throw error;
    }
  }

  // The island owns the shortcut once mounted; until then these two triggers start the load.
  function bind(): () => void {
    if (bound) return () => undefined;
    bound = true;
    const onRequest = () => { void open().catch(() => undefined); };
    const onKeydown = (event: KeyboardEvent) => {
      if (state !== 'idle' || event.key !== 'k' || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      void open().catch(() => undefined);
    };
    window.addEventListener('open-global-search', onRequest);
    window.addEventListener('keydown', onKeydown);
    return () => {
      window.removeEventListener('open-global-search', onRequest);
      window.removeEventListener('keydown', onKeydown);
      bound = false;
    };
  }

  return { isMounted: () => state !== 'idle', open, bind };
}

export const globalSearchLoader = createGlobalSearchLoader();
