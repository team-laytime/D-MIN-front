const demCents = p => typeof p.dem === 'number' ? p.dem : p.dem?.cents ?? 0;
export { demCents };
