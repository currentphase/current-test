export function reportStartup(resource: string) {
  console.log(`
   ▄██▄          ▄██▄
  ██████▄▄████▄▄██████
  ████████████████████
 ▄████████████████████▄
 ███▀▀▀██████████▀▀▀███
██████▄  ▀████▀  ▄██████
████████▄ ████ ▄████████
 ▀███████▌████▐███████▀
  ▀██████████████████▀
    ▀▀████████████▀▀
        ▀▀▀▀▀▀▀▀

CURRENT PHASE
Community Edition · For the rest of us

✓ SQLite storage initialized
✓ Database migrations completed
✓ MCP server listening

MCP     ${resource}
Docs    https://github.com/currentphase/currentphase-docker-compose#readme
Cloud   https://currentphase.app

Check HTTPS at ${new URL(resource).origin}/health
Check scheduled publishing with docker compose logs worker`);
}
