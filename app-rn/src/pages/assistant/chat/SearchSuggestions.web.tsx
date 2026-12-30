// Browser: Google's search suggestions, which it wants shown exactly as sent: in a frame of their own that runs no
// scripts.
import { createElement, useState } from 'react';
import { gt } from '../assistantText';

export default function SearchSuggestions({ html }: { html: string }) {
  const [height, setHeight] = useState(64);
  return createElement('iframe', {
    title: gt('search_suggestions'),
    sandbox: 'allow-same-origin allow-popups allow-popups-to-escape-sandbox',
    srcDoc: html,
    onLoad: (e: { currentTarget: HTMLIFrameElement }) =>
      setHeight(
        e.currentTarget.contentDocument?.documentElement.scrollHeight || 64,
      ),
    style: { display: 'block', width: '100%', height, border: 0 },
  });
}
