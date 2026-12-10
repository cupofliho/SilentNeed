# SilentNeed with Docker Desktop on Windows

This bundle runs SilentNeed 4.22.0 as a production Next.js app on your laptop.
No Windows Node.js or npm installation is needed. The private Windows ZIP
includes your existing `.env`; keep it private. A source archive without keys
needs an existing `.env` or a copy of `.env.example` named `.env`.

1. Start Docker Desktop (Linux containers / WSL 2) and wait for the engine.
2. Stop the old SilentNeed process so port 3000 is free.
3. To retain Wi-Fi reports, extract into the parent of your existing
   `silentneed-wifi` folder and replace app files without deleting
   `.silentneed-data`. Alternatively, copy that folder from the old install
   to this one before starting. Only run one app instance against that folder.
4. Double-click **Start-SilentNeed-Docker.cmd** or run `docker compose up --build`
   in PowerShell from the folder containing `compose.yaml`.
5. Open **http://localhost:3000**. On iPhone, join the same trusted Wi-Fi and
   open **http://<laptop Wi-Fi IPv4>:3000**. Run `ipconfig` on the laptop to
   find its current Wi-Fi IPv4. Allow access only on Private networks if
   Windows Firewall prompts. Do not port-forward this Wi-Fi demo to the internet.

Press Ctrl+C to stop the running command; `docker compose down` also removes
the stopped container. Reports and photos are in the laptop's
`.silentneed-data` folder and are not deleted by those commands. The
`.env` is mounted read-only at runtime and excluded from the Docker build
context alongside the report folder. A blank or expired OneMap token still
limits postal/address search and transit. Restart after changing `.env`.

This is local Wi-Fi sharing, not a public deployed link. Do not publish the
private ZIP, real report data, or your `.env`.
