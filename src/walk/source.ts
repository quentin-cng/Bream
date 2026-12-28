// What every screen and the island read of walking: Health, and the walks of the app where Health is behind (counted.ts).
import { source as health } from '../health/here';
import { withWalks } from './counted';
import { walker } from './here';
import { walks } from './walks';

export const source = withWalks(health, walker, walks);
