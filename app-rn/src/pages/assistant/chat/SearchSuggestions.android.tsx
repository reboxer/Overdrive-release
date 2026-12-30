// Car: Google's search suggestions, which it wants shown exactly as sent (OverDriveHtml, HtmlViewManager.kt).
import React, { useState } from 'react';
import {
  requireNativeComponent,
  type NativeSyntheticEvent,
  type ViewProps,
} from 'react-native';
import { openUrl } from '@platform/openUrl';
import { gt } from '../assistantText';

const HtmlView = requireNativeComponent<
  ViewProps & {
    html: string;
    onTall: (e: NativeSyntheticEvent<{ height: number }>) => void;
    onLink: (e: NativeSyntheticEvent<{ url: string }>) => void;
  }
>('OverDriveHtml');

export default function SearchSuggestions({ html }: { html: string }) {
  const [height, setHeight] = useState(64);
  return (
    <HtmlView
      accessibilityLabel={gt('search_suggestions')}
      html={html}
      onTall={e => setHeight(e.nativeEvent.height)}
      onLink={e => openUrl(e.nativeEvent.url)}
      style={{ height }}
    />
  );
}
