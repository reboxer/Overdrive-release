// Shared: the page's navigation, for what opens another page from outside a component.
let go: (route: string) => void = () => undefined;

export const setNavigate = (fn: typeof go) => void (go = fn);
export const navigateTo = (route: string) => go(route);
