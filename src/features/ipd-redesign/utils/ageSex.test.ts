import { describe, expect, it } from 'vitest';
import { ageSex, sexCode } from './ageSex';

describe('ageSex', () => {
    it('writes age and sex the way a ward does, whatever sex was stored as', () => {
        expect(ageSex(12, 'Male')).toBe('12 M');
        expect(ageSex('54', 'F')).toBe('54 F');
        expect(ageSex(6, 'female', 'M')).toBe('6m F');
        expect(ageSex(null, 'Other')).toBe('O');
        expect(ageSex(40, null)).toBe('40');
        expect(ageSex(null, null)).toBe('');
    });

    it('reduces stored sex to one letter', () => {
        expect(sexCode('MALE')).toBe('M');
        expect(sexCode(' f ')).toBe('F');
        expect(sexCode('')).toBe('');
    });
});
