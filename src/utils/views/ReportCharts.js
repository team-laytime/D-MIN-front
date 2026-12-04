const fill = (id, selId) => id === selId ? 'var(--accent)' : id === 'BASE' ? 'none' : 'var(--fg-3)';
export { fill };
