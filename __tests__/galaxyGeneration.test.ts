import { describe, it, expect } from 'vitest';

import { determineNationGovernment } from '../src/engine/galaxyGeneration';
import { SUCCESSION_CATALOG } from '../src/data/politics/succession';



describe('determineNationGovernment', () => {

    it('should choose a government succession type contained in the Succession catalog data', () => {
        const successionKeys = Object.keys(SUCCESSION_CATALOG)
        let selectedSuccessions: string[] = [];
        for(let i = 0; i < 10; i++) {
            selectedSuccessions.push(determineNationGovernment().succession);
        }
        selectedSuccessions = selectedSuccessions.filter(succession => succession !== undefined);

        expect(selectedSuccessions.length).toBe(10);

        for(const succession of selectedSuccessions){
            expect(successionKeys).toContain(succession);
        }
    }),
})
