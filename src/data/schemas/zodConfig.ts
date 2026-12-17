import { z } from 'zod';

// No eval/new Function: the app runs under a strict Content-Security-Policy.
// Imported before any schema is used (see env.ts and entities.ts).
z.config({ jitless: true });
