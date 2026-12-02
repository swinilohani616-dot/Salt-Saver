/**
 * Starts a server on a port, used by `npm start` (server/start.js) and `npm run dev:local`.
 *
 * Express 5's app.listen() hands a failed start (the port is taken) to its callback instead of
 * throwing, so a server could announce "running at http://localhost:3000" while an older one went on
 * answering the browser. Here a failed start always rejects.
 */

/** Resolves with the server once it is listening on `port`; rejects if it cannot (e.g. EADDRINUSE). */
export function listen(server, port) {
  return new Promise((resolve, reject) => {
    const fail = (error) => reject(error);
    server.once('error', fail);
    server.listen(port, () => {
      server.off('error', fail);
      resolve(server);
    });
  });
}

/** What to tell the person who ran the command, in plain words. */
export function listenFailure(error, port) {
  if (error.code === 'EADDRINUSE') {
    return (
      `Port ${port} is already in use, most likely by SaltSaver started earlier (npm start, npm run dev or ` +
      `npm run dev:local) in another terminal. Stop that one with Ctrl+C, or start this one on another port, ` +
      `for example: PORT=3001 npm start`
    );
  }
  if (error.code === 'EACCES') return `Not allowed to use port ${port}. Use a port above 1024, for example PORT=3000.`;
  return `Could not start on port ${port}: ${error.message}`;
}
