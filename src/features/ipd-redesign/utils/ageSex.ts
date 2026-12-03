/** "M", "F" or "O" from however sex was stored ("M", "Male", "female", "Other"…). */
export const sexCode = (sex: string | null | undefined): 'M' | 'F' | 'O' | '' => {
    const s = (sex ?? '').trim().toUpperCase();
    return s.startsWith('M') ? 'M' : s.startsWith('F') ? 'F' : s.length > 0 ? 'O' : '';
};

/** Age and sex the way a ward writes them: "12 M", "6m F" (months), "3d M" (days), or just one of the two. */
export const ageSex = (age: number | string | null | undefined, sex: string | null | undefined, unit?: string | null): string => {
    const a = age == null || age === '' ? '' : `${age}${unit && unit !== 'Y' ? unit.toLowerCase() : ''}`;
    return [a, sexCode(sex)].filter(Boolean).join(' ');
};
