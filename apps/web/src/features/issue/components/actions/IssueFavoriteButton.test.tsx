import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { act } from 'react';
import type { Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import { JSDOM } from 'jsdom';
import type { IssueRef } from '@/lib/api/endpoints/issues';
import { qk } from '@/services/queryKeys';
import issue from '../../../../../messages/en/issue.json';

const replacedGlobals = [
  'window',
  'document',
  'navigator',
  'Node',
  'Element',
  'HTMLElement',
  'SVGElement',
  'Event',
  'MouseEvent',
  'PointerEvent',
  'fetch',
  'IS_REACT_ACT_ENVIRONMENT',
] as const;

let dom: JSDOM;
let root: Root;
let originalGlobalDescriptors: Map<string, PropertyDescriptor | undefined>;
let requests: { url: string; method: string }[];

const starred: IssueRef = {
  id: 5,
  sequenceNumber: 5,
  identifier: 'P01-5',
  title: 'Release 2.4 regression',
  columnId: 1,
  typeId: null,
  assigneeUserId: null,
  archived: false,
  source: null,
};

async function renderButton(favorites: IssueRef[]) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  qc.setQueryData(qk.favoriteIssues('eng.P01'), favorites);
  const { default: IssueFavoriteButton } = await import('./IssueFavoriteButton');
  await act(async () =>
    root.render(
      <QueryClientProvider client={qc}>
        <NextIntlClientProvider locale="en" messages={{ issue }} timeZone="UTC">
          <IssueFavoriteButton projectKey="eng.P01" issueId={5} size="icon-sm" />
        </NextIntlClientProvider>
      </QueryClientProvider>,
    ),
  );
  return document.querySelector<HTMLButtonElement>('button')!;
}

beforeEach(async () => {
  originalGlobalDescriptors = new Map(
    replacedGlobals.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]),
  );
  dom = new JSDOM('<!doctype html><div id="root"></div>');
  for (const name of replacedGlobals) {
    if (name in dom.window) {
      Object.defineProperty(globalThis, name, {
        configurable: true,
        value: dom.window[name as keyof typeof dom.window],
      });
    }
  }
  requests = [];
  Object.defineProperties(globalThis, {
    fetch: {
      configurable: true,
      value: (url: string, init?: RequestInit) => {
        const method = init?.method ?? 'GET';
        requests.push({ url, method });
        // The list is read again after the toggle.
        return Promise.resolve(
          method === 'GET' ? Response.json([]) : new Response(null, { status: 204 }),
        );
      },
    },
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

describe('IssueFavoriteButton', () => {
  it('stars an issue that is not in the starred list', async () => {
    const button = await renderButton([]);
    assert.equal(button.getAttribute('aria-pressed'), 'false');
    assert.equal(button.getAttribute('aria-label'), issue.actionsBar.star);

    await act(async () => button.click());
    assert.equal(requests[0].method, 'PUT');
    assert.ok(requests[0].url.endsWith('/issues/5/favorite'));
  });

  it('unstars an issue that is in the starred list', async () => {
    const button = await renderButton([starred]);
    assert.equal(button.getAttribute('aria-pressed'), 'true');
    assert.equal(button.getAttribute('aria-label'), issue.actionsBar.unstar);

    await act(async () => button.click());
    assert.equal(requests[0].method, 'DELETE');
    assert.ok(requests[0].url.endsWith('/issues/5/favorite'));
  });
});
