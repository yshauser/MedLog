// A Firestore write promise resolves only after the server acknowledges it, while the
// local cache is updated immediately. Don't keep the UI waiting when the server can't answer.
export const settleWrite = (write: Promise<unknown>, waitMs = 4000): Promise<void> => {
  write.catch(error => console.error('Firestore write failed:', error));
  return Promise.race([
    write.then(() => undefined),
    new Promise<void>(resolve => navigator.onLine ? setTimeout(resolve, waitMs) : resolve())
  ]);
};
