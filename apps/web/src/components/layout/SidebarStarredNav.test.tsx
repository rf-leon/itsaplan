import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { act } from 'react';
import type { Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import {
  PathParamsContext,
  PathnameContext,
} from 'next/dist/shared/lib/hooks-client-context.shared-runtime';
import { JSDOM } from 'jsdom';
import { SidebarProvider } from '@/components/ui/sidebar';
import { ShellCtx, type ShellContext } from '@/context/shellContext';
import { SyncProvider } from '@/context/syncContext';
import type { IssueRef } from '@/lib/api/endpoints/issues';
import { qk } from '@/services/queryKeys';
import nav from '../../../messages/en/nav.json';
import common from '../../../messages/en/common.json';

const replacedGlobals = [
  'window',
  'document',
  'navigator',
  'Node',
  'NodeFilter',
  'DocumentFragment',
  'Element',
  'HTMLElement',
  'SVGElement',
  'ShadowRoot',
  'Event',
  'CustomEvent',
  'MouseEvent',
  'MutationObserver',
  'getComputedStyle',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'ResizeObserver',
  'matchMedia',
  'fetch',
  'IS_REACT_ACT_ENVIRONMENT',
] as const;

let dom: JSDOM;
let root: Root;
let originalGlobalDescriptors: Map<string, PropertyDescriptor | undefined>;

const shell = {
  project: {
    project: { id: 1, ref: 'eng.P01' },
    columns: [
      { id: 1, name: 'Todo', stateType: 'unstarted', color: '#999999' },
      { id: 2, name: 'Done', stateType: 'completed', color: '#22c55e' },
    ],
    viewer: { role: 'owner', via: 'member' },
    permissions: {},
  },
} as unknown as ShellContext;

// A member whose role reads the project's docs but not its work items.
const docsOnlyShell = {
  project: {
    ...shell.project,
    viewer: { role: 'member', via: 'member' },
    permissions: { documents: { read: true } },
  },
} as unknown as ShellContext;

function ref(sequenceNumber: number, title: string, columnId = 1): IssueRef {
  return {
    id: sequenceNumber * 10,
    sequenceNumber,
    identifier: `P01-${sequenceNumber}`,
    title,
    columnId,
    typeId: null,
    assigneeUserId: null,
    archived: false,
    source: null,
  };
}

async function renderStarred(
  issues: IssueRef[],
  {
    pathname = '/eng/P01',
    identifier,
    open = true,
    shellValue = shell,
  }: { pathname?: string; identifier?: string; open?: boolean; shellValue?: ShellContext } = {},
) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  qc.setQueryData(qk.favoriteIssues('eng.P01'), issues);
  const params = identifier
    ? { teamRef: 'eng', identifier }
    : { teamRef: 'eng', projectKey: 'P01' };

  const { default: SidebarStarredNav } = await import('./SidebarStarredNav');
  await act(async () =>
    root.render(
      <QueryClientProvider client={qc}>
        <NextIntlClientProvider locale="en" messages={{ nav, common }} timeZone="UTC">
          <PathnameContext.Provider value={pathname}>
            <PathParamsContext.Provider value={params}>
              <ShellCtx.Provider value={shellValue}>
                <SyncProvider>
                  <SidebarProvider defaultOpen={open}>
                    <SidebarStarredNav projectKey="eng.P01" projectId={1} />
                  </SidebarProvider>
                </SyncProvider>
              </ShellCtx.Provider>
            </PathParamsContext.Provider>
          </PathnameContext.Provider>
        </NextIntlClientProvider>
      </QueryClientProvider>,
    ),
  );
}

function links() {
  return [...document.querySelectorAll<HTMLAnchorElement>('a')].map((a) => ({
    href: a.getAttribute('href'),
    text: a.textContent,
    active: a.getAttribute('data-active') === 'true',
  }));
}

beforeEach(async () => {
  originalGlobalDescriptors = new Map(
    replacedGlobals.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]),
  );
  dom = new JSDOM('<!doctype html><div id="root"></div>', { pretendToBeVisual: true });
  for (const name of replacedGlobals) {
    if (name in dom.window) {
      Object.defineProperty(globalThis, name, {
        configurable: true,
        value: dom.window[name as keyof typeof dom.window],
      });
    }
  }
  const matchMedia = () =>
    ({
      matches: false,
      media: '',
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
  Object.defineProperty(dom.window, 'matchMedia', { configurable: true, value: matchMedia });
  Object.defineProperties(globalThis, {
    matchMedia: { configurable: true, value: matchMedia },
    getComputedStyle: { configurable: true, value: dom.window.getComputedStyle.bind(dom.window) },
    requestAnimationFrame: {
      configurable: true,
      value: dom.window.requestAnimationFrame.bind(dom.window),
    },
    cancelAnimationFrame: {
      configurable: true,
      value: dom.window.cancelAnimationFrame.bind(dom.window),
    },
    ResizeObserver: {
      configurable: true,
      value: class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    },
    // The live refresh's sync poll never answers: the list comes from the cache, and no
    // answer can arrive after the DOM is torn down.
    fetch: { configurable: true, value: () => new Promise<Response>(() => {}) },
    IS_REACT_ACT_ENVIRONMENT: { configurable: true, value: true },
  });
  Object.defineProperty(window, '__ITSAPLAN_ENV__', {
    value: { apiUrl: 'https://api.test', privacyUrl: '', termsUrl: '' },
  });
  const { createRoot } = await import('react-dom/client');
  root = createRoot(document.querySelector('#root')!);
});

afterEach(async () => {
  await act(async () => root.unmount());
  dom.window.close();
  for (const [name, descriptor] of originalGlobalDescriptors) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  }
});

describe('SidebarStarredNav', () => {
  it('renders nothing without starred issues', async () => {
    await renderStarred([]);
    assert.equal(document.querySelector('#root')!.textContent, '');
  });

  it('lists the starred issues by identifier and title, linked to the issue page', async () => {
    await renderStarred([ref(12, 'Release 2.4 regression'), ref(40, 'Fix login', 2)]);
    assert.ok(document.body.textContent?.includes(nav.starred));
    assert.deepEqual(links(), [
      { href: '/eng/issue/P01-12', text: 'P01-12Release 2.4 regression', active: false },
      { href: '/eng/issue/P01-40', text: 'P01-40Fix login', active: false },
    ]);
  });

  it('marks the open issue active', async () => {
    await renderStarred([ref(12, 'Release 2.4 regression'), ref(40, 'Fix login')], {
      pathname: '/eng/issue/P01-40',
      identifier: 'P01-40',
    });
    assert.deepEqual(
      links().map((l) => l.active),
      [false, true],
    );
  });

  it('renders nothing for a member who cannot read work items, even with a cached list', async () => {
    await renderStarred([ref(12, 'Release 2.4 regression')], { shellValue: docsOnlyShell });
    assert.equal(document.querySelector('#root')!.textContent, '');
  });

  it('collapses to one Starred menu when the sidebar is icon-sized', async () => {
    await renderStarred([ref(12, 'Release 2.4 regression')], { open: false });
    assert.deepEqual(links(), []);
    const trigger = document.querySelector<HTMLButtonElement>('[data-sidebar="menu-button"]');
    assert.equal(trigger?.textContent, nav.starred);
  });
});
