import { claimsApi } from '../services/claimsApi';

/** Opens a stored file in a new tab (the API needs the signed-in user, so it is fetched, not linked). */
export const useOpen = (hospitalId: string, caseId: string) => async (docId: number) => {
  const tab = window.open('', '_blank'); // opened before the await so the browser allows it
  const blob = await claimsApi.openDocument(hospitalId, caseId, docId);
  const url = URL.createObjectURL(blob);
  if (tab) tab.location.href = url; else window.location.assign(url);
};
