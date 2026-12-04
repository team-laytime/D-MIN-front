import { createContext, useContext, useMemo } from 'react';
import { classNames } from './classNames.js';
const StyleContext = createContext([]);

// A React-only boundary: no wrapper DOM, changed layout, or portal ownership.
export function withStyles(Component, modules) {
  function StyledComponent(props) {
    const inherited = useContext(StyleContext);
    const scope = useMemo(() => [...new Set([...inherited, ...modules])], [inherited]);
    return <StyleContext.Provider value={scope}><Component {...props} /></StyleContext.Provider>;
  }
  StyledComponent.displayName = Component.displayName ?? Component.name;
  return StyledComponent;
}
export function useCssClassNames(ownModules = []) {
  const inherited = useContext(StyleContext);
  // Own maps also support independent rendering and raw library markup.
  return value => classNames([...new Set([...inherited, ...ownModules])], value);
}
