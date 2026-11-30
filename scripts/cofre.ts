// Reorganizes the Obsidian vault into one folder per project (see server/cofre.ts).
//   bun run office:cofre            lists what would move (changes nothing)
//   bun run office:cofre --apply    backs the vault up to ~/.escritorio-virtual/backups, moves and rebuilds the index
// Close Obsidian first, and stop the executor while it runs.
import { empresa } from "../server/agentes";
import { migrate, refreshIndex } from "../server/cofre";

const vault = (process.env.OFFICE_VAULT || empresa().cofre || "").replace(/\\/g, "/");
if (!vault) { console.log('No vault: set "cofre" in company/empresa.json.'); process.exit(1); }
const apply = process.argv.includes("--apply");
const r = migrate(vault, apply);
for (const m of r.moves) console.log(`${apply ? "moved" : "would move"}: ${m.from} -> ${m.to}`);
if (r.backup) console.log(`backup: ${r.backup}`);
if (!r.moves.length) { refreshIndex(vault); console.log("Nothing to move; index refreshed."); }
else if (!apply) console.log("\nDry run. Run again with --apply to do it.");
process.exit(0);
