// The server's own sentence for a refusal (it is written for the person at the counter), or the plain error text.
export const serverMessage = (error: unknown, fallback = 'Something went wrong. Please try again.'): string => {
  const e = error as { response?: { data?: { message?: string; Message?: string } }; message?: string } | undefined;
  return e?.response?.data?.message || e?.response?.data?.Message || e?.message || fallback;
};

// A refusal to move a visit (the doctor has started, the time has passed, the doctor is on leave).
export const isMoveRefusal = (error: unknown): boolean => {
  const res = (error as { response?: { status?: number; data?: { code?: string } } })?.response;
  return res?.status === 409 && typeof res.data?.code === 'string' && res.data.code.startsWith('APPT_CHANGE_');
};
