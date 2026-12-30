// Browser: a page that is still the classic one: the car sends that in this one's place.
import { useEffect } from 'react';

export const classicPage = (page: string) =>
  function ClassicPage() {
    useEffect(() => window.location.replace(`/${page}.html`), []);
    return null;
  };
